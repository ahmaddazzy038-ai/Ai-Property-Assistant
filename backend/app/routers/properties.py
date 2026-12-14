"""Property search, budget finder, CRUD, valuation, maps/nearby, and reporting routes."""

import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, get_optional_current_user
from app.database import get_db
from app.models import (
    ExternalSourceListing,
    PriceHistory,
    Property,
    PropertyCategory,
    PropertyImage,
    PropertyLocation,
    PropertySource,
    Report,
    User,
)
from app.schemas import (
    PropertyCreate,
    PropertyListResponse,
    PropertyOut,
    PropertyUpdate,
    ReportCreate,
)
from app.services.valuation import convert_to_sqft_and_marla, estimate_property_valuation

router = APIRouter(prefix="/api/properties", tags=["Properties"])


def serialize_property(prop: Property, db: Session) -> dict:
    """Serialize ORM Property with images, price history, external source links, and nearby amenities."""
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

    ext_rows = (
        db.query(ExternalSourceListing)
        .options(joinedload(ExternalSourceListing.source))
        .filter(ExternalSourceListing.property_id == prop.id)
        .all()
    )

    data = PropertyOut.model_validate(prop).model_dump()
    data["nearby_amenities"] = loc.nearby_amenities if loc else {}
    data["external_sources"] = [
        {
            "id": e.id,
            "source_id": e.source_id,
            "source_name": e.source.name if e.source else prop.original_source_name,
            "external_url": e.external_url,
            "raw_price": float(e.raw_price) if e.raw_price is not None else None,
            "collected_at": e.collected_at,
        }
        for e in ext_rows
    ]
    return data


@router.get("/meta/catalog")
def get_catalog(db: Session = Depends(get_db)):
    """Return categories, supported cities, popular locations, and market trend highlights."""
    categories = (
        db.query(PropertyCategory)
        .filter(PropertyCategory.is_active.is_(True))
        .order_by(PropertyCategory.sort_order.asc())
        .all()
    )
    locations = db.query(PropertyLocation).all()
    city_counts = (
        db.query(Property.city, func.count(Property.id))
        .filter(Property.approval_status == "approved", Property.availability_status == "available")
        .group_by(Property.city)
        .all()
    )
    count_map = {city: cnt for city, cnt in city_counts}
    supported_cities = [
        "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad",
        "Multan", "Peshawar", "Quetta", "Gujranwala", "Sialkot",
    ]
    return {
        "categories": [
            {
                "id": c.id,
                "name": c.name,
                "slug": c.slug,
                "parent_group": c.parent_group,
                "description": c.description,
                "icon_name": c.icon_name,
            }
            for c in categories
        ],
        "cities": [{"name": city, "count": count_map.get(city, 0)} for city in supported_cities],
        "locations": [
            {
                "id": l.id,
                "city": l.city,
                "area": l.area,
                "housing_society": l.housing_society,
                "latitude": l.latitude,
                "longitude": l.longitude,
                "avg_market_rate_per_marla": float(l.avg_market_rate_per_marla) if l.avg_market_rate_per_marla else None,
                "dc_rate_per_marla": float(l.dc_rate_per_marla) if l.dc_rate_per_marla else None,
                "fbr_rate_per_marla": float(l.fbr_rate_per_marla) if l.fbr_rate_per_marla else None,
            }
            for l in locations
        ],
    }


@router.get("", response_model=PropertyListResponse)
def list_properties(
    listing_type: Optional[str] = Query(default=None, pattern="^(buy|rent)$"),
    city: Optional[str] = None,
    area: Optional[str] = None,
    housing_society: Optional[str] = None,
    location: Optional[str] = None,
    property_type: Optional[str] = None,
    min_budget: Optional[float] = Query(default=None, ge=0),
    max_budget: Optional[float] = Query(default=None, ge=0),
    min_size_marla: Optional[float] = Query(default=None, ge=0),
    max_size_marla: Optional[float] = Query(default=None, ge=0),
    bedrooms: Optional[int] = Query(default=None, ge=0),
    bathrooms: Optional[int] = Query(default=None, ge=0),
    is_furnished: Optional[bool] = None,
    construction_status: Optional[str] = None,
    featured_only: bool = False,
    q_text: Optional[str] = None,
    sort_by: str = Query(
        default="recent",
        pattern="^(recent|lowest_price|highest_price|size_desc|size_asc|location)$",
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.price_history_entries))
        .filter(
            Property.approval_status == "approved",
            Property.availability_status == "available",
        )
    )

    if listing_type:
        query = query.filter(Property.listing_type == listing_type)
    if city:
        query = query.filter(func.lower(Property.city) == city.lower().strip())
    if area:
        query = query.filter(func.lower(Property.area).like(f"%{area.lower().strip()}%"))
    if housing_society:
        query = query.filter(func.lower(Property.housing_society).like(f"%{housing_society.lower().strip()}%"))
    if location:
        term = f"%{location.lower().strip()}%"
        query = query.filter(
            or_(
                func.lower(Property.city).like(term),
                func.lower(Property.area).like(term),
                func.lower(Property.housing_society).like(term),
                func.lower(Property.complete_address).like(term),
            )
        )
    if property_type:
        query = query.filter(func.lower(Property.property_type) == property_type.lower().strip())

    # Separate rental and purchase price filters
    if min_budget is not None or max_budget is not None:
        if listing_type == "rent":
            if min_budget is not None:
                query = query.filter(Property.monthly_rent.isnot(None), Property.monthly_rent >= min_budget)
            if max_budget is not None:
                query = query.filter(Property.monthly_rent.isnot(None), Property.monthly_rent <= max_budget)
        elif listing_type == "buy":
            if min_budget is not None:
                query = query.filter(Property.asking_price.isnot(None), Property.asking_price >= min_budget)
            if max_budget is not None:
                query = query.filter(Property.asking_price.isnot(None), Property.asking_price <= max_budget)
        else:
            effective_price = func.coalesce(Property.asking_price, Property.monthly_rent)
            if min_budget is not None:
                query = query.filter(effective_price >= min_budget)
            if max_budget is not None:
                query = query.filter(effective_price <= max_budget)

    if min_size_marla is not None:
        query = query.filter(Property.size_marla >= min_size_marla)
    if max_size_marla is not None:
        query = query.filter(Property.size_marla <= max_size_marla)
    if bedrooms is not None:
        query = query.filter(Property.bedrooms >= bedrooms)
    if bathrooms is not None:
        query = query.filter(Property.bathrooms >= bathrooms)
    if is_furnished is not None:
        query = query.filter(Property.is_furnished.is_(is_furnished))
    if construction_status:
        query = query.filter(Property.construction_status == construction_status)
    if featured_only:
        query = query.filter(Property.is_featured.is_(True))
    if q_text:
        term = f"%{q_text.lower().strip()}%"
        query = query.filter(
            or_(
                func.lower(Property.title).like(term),
                func.lower(Property.description).like(term),
                func.lower(Property.area).like(term),
                func.lower(Property.housing_society).like(term),
                func.lower(Property.city).like(term),
            )
        )

    total = query.count()

    price_expr = func.coalesce(
        Property.asking_price if listing_type == "buy" else Property.monthly_rent if listing_type == "rent" else func.coalesce(Property.asking_price, Property.monthly_rent),
        0,
    )
    if sort_by == "lowest_price":
        query = query.order_by(asc(price_expr))
    elif sort_by == "highest_price":
        query = query.order_by(desc(price_expr))
    elif sort_by == "size_desc":
        query = query.order_by(desc(Property.size_marla))
    elif sort_by == "size_asc":
        query = query.order_by(asc(Property.size_marla))
    elif sort_by == "location":
        query = query.order_by(asc(Property.city), asc(Property.area))
    else:
        query = query.order_by(desc(Property.created_at))

    rows = query.offset((page - 1) * page_size).limit(page_size).all()
    return PropertyListResponse(
        items=[serialize_property(r, db) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/my/listings", response_model=List[PropertyOut])
def get_my_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.price_history_entries))
        .filter(Property.owner_id == current_user.id)
        .order_by(Property.created_at.desc())
        .all()
    )
    return [serialize_property(r, db) for r in rows]


@router.get("/{property_id}", response_model=PropertyOut)
def get_property_detail(
    property_id: str,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    prop = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.price_history_entries))
        .filter(Property.id == property_id)
        .first()
    )
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    if prop.approval_status != "approved":
        is_owner = current_user and prop.owner_id == current_user.id
        is_admin = current_user and current_user.role == "admin"
        if not (is_owner or is_admin):
            raise HTTPException(status_code=403, detail="This listing is pending admin approval.")

    prop.views_count += 1
    db.commit()
    db.refresh(prop)
    return serialize_property(prop, db)


@router.get("/{property_id}/valuation")
def get_property_valuation(property_id: str, db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    return estimate_property_valuation(db, prop)


@router.post("", response_model=PropertyOut, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.listing_type == "buy" and not payload.asking_price:
        raise HTTPException(status_code=400, detail="Asking price is required for properties for sale.")
    if payload.listing_type == "rent" and not payload.monthly_rent:
        raise HTTPException(status_code=400, detail="Monthly rent is required for rental properties.")

    sqft, marla = convert_to_sqft_and_marla(payload.size_value, payload.size_unit)
    cat = db.query(PropertyCategory).filter(func.lower(PropertyCategory.name) == payload.property_type.lower()).first()
    direct_src = db.query(PropertySource).filter(PropertySource.slug == "direct-user").first()
    loc = (
        db.query(PropertyLocation)
        .filter(
            func.lower(PropertyLocation.city) == payload.city.lower(),
            func.lower(PropertyLocation.area) == payload.area.lower(),
        )
        .first()
    )

    lat = payload.latitude if payload.latitude is not None else (loc.latitude if loc else None)
    lng = payload.longitude if payload.longitude is not None else (loc.longitude if loc else None)
    is_exact = payload.is_exact_location if payload.latitude is not None else False

    prop = Property(
        owner_id=current_user.id,
        category_id=cat.id if cat else None,
        location_id=loc.id if loc else None,
        source_id=direct_src.id if direct_src else None,
        title=payload.title.strip(),
        slug=f"listing-{uuid.uuid4().hex[:10]}",
        description=payload.description.strip(),
        listing_type=payload.listing_type,
        property_type=payload.property_type,
        city=payload.city.strip(),
        area=payload.area.strip(),
        housing_society=payload.housing_society.strip() if payload.housing_society else None,
        complete_address=payload.complete_address,
        latitude=lat,
        longitude=lng,
        is_exact_location=is_exact,
        asking_price=payload.asking_price if payload.listing_type == "buy" else None,
        monthly_rent=payload.monthly_rent if payload.listing_type == "rent" else None,
        security_deposit=payload.security_deposit if payload.listing_type == "rent" else None,
        size_value=payload.size_value,
        size_unit=payload.size_unit,
        size_sqft=sqft,
        size_marla=marla,
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        is_furnished=payload.is_furnished,
        construction_status=payload.construction_status,
        owner_name=payload.owner_name or current_user.full_name,
        contact_phone=payload.contact_phone or current_user.phone,
        contact_email=payload.contact_email or current_user.email,
        approval_status="pending",  # Requires admin approval before public visibility
        availability_status="available",
        is_third_party=False,
        is_demo=False,
        original_source_name="Pakistan Property AI Direct",
    )
    db.add(prop)
    db.flush()

    for idx, url in enumerate(payload.image_urls):
        if url.strip():
            db.add(
                PropertyImage(
                    property_id=prop.id,
                    image_url=url.strip(),
                    is_primary=(idx == 0),
                    sort_order=idx,
                )
            )

    initial_price = payload.asking_price if payload.listing_type == "buy" else payload.monthly_rent
    if initial_price:
        db.add(
            PriceHistory(
                property_id=prop.id,
                price_type="asking_price" if payload.listing_type == "buy" else "monthly_rent",
                old_price=None,
                new_price=initial_price,
                change_source="owner_submission",
            )
        )

    db.commit()
    db.refresh(prop)
    return serialize_property(prop, db)


@router.put("/{property_id}", response_model=PropertyOut)
def update_property(
    property_id: str,
    payload: PropertyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    if prop.owner_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You can only edit your own listings.")

    old_price = float(prop.asking_price if prop.listing_type == "buy" else (prop.monthly_rent or 0))
    update_data = payload.model_dump(exclude_unset=True)
    image_urls = update_data.pop("image_urls", None)

    for key, value in update_data.items():
        setattr(prop, key, value)

    if "size_value" in update_data or "size_unit" in update_data:
        sqft, marla = convert_to_sqft_and_marla(float(prop.size_value), prop.size_unit)
        prop.size_sqft = sqft
        prop.size_marla = marla

    new_price = float(prop.asking_price if prop.listing_type == "buy" else (prop.monthly_rent or 0))
    if new_price > 0 and abs(new_price - old_price) > 1:
        db.add(
            PriceHistory(
                property_id=prop.id,
                price_type="asking_price" if prop.listing_type == "buy" else "monthly_rent",
                old_price=old_price,
                new_price=new_price,
                change_source="owner_edit",
            )
        )

    if image_urls is not None:
        db.query(PropertyImage).filter(PropertyImage.property_id == prop.id).delete()
        for idx, url in enumerate(image_urls):
            if url.strip():
                db.add(
                    PropertyImage(
                        property_id=prop.id,
                        image_url=url.strip(),
                        is_primary=(idx == 0),
                        sort_order=idx,
                    )
                )

    db.commit()
    db.refresh(prop)
    return serialize_property(prop, db)


@router.delete("/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_property(
    property_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    if prop.owner_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You can only delete your own listings.")
    db.delete(prop)
    db.commit()
    return None


@router.post("/{property_id}/report", status_code=status.HTTP_201_CREATED)
def report_property(
    property_id: str,
    payload: ReportCreate,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    report = Report(
        property_id=property_id,
        reporter_user_id=current_user.id if current_user else None,
        reason=payload.reason,
        details=payload.details,
    )
    db.add(report)
    db.commit()
    return {"message": "Property reported for admin review.", "id": report.id}
