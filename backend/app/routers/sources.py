"""External property data sources & authorized partner feed endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import PropertySource

router = APIRouter(prefix="/api/sources", tags=["Property Data Sources"])


@router.get("")
def list_public_sources(db: Session = Depends(get_db)):
    sources = db.query(PropertySource).order_by(PropertySource.name.asc()).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "slug": s.slug,
            "base_url": s.base_url,
            "adapter_type": s.adapter_type,
            "is_enabled": s.is_enabled,
            "requires_authorization": s.requires_authorization,
            "authorization_status": s.authorization_status,
            "sync_interval_hours": s.sync_interval_hours,
            "last_sync_at": s.last_sync_at,
            "last_sync_status": s.last_sync_status,
        }
        for s in sources
    ]


@router.get("/sample-partner-feed")
def sample_partner_feed(job_type: str = Query(default="incremental")):
    """Authorized Partner JSON feed demonstrating autonomous collection, deduplication, and source attribution."""
    return {
        "feed_version": "1.0",
        "job_type": job_type,
        "listings": [
            {
                "external_id": "pk-feed-lhr-101",
                "external_url": "https://partner-feed.example.pk/listings/pk-feed-lhr-101",
                "source_name": "Authorized Partner JSON Feed",
                "title": "5 Marla Double Story House in Johar Town Phase 2 Lahore",
                "description": "Collected via authorized partner feed: 5 Marla brand new house in Johar Town Phase 2 near Doctors Hospital with 3 bedrooms, marble floors, and garage.",
                "listing_type": "buy",
                "property_type": "Houses",
                "city": "Lahore",
                "area": "Johar Town",
                "housing_society": "Johar Town Phase 2",
                "complete_address": "Block G-1, Johar Town, Lahore",
                "latitude": 31.4691,
                "longitude": 74.2728,
                "is_exact_location": False,
                "asking_price": 17500000,
                "size_value": 5,
                "size_unit": "Marla",
                "bedrooms": 3,
                "bathrooms": 4,
                "is_furnished": False,
                "construction_status": "new",
                "images": [
                    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1000&q=80"
                ],
                "is_demo": True,
            },
            {
                "external_id": "pk-feed-isb-202",
                "external_url": "https://partner-feed.example.pk/listings/pk-feed-isb-202",
                "source_name": "Authorized Partner JSON Feed",
                "title": "2 Bed Furnished Executive Apartment for Rent in Gulberg Greens Islamabad",
                "description": "Collected via authorized partner feed: Executive 2-bedroom apartment for rent in Gulberg Greens with lift, gym access, and dedicated parking.",
                "listing_type": "rent",
                "property_type": "Apartments",
                "city": "Islamabad",
                "area": "Gulberg Greens",
                "housing_society": "Gulberg Residencia",
                "complete_address": "Civic Block, Gulberg Greens, Islamabad",
                "latitude": 33.6119,
                "longitude": 73.1645,
                "is_exact_location": False,
                "monthly_rent": 65000,
                "security_deposit": 130000,
                "size_value": 1250,
                "size_unit": "Sq. Ft.",
                "bedrooms": 2,
                "bathrooms": 2,
                "is_furnished": True,
                "construction_status": "new",
                "images": [
                    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80"
                ],
                "is_demo": True,
            },
            {
                "external_id": "pk-feed-lhr-dup-match",
                "external_url": "https://partner-feed.example.pk/listings/pk-feed-lhr-dup-match",
                "source_name": "Authorized Partner JSON Feed",
                "title": "5 Marla Modern Brand New House Near Raiwind Road",
                "description": "Architect-designed 5 Marla double-story house near Raiwind Road with 3 bedrooms and modern kitchen.",
                "listing_type": "buy",
                "property_type": "Houses",
                "city": "Lahore",
                "area": "Raiwind Road",
                "housing_society": "Lake City / Etihad Town Corridor",
                "complete_address": "Street 14, Block B, Etihad Town, Raiwind Road, Lahore",
                "latitude": 31.3842,
                "longitude": 74.2294,
                "is_exact_location": True,
                "asking_price": 9800000,
                "size_value": 5,
                "size_unit": "Marla",
                "bedrooms": 3,
                "bathrooms": 4,
                "is_furnished": False,
                "construction_status": "new",
                "images": [
                    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80"
                ],
                "is_demo": True,
            },
        ],
    }
