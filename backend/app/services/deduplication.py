"""Duplicate property detection across multiple Pakistani real estate sources.

Compares location, normalized size, price, and description similarity.
High-confidence matches (>= 0.86) are grouped while preserving all original URLs.
Uncertain matches (0.60 - 0.85) are flagged for Admin Review without automatic merging.
"""

import re
from typing import Optional, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Property
from app.services.valuation import haversine_km


STOPWORDS = {
    "for", "sale", "rent", "in", "at", "near", "the", "a", "an", "and", "or",
    "with", "of", "on", "house", "plot", "flat", "apartment", "marla", "kanal",
    "available", "urgent", "brand", "new", "beautiful", "prime", "location",
}


def _tokenize(text: str) -> set[str]:
    tokens = set(re.findall(r"[a-z0-9]+", (text or "").lower()))
    return {t for t in tokens if len(t) > 2 and t not in STOPWORDS}


def _jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def find_duplicate_candidate(
    db: Session,
    *,
    city: str,
    area: str,
    housing_society: Optional[str],
    listing_type: str,
    property_type: str,
    size_marla: float,
    price: Optional[float],
    title: str,
    description: str,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    exclude_property_id: Optional[str] = None,
) -> Tuple[Optional[Property], float, str]:
    """Score existing properties to detect exact or probable duplicates.

    Returns (best_match_property, confidence_0_to_1, explanation).
    """
    candidates = (
        db.query(Property)
        .filter(
            func.lower(Property.city) == city.lower(),
            Property.listing_type == listing_type,
            Property.availability_status == "available",
        )
        .all()
    )

    incoming_tokens = _tokenize(f"{title} {description}")
    best_prop: Optional[Property] = None
    best_score = 0.0
    best_reason = ""

    for cand in candidates:
        if exclude_property_id and cand.id == exclude_property_id:
            continue
        if cand.property_type.lower() != property_type.lower():
            continue

        score = 0.0
        reasons = []

        # 1. Location & coordinate proximity (up to 0.35)
        area_match = cand.area.lower() == area.lower()
        society_match = bool(
            housing_society
            and cand.housing_society
            and cand.housing_society.lower() == housing_society.lower()
        )
        if society_match:
            score += 0.25
            reasons.append("matching housing society")
        elif area_match:
            score += 0.18
            reasons.append("matching area")

        if latitude is not None and longitude is not None and cand.latitude is not None and cand.longitude is not None:
            dist_km = haversine_km(latitude, longitude, cand.latitude, cand.longitude)
            if dist_km <= 0.15:
                score += 0.15
                reasons.append("coordinates within 150m")
            elif dist_km <= 0.6:
                score += 0.08
                reasons.append("coordinates within 600m")

        # 2. Size proximity (up to 0.25)
        cand_marla = float(cand.size_marla or 0)
        if cand_marla > 0 and size_marla > 0:
            size_diff_ratio = abs(cand_marla - size_marla) / max(cand_marla, size_marla)
            if size_diff_ratio <= 0.02:
                score += 0.25
                reasons.append("exact size match")
            elif size_diff_ratio <= 0.10:
                score += 0.15
                reasons.append("close size match")

        # 3. Price proximity (up to 0.20)
        cand_price = float(cand.asking_price if listing_type == "buy" else (cand.monthly_rent or 0))
        if price and cand_price > 0:
            price_diff_ratio = abs(cand_price - price) / max(cand_price, price)
            if price_diff_ratio <= 0.03:
                score += 0.20
                reasons.append("price within 3%")
            elif price_diff_ratio <= 0.12:
                score += 0.10
                reasons.append("price within 12%")

        # 4. Description + title similarity (up to 0.20)
        cand_tokens = _tokenize(f"{cand.title} {cand.description}")
        text_sim = _jaccard(incoming_tokens, cand_tokens)
        if text_sim >= 0.45:
            score += 0.20
            reasons.append(f"high text overlap ({text_sim:.0%})")
        elif text_sim >= 0.22:
            score += 0.12
            reasons.append(f"moderate text overlap ({text_sim:.0%})")

        score = round(min(score, 1.0), 4)
        if score > best_score:
            best_score = score
            best_prop = cand
            best_reason = ", ".join(reasons)

    return best_prop, best_score, best_reason
