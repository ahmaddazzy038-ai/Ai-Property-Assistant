"""Pakistan Property AI Assistant - Natural Language Search, Context Memory & LLM Tool Calling.

Strictly grounded in actual PostgreSQL/SQLite property records. Never generates fake listings or prices.
Supports Gemini / OpenAI tool calling when API keys are configured, and an intelligent deterministic
Pakistani real estate NLP engine as a built-in zero-key fallback.
"""

import json
import re
from typing import Any, Dict, List, Optional, Tuple
import httpx
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.models import ChatConversation, ChatMessage, Property
from app.services.valuation import convert_to_sqft_and_marla, format_pkr

PAKISTAN_CITIES = [
    "Lahore",
    "Karachi",
    "Islamabad",
    "Rawalpindi",
    "Faisalabad",
    "Multan",
    "Peshawar",
    "Quetta",
    "Gujranwala",
    "Sialkot",
    "Bahawalpur",
    "Hyderabad",
    "Abbottabad",
]

NEARBY_CITY_MAP = {
    "Lahore": ["Raiwind Road", "Bahria Town", "Johar Town", "DHA Defence", "Model Town", "Gulberg"],
    "Karachi": ["DHA Defence", "Clifton", "Bahria Town Karachi", "Gulshan-e-Iqbal", "PECHS"],
    "Islamabad": ["DHA Defence", "Bahria Town", "Sector F-10", "Sector G-11", "Gulberg Greens"],
    "Rawalpindi": ["Bahria Town", "Chaklala Scheme 3", "DHA Defence", "Saddar", "Satellite Town"],
    "Faisalabad": ["Madina Town", "Peoples Colony", "Canal Road", "Eden Valley"],
    "Multan": ["DHA Multan", "Wapda Town", "Model Town", "Bosan Road"],
    "Peshawar": ["Hayatabad", "University Town", "Regi Model Town"],
    "Quetta": ["Jinnah Town", "Samungli Road", "Model Town"],
    "Gujranwala": ["DHA Gujranwala", "Citi Housing", "Model Town"],
    "Sialkot": ["Citi Housing", "Cantt", "Model Town"],
}

PROPERTY_TYPE_SYNONYMS = {
    "Houses": ["house", "houses", "home", "homes", "villa", "banglow", "bungalow", "kothi", "portion"],
    "Residential Plots": ["residential plot", "plot", "plots", "file"],
    "Commercial Plots": ["commercial plot", "commercial plots"],
    "Apartments": ["apartment", "apartments", "penthouse", "studio"],
    "Flats": ["flat", "flats"],
    "Shops": ["shop", "shops", "showroom"],
    "Offices": ["office", "offices", "corporate space"],
    "Commercial Buildings": ["commercial building", "plaza", "building"],
    "Agricultural Land": ["agricultural", "farm", "farmhouse", "land", "zameen"],
}


def parse_pakistani_budget(text: str) -> Optional[float]:
    """Parse Pakistani budget expressions like '1 Crore', '50 Lakh', '80k', '2.5 cr' into PKR."""
    lowered = text.lower().replace(",", "")
    patterns = [
        (r"(\d+(?:\.\d+)?)\s*(?:crore|crores|cr)\b", 10_000_000),
        (r"(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b", 100_000),
        (r"(\d+(?:\.\d+)?)\s*(?:million|m)\b", 1_000_000),
        (r"(\d+(?:\.\d+)?)\s*(?:thousand|k)\b", 1_000),
        (r"(?:pkr|rs\.?|budget(?:\s*of)?|under|below|upto|max)\s*(\d{5,11})\b", 1),
    ]
    for pattern, mult in patterns:
        m = re.search(pattern, lowered)
        if m:
            return float(m.group(1)) * mult
    return None


def parse_property_size(text: str) -> Optional[Tuple[float, str, float]]:
    """Parse size like '5 Marla', '1 Kanal', '1200 sq ft' into (value, unit, size_marla)."""
    lowered = text.lower()
    m = re.search(r"(\d+(?:\.\d+)?)\s*(marla|marlas|kanal|kanals|sq\.?\s*ft|sqft|sq\.?\s*yds|sqyds|acre|acres)\b", lowered)
    if not m:
        return None
    val = float(m.group(1))
    raw_unit = m.group(2)
    if "marla" in raw_unit:
        unit = "Marla"
    elif "kanal" in raw_unit:
        unit = "Kanal"
    elif "yd" in raw_unit:
        unit = "Sq. Yds."
    elif "acre" in raw_unit:
        unit = "Acre"
    else:
        unit = "Sq. Ft."
    _, size_marla = convert_to_sqft_and_marla(val, unit)
    return val, unit, size_marla


def extract_filters_from_text(message: str, prior_context: Dict[str, Any]) -> Dict[str, Any]:
    """Merge newly extracted requirements with prior conversation context."""
    filters = dict(prior_context or {})
    lowered = message.lower()

    # Reset trigger
    if any(phrase in lowered for phrase in ["start over", "new search", "reset search", "clear filters"]):
        filters = {}

    # Buy or Rent
    if any(w in lowered for w in ["rent", "rental", "lease", "tenant", "monthly"]):
        filters["listing_type"] = "rent"
    elif any(w in lowered for w in ["buy", "purchase", "sale", "invest", "own"]):
        filters["listing_type"] = "buy"

    # City
    for city in PAKISTAN_CITIES:
        if city.lower() in lowered:
            filters["city"] = city
            break

    # Area / Society hints
    area_match = re.search(
        r"(?:near|in|at|around)\s+([a-z0-9\-\s]{3,40}?)(?:\s*,|\s+with|\s+budget|\s+for|\s+under|\s+below|$)",
        lowered,
    )
    known_areas = [
        "raiwind road", "bahria town", "dha", "dha defence", "johar town", "gulberg",
        "model town", "clifton", "pechs", "gulshan-e-iqbal", "hayatabad", "f-10", "g-11",
        "e-11", "f-7", "f-8", "chaklala", "wapda town", "madina town", "citi housing",
        "saddar", "cantt", "university town", "canal road", "shahrah-e-faisal",
    ]
    matched_area = None
    for ka in known_areas:
        if ka in lowered:
            matched_area = ka.title() if ka not in ("dha", "pechs") else ka.upper()
            break
    if not matched_area and area_match:
        candidate = area_match.group(1).strip()
        if candidate and candidate.lower() not in [c.lower() for c in PAKISTAN_CITIES]:
            matched_area = candidate.title()
    if matched_area:
        filters["area"] = matched_area

    # Property type
    for canonical, aliases in PROPERTY_TYPE_SYNONYMS.items():
        if any(re.search(rf"\b{re.escape(a)}\b", lowered) for a in aliases):
            filters["property_type"] = canonical
            break

    # Size
    parsed_size = parse_property_size(message)
    if parsed_size:
        val, unit, marla = parsed_size
        filters["size_value"] = val
        filters["size_unit"] = unit
        filters["size_marla"] = marla

    # Budget
    budget = parse_pakistani_budget(message)
    if budget:
        filters["max_budget"] = budget

    # Bedrooms
    bed_m = re.search(r"(\d+)\s*(?:bed|beds|bedroom|bedrooms|bhk)", lowered)
    if bed_m:
        filters["bedrooms"] = int(bed_m.group(1))

    return filters


def query_database_properties(
    db: Session,
    filters: Dict[str, Any],
    relax_area: bool = False,
    relax_budget: bool = False,
    limit: int = 6,
) -> List[Property]:
    """Execute actual SQL query against approved, available properties in DB."""
    q = (
        db.query(Property)
        .options(joinedload(Property.images))
        .filter(
            Property.approval_status == "approved",
            Property.availability_status == "available",
        )
    )

    if filters.get("listing_type"):
        q = q.filter(Property.listing_type == filters["listing_type"])

    if filters.get("city"):
        q = q.filter(func.lower(Property.city) == filters["city"].lower())

    if filters.get("area") and not relax_area:
        term = f"%{filters['area'].lower()}%"
        q = q.filter(
            or_(
                func.lower(Property.area).like(term),
                func.lower(Property.housing_society).like(term),
                func.lower(Property.title).like(term),
            )
        )

    if filters.get("property_type"):
        ptype = filters["property_type"].lower()
        q = q.filter(func.lower(Property.property_type) == ptype)

    if filters.get("size_marla"):
        target_marla = float(filters["size_marla"])
        q = q.filter(
            Property.size_marla >= target_marla * 0.75,
            Property.size_marla <= target_marla * 1.35,
        )

    if filters.get("max_budget") and not relax_budget:
        budget = float(filters["max_budget"]) * 1.10  # slight 10% tolerance for close matches
        if filters.get("listing_type") == "rent":
            q = q.filter(Property.monthly_rent.isnot(None), Property.monthly_rent <= budget)
        else:
            q = q.filter(Property.asking_price.isnot(None), Property.asking_price <= budget)

    if filters.get("bedrooms"):
        q = q.filter(Property.bedrooms >= int(filters["bedrooms"]))

    return q.order_by(Property.is_featured.desc(), Property.created_at.desc()).limit(limit).all()


async def _try_llm_tool_extraction(
    message: str,
    history: List[Dict[str, str]],
    prior_context: Dict[str, Any],
) -> Optional[Tuple[Dict[str, Any], str]]:
    """Use Gemini or OpenAI tool/function calling when API keys are configured."""
    settings = get_settings()
    if not settings.GEMINI_API_KEY and not settings.OPENAI_API_KEY:
        return None

    system_prompt = (
        "You are Pakistan Property AI Assistant. Extract structured property search filters from the user's message "
        "and conversation context. Never invent property listings or prices. "
        f"Current known context: {json.dumps(prior_context)}."
    )

    tool_schema = {
        "name": "search_properties",
        "description": "Search real estate properties in Pakistan database",
        "parameters": {
            "type": "object",
            "properties": {
                "listing_type": {"type": "string", "enum": ["buy", "rent"]},
                "city": {"type": "string"},
                "area": {"type": "string"},
                "property_type": {"type": "string"},
                "size_value": {"type": "number"},
                "size_unit": {"type": "string"},
                "max_budget": {"type": "number"},
                "bedrooms": {"type": "integer"},
            },
        },
    }

    try:
        if settings.OPENAI_API_KEY:
            messages = [{"role": "system", "content": system_prompt}]
            messages.extend(history[-6:])
            messages.append({"role": "user", "content": message})
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": settings.OPENAI_MODEL,
                        "messages": messages,
                        "tools": [{"type": "function", "function": tool_schema}],
                        "tool_choice": "auto",
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    msg = data["choices"][0]["message"]
                    if msg.get("tool_calls"):
                        args = json.loads(msg["tool_calls"][0]["function"]["arguments"])
                        merged = dict(prior_context)
                        for k, v in args.items():
                            if v is not None and v != "":
                                merged[k] = v
                        if merged.get("size_value") and merged.get("size_unit"):
                            _, marla = convert_to_sqft_and_marla(float(merged["size_value"]), merged["size_unit"])
                            merged["size_marla"] = marla
                        return merged, "openai_tool_calling"

        if settings.GEMINI_API_KEY:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            )
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "systemInstruction": {"parts": [{"text": system_prompt}]},
                        "contents": [{"role": "user", "parts": [{"text": message}]}],
                        "tools": [{"functionDeclarations": [tool_schema]}],
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                    for part in parts:
                        if "functionCall" in part:
                            args = part["functionCall"].get("args", {})
                            merged = dict(prior_context)
                            for k, v in args.items():
                                if v is not None and v != "":
                                    merged[k] = v
                            if merged.get("size_value") and merged.get("size_unit"):
                                _, marla = convert_to_sqft_and_marla(float(merged["size_value"]), merged["size_unit"])
                                merged["size_marla"] = marla
                            return merged, "gemini_tool_calling"
    except Exception:
        return None
    return None


async def handle_chat_turn(
    db: Session,
    *,
    message: str,
    conversation_id: Optional[str],
    session_token: str,
    user_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Process one conversational search turn with memory, clarification, and DB search."""
    conv: Optional[ChatConversation] = None
    if conversation_id:
        conv = db.query(ChatConversation).filter(ChatConversation.id == conversation_id).first()

    if not conv:
        conv = ChatConversation(
            user_id=user_id,
            session_token=session_token,
            title=message[:80],
            context_json={},
        )
        db.add(conv)
        db.flush()

    prior_context = dict(conv.context_json or {})
    history = [
        {"role": m.role, "content": m.content}
        for m in (
            db.query(ChatMessage)
            .filter(ChatMessage.conversation_id == conv.id, ChatMessage.role.in_(["user", "assistant"]))
            .order_by(ChatMessage.created_at.asc())
            .all()
        )
    ]

    llm_result = await _try_llm_tool_extraction(message, history, prior_context)
    if llm_result:
        filters, llm_mode = llm_result
    else:
        filters = extract_filters_from_text(message, prior_context)
        llm_mode = "builtin_nlp_search"

    # Determine missing core slots so we ask helpful clarifying questions
    missing_fields: List[str] = []
    if not filters.get("listing_type"):
        missing_fields.append("buy_or_rent")
    if not filters.get("city") and not filters.get("area"):
        missing_fields.append("location")
    if not filters.get("max_budget"):
        missing_fields.append("budget")

    # Query actual database
    matches = query_database_properties(db, filters, relax_area=False, relax_budget=False, limit=6)
    suggested_nearby = False

    if not matches and (filters.get("area") or filters.get("max_budget")):
        # Relax area first (suggest nearby areas in same city)
        matches = query_database_properties(db, filters, relax_area=True, relax_budget=False, limit=6)
        if matches:
            suggested_nearby = True
        else:
            # Relax budget slightly to show closest alternatives in city
            matches = query_database_properties(db, filters, relax_area=True, relax_budget=True, limit=4)
            if matches:
                suggested_nearby = True

    # Construct grounded assistant reply
    parts: List[str] = []
    intent_label = "rent" if filters.get("listing_type") == "rent" else "buy"
    size_label = f"{filters['size_value']:g} {filters['size_unit']} " if filters.get("size_value") else ""
    ptype_label = filters.get("property_type", "properties")
    loc_label = ", ".join(filter(None, [filters.get("area"), filters.get("city")])) or "Pakistan"
    budget_label = f" within {format_pkr(filters['max_budget'])}" if filters.get("max_budget") else ""

    if matches and not suggested_nearby:
        parts.append(
            f"I searched our live database for **{size_label}{ptype_label}** to **{intent_label}** in **{loc_label}**{budget_label} and found **{len(matches)} verified listing(s)** below."
        )
    elif matches and suggested_nearby:
        nearby_suggestions = NEARBY_CITY_MAP.get(filters.get("city", ""), [])
        nearby_hint = f" Nearby popular zones include {', '.join(nearby_suggestions[:4])}." if nearby_suggestions else ""
        parts.append(
            f"No exact match was found for all criteria in **{loc_label}**{budget_label}, so I expanded the search to **nearby areas in {filters.get('city', 'Pakistan')}** and found **{len(matches)} closest listing(s)**.{nearby_hint}"
        )
    else:
        parts.append(
            f"I checked our live property database for **{size_label}{ptype_label}** in **{loc_label}**{budget_label}, and there are currently no matching active listings."
        )

    # Ask only for missing essentials
    prompts = []
    if "buy_or_rent" in missing_fields:
        prompts.append("whether you want to **Buy** or **Rent**")
    if "location" in missing_fields:
        prompts.append("your preferred **City or Housing Society** (e.g., DHA Lahore, Bahria Town Islamabad, Clifton Karachi)")
    if "budget" in missing_fields:
        prompts.append("your **Budget** (e.g., PKR 1.5 Crore for buying or PKR 60,000/month for rent)")
    if prompts:
        parts.append("To narrow down your results, please share " + ", and ".join(prompts) + ".")

    reply_text = "\n\n".join(parts)

    # Persist context & messages
    conv.context_json = filters
    user_msg = ChatMessage(
        conversation_id=conv.id,
        role="user",
        content=message,
        matched_property_ids=[],
        extracted_filters=filters,
    )
    assistant_msg = ChatMessage(
        conversation_id=conv.id,
        role="assistant",
        content=reply_text,
        matched_property_ids=[m.id for m in matches],
        extracted_filters=filters,
    )
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()

    return {
        "conversation_id": conv.id,
        "reply": reply_text,
        "extracted_filters": filters,
        "missing_fields": missing_fields,
        "suggested_nearby": suggested_nearby,
        "properties": matches,
        "llm_mode": llm_mode,
    }
