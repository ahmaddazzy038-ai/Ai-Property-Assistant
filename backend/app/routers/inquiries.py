"""Buying inquiries, rental inquiries, and user favourites routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, get_optional_current_user
from app.database import get_db
from app.models import Favourite, Property, PropertyInquiry, RentalInquiry, User
from app.routers.properties import serialize_property
from app.schemas import BuyingInquiryCreate, RentalInquiryCreate

router = APIRouter(prefix="/api/inquiries", tags=["Inquiries & Favourites"])


@router.post("/buying", status_code=status.HTTP_201_CREATED)
def submit_buying_inquiry(
    payload: BuyingInquiryCreate,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == payload.property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    inquiry = PropertyInquiry(
        property_id=payload.property_id,
        user_id=current_user.id if current_user else None,
        buyer_name=payload.buyer_name,
        buyer_email=payload.buyer_email,
        buyer_phone=payload.buyer_phone,
        offered_price=payload.offered_price,
        message=payload.message,
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return {"id": inquiry.id, "status": inquiry.status, "message": "Buying inquiry submitted to owner/agent."}


@router.post("/rental", status_code=status.HTTP_201_CREATED)
def submit_rental_inquiry(
    payload: RentalInquiryCreate,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == payload.property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    inquiry = RentalInquiry(
        property_id=payload.property_id,
        user_id=current_user.id if current_user else None,
        tenant_name=payload.tenant_name,
        tenant_email=payload.tenant_email,
        tenant_phone=payload.tenant_phone,
        desired_move_in_date=payload.desired_move_in_date,
        lease_duration_months=payload.lease_duration_months,
        offered_monthly_rent=payload.offered_monthly_rent,
        message=payload.message,
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return {"id": inquiry.id, "status": inquiry.status, "message": "Rental inquiry submitted successfully."}


@router.get("/my")
def get_my_inquiries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    buying = (
        db.query(PropertyInquiry)
        .options(joinedload(PropertyInquiry.property))
        .filter(PropertyInquiry.user_id == current_user.id)
        .order_by(PropertyInquiry.created_at.desc())
        .all()
    )
    rental = (
        db.query(RentalInquiry)
        .options(joinedload(RentalInquiry.property))
        .filter(RentalInquiry.user_id == current_user.id)
        .order_by(RentalInquiry.created_at.desc())
        .all()
    )
    return {
        "buying_inquiries": [
            {
                "id": b.id,
                "property_id": b.property_id,
                "property_title": b.property.title if b.property else "Property",
                "city": b.property.city if b.property else "",
                "offered_price": float(b.offered_price) if b.offered_price else None,
                "message": b.message,
                "status": b.status,
                "created_at": b.created_at,
            }
            for b in buying
        ],
        "rental_inquiries": [
            {
                "id": r.id,
                "property_id": r.property_id,
                "property_title": r.property.title if r.property else "Property",
                "city": r.property.city if r.property else "",
                "desired_move_in_date": r.desired_move_in_date,
                "lease_duration_months": r.lease_duration_months,
                "offered_monthly_rent": float(r.offered_monthly_rent) if r.offered_monthly_rent else None,
                "message": r.message,
                "status": r.status,
                "created_at": r.created_at,
            }
            for r in rental
        ],
    }


@router.get("/favourites")
def list_favourites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    favs = (
        db.query(Favourite)
        .options(joinedload(Favourite.property).joinedload(Property.images))
        .filter(Favourite.user_id == current_user.id)
        .order_by(Favourite.created_at.desc())
        .all()
    )
    return [serialize_property(f.property, db) for f in favs if f.property]


@router.post("/favourites/{property_id}")
def toggle_favourite(
    property_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    existing = (
        db.query(Favourite)
        .filter(Favourite.user_id == current_user.id, Favourite.property_id == property_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"is_favourite": False}
    fav = Favourite(user_id=current_user.id, property_id=property_id)
    db.add(fav)
    db.commit()
    return {"is_favourite": True}
