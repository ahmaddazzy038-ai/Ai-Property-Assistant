"""Property price estimation, Pakistani unit conversion, DC/FBR valuations, and comparisons."""

from datetime import datetime, timezone
from math import atan2, cos, radians, sin, sqrt
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import PriceHistory, Property, PropertyLocation

SQFT_PER_MARLA = 272.25


def convert_to_sqft_and_marla(size_value: float, size_unit: str) -> Tuple[float, float]:
    """Convert Marla, Kanal, Sq. Ft., Sq. Yds., or Acre to (size_sqft, size_marla)."""
    unit = size_unit.strip()
    if unit == "Marla":
        sqft = size_value * SQFT_PER_MARLA
    elif unit == "Kanal":
        sqft = size_value * 20.0 * SQFT_PER_MARLA
    elif unit == "Sq. Yds.":
        sqft = size_value * 9.0
    elif unit == "Acre":
        sqft = size_value * 160.0 * SQFT_PER_MARLA
    else:  # Sq. Ft.
        sqft = size_value
    marla = sqft / SQFT_PER_MARLA
    return round(sqft, 2), round(marla, 4)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two coordinates."""
    r = 6371.0
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
    return r * 2 * atan2(sqrt(a), sqrt(1 - a))


def format_pkr(amount: Optional[float]) -> str:
    """Format PKR values into readable Crore / Lakh / Thousand notation."""
    if amount is None:
        return "Price on Request"
    if amount >= 10_000_000:
        return f"PKR {amount / 10_000_000:.2f} Crore"
    if amount >= 100_000:
        return f"PKR {amount / 100_000:.2f} Lakh"
    return f"PKR {amount:,.0f}"


def estimate_property_valuation(db: Session, prop: Property) -> Dict[str, Any]:
    """Compute estimated market price, DC rate, FBR valuation, area averages, and similar comps."""
    size_marla = float(prop.size_marla or 1.0)
    size_sqft = float(prop.size_sqft or (size_marla * SQFT_PER_MARLA))
    advertised_price = float(prop.asking_price if prop.listing_type == "buy" else (prop.monthly_rent or 0))

    price_per_marla = round(advertised_price / size_marla, 2) if size_marla > 0 and advertised_price > 0 else None
    price_per_sqft = round(advertised_price / size_sqft, 2) if size_sqft > 0 and advertised_price > 0 else None

    # Find location reference (society -> area -> city fallback)
    loc = None
    if prop.location_id:
        loc = db.query(PropertyLocation).filter(PropertyLocation.id == prop.location_id).first()
    if not loc:
        loc = (
            db.query(PropertyLocation)
            .filter(
                func.lower(PropertyLocation.city) == prop.city.lower(),
                func.lower(PropertyLocation.area) == prop.area.lower(),
            )
            .first()
        )
    if not loc:
        loc = (
            db.query(PropertyLocation)
            .filter(func.lower(PropertyLocation.city) == prop.city.lower())
            .first()
        )

    # Compute real average price per marla from approved comparable listings in DB
    comp_query = db.query(Property).filter(
        Property.id != prop.id,
        Property.approval_status == "approved",
        Property.availability_status == "available",
        Property.listing_type == prop.listing_type,
        func.lower(Property.city) == prop.city.lower(),
        func.lower(Property.property_type) == prop.property_type.lower(),
    )
    area_comps = comp_query.filter(func.lower(Property.area) == prop.area.lower()).all()
    if len(area_comps) < 2:
        area_comps = comp_query.all()

    comp_rates: List[float] = []
    similar_comparisons: List[Dict[str, Any]] = []
    for c in area_comps[:12]:
        c_price = float(c.asking_price if c.listing_type == "buy" else (c.monthly_rent or 0))
        c_marla = float(c.size_marla or 0)
        if c_price > 0 and c_marla > 0:
            rate = c_price / c_marla
            comp_rates.append(rate)
            similar_comparisons.append(
                {
                    "id": c.id,
                    "title": c.title,
                    "city": c.city,
                    "area": c.area,
                    "housing_society": c.housing_society,
                    "size_label": f"{float(c.size_value):g} {c.size_unit}",
                    "price": c_price,
                    "price_formatted": format_pkr(c_price),
                    "price_per_marla": round(rate, 2),
                    "listing_type": c.listing_type,
                }
            )

    avg_area_rate_per_marla: Optional[float] = None
    if comp_rates:
        avg_area_rate_per_marla = round(sum(comp_rates) / len(comp_rates), 2)
    elif loc and loc.avg_market_rate_per_marla:
        avg_area_rate_per_marla = float(loc.avg_market_rate_per_marla)
    elif price_per_marla:
        avg_area_rate_per_marla = price_per_marla

    estimated_market_price: Optional[float] = None
    if prop.listing_type == "buy" and avg_area_rate_per_marla:
        estimated_market_price = round(avg_area_rate_per_marla * size_marla, 2)
    elif prop.listing_type == "rent" and avg_area_rate_per_marla:
        estimated_market_price = round(avg_area_rate_per_marla * size_marla, 2)
    elif advertised_price > 0:
        estimated_market_price = advertised_price

    # Statutory DC & FBR rates (meaningful for purchase valuations; shown separately)
    dc_rate_per_marla = float(loc.dc_rate_per_marla) if loc and loc.dc_rate_per_marla else None
    fbr_rate_per_marla = float(loc.fbr_rate_per_marla) if loc and loc.fbr_rate_per_marla else None
    dc_total = round(dc_rate_per_marla * size_marla, 2) if dc_rate_per_marla else None
    fbr_total = round(fbr_rate_per_marla * size_marla, 2) if fbr_rate_per_marla else None

    val_source = loc.valuation_source if loc and loc.valuation_source else "Marketplace Comps & Statutory Reference Tables"
    val_updated = (
        loc.valuation_updated_at.isoformat()
        if loc and loc.valuation_updated_at
        else datetime.now(timezone.utc).isoformat()
    )

    # Historical trends from price_history table
    history_rows = (
        db.query(PriceHistory)
        .filter(PriceHistory.property_id == prop.id)
        .order_by(PriceHistory.recorded_at.asc())
        .all()
    )
    historical_trends = [
        {
            "date": h.recorded_at.strftime("%Y-%m-%d"),
            "price_type": h.price_type,
            "old_price": float(h.old_price) if h.old_price is not None else None,
            "new_price": float(h.new_price),
            "source": h.change_source,
        }
        for h in history_rows
    ]

    return {
        "property_id": prop.id,
        "listing_type": prop.listing_type,
        "currency": prop.currency,
        "advertised_price": advertised_price,
        "advertised_price_formatted": format_pkr(advertised_price),
        "price_per_marla": price_per_marla,
        "price_per_sqft": price_per_sqft,
        "market_valuation": {
            "category": "Market Price Estimate",
            "estimated_total": estimated_market_price,
            "estimated_total_formatted": format_pkr(estimated_market_price),
            "avg_area_price_per_marla": avg_area_rate_per_marla,
            "comparable_count": len(similar_comparisons),
            "source": f"Pakistan Property AI Area Comps ({len(comp_rates)} active listings) + {val_source}",
            "last_updated": val_updated,
        },
        "dc_valuation": {
            "category": "Government DC Rate",
            "rate_per_marla": dc_rate_per_marla,
            "estimated_total": dc_total,
            "estimated_total_formatted": format_pkr(dc_total) if dc_total else "Not published for this zone",
            "source": f"District Collector (DC) Valuation Table - {prop.city}",
            "last_updated": val_updated,
        },
        "fbr_valuation": {
            "category": "FBR Valuation",
            "rate_per_marla": fbr_rate_per_marla,
            "estimated_total": fbr_total,
            "estimated_total_formatted": format_pkr(fbr_total) if fbr_total else "Not published for this zone",
            "source": f"Federal Board of Revenue (FBR) SRO Immovable Property Valuation - {prop.city}",
            "last_updated": val_updated,
        },
        "similar_comparisons": similar_comparisons[:5],
        "historical_trends": historical_trends,
        "disclaimer": (
            "Estimated market values, DC rates, and FBR valuations are informational indicators derived from "
            "active listing comparisons and published statutory schedules. They are NOT guaranteed transaction prices."
        ),
    }
