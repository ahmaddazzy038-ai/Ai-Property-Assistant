"""Pakistani real estate price, area unit, and Schema.org / JSON-LD / XML feed parser."""

import json
import re
from typing import Any, Dict, List, Optional, Tuple
import xml.etree.ElementTree as ET


def parse_pk_price(value: Any) -> Optional[float]:
    """Parse numeric or Pakistani text prices ('1.25 Crore', '85 Lakh', 'PKR 75,000') into float PKR."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).lower().replace(",", "").strip()
    if not text:
        return None

    for pattern, mult in [
        (r"(\d+(?:\.\d+)?)\s*(?:crore|crores|cr)\b", 10_000_000),
        (r"(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b", 100_000),
        (r"(\d+(?:\.\d+)?)\s*(?:thousand|k)\b", 1_000),
        (r"(\d+(?:\.\d+)?)", 1),
    ]:
        m = re.search(pattern, text)
        if m:
            return float(m.group(1)) * mult
    return None


def parse_pk_size(value: Any, default_unit: str = "Marla") -> Tuple[float, str]:
    """Parse '5 Marla', '1 Kanal', '2400 Sq. Ft.' into (size_value, canonical_unit)."""
    if isinstance(value, (int, float)):
        return float(value), default_unit
    text = str(value or "").strip()
    m = re.search(r"(\d+(?:\.\d+)?)\s*(marla|kanal|sq\.?\s*ft|sqft|sq\.?\s*yds|sqyds|acre)", text.lower())
    if not m:
        return 5.0, default_unit
    val = float(m.group(1))
    u = m.group(2)
    if "kanal" in u:
        return val, "Kanal"
    if "yd" in u:
        return val, "Sq. Yds."
    if "acre" in u:
        return val, "Acre"
    if "ft" in u:
        return val, "Sq. Ft."
    return val, "Marla"


def parse_rss_or_json_feed(raw_text: str, content_type: str = "") -> List[Dict[str, Any]]:
    """Parse partner JSON payloads or RSS/XML property feeds into normalized dicts."""
    stripped = raw_text.strip()
    if "json" in content_type.lower() or stripped.startswith("{") or stripped.startswith("["):
        data = json.loads(stripped)
        if isinstance(data, list):
            return data
        return data.get("listings") or data.get("items") or data.get("data") or []

    # RSS / XML partner feed fallback
    root = ET.fromstring(stripped)
    items: List[Dict[str, Any]] = []
    for idx, node in enumerate(root.findall(".//item")):
        title = (node.findtext("title") or f"Partner Listing {idx + 1}").strip()
        link = (node.findtext("link") or "").strip()
        desc = (node.findtext("description") or title).strip()
        items.append(
            {
                "external_id": node.findtext("guid") or link or f"rss-{idx}",
                "external_url": link,
                "title": title,
                "description": desc,
                "listing_type": "rent" if "rent" in f"{title} {desc}".lower() else "buy",
                "property_type": "Houses",
                "city": node.findtext("city") or "Lahore",
                "area": node.findtext("area") or "DHA Defence",
                "asking_price": parse_pk_price(node.findtext("price") or title),
                "size_value": parse_pk_size(node.findtext("size") or title)[0],
                "size_unit": parse_pk_size(node.findtext("size") or title)[1],
                "images": [img.text.strip() for img in node.findall("image") if img.text],
            }
        )
    return items
