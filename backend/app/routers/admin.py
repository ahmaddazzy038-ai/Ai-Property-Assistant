"""Admin Dashboard routes: analytics, listing moderation, users, categories, sources, duplicates, reports, and agent logs."""

import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.agent.collector import ingest_authorized_partner_items, run_source_sync
from app.agent.pk_parser import parse_rss_or_json_feed
from pydantic import BaseModel
from app.auth import get_current_admin
from app.database import get_db
from app.models import (
    AgentLog,
    ExternalSourceListing,
    Property,
    PropertyCategory,
    PropertySource,
    Report,
    SyncJob,
    User,
)
from app.routers.properties import serialize_property
from app.schemas import AdminListingAction, CategoryCreate, DuplicateAction, SourceUpdate

router = APIRouter(prefix="/api/admin", tags=["Admin Dashboard"])


@router.get("/overview")
def admin_overview(
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_properties = db.query(func.count(Property.id)).scalar() or 0
    for_sale = db.query(func.count(Property.id)).filter(Property.listing_type == "buy").scalar() or 0
    for_rent = db.query(func.count(Property.id)).filter(Property.listing_type == "rent").scalar() or 0
    pending_approvals = db.query(func.count(Property.id)).filter(Property.approval_status == "pending").scalar() or 0
    rejected_listings = db.query(func.count(Property.id)).filter(Property.approval_status == "rejected").scalar() or 0
    approved_listings = db.query(func.count(Property.id)).filter(Property.approval_status == "approved").scalar() or 0
    duplicate_pending = (
        db.query(func.count(ExternalSourceListing.id))
        .filter(ExternalSourceListing.duplicate_status == "pending_review")
        .scalar()
        or 0
    )
    open_reports = db.query(func.count(Report.id)).filter(Report.status == "open").scalar() or 0
    total_views = db.query(func.coalesce(func.sum(Property.views_count), 0)).scalar() or 0

    city_breakdown = (
        db.query(Property.city, func.count(Property.id))
        .group_by(Property.city)
        .order_by(func.count(Property.id).desc())
        .all()
    )

    return {
        "total_users": total_users,
        "total_properties": total_properties,
        "properties_for_sale": for_sale,
        "properties_for_rent": for_rent,
        "pending_approvals": pending_approvals,
        "rejected_listings": rejected_listings,
        "approved_listings": approved_listings,
        "duplicate_reviews_pending": duplicate_pending,
        "open_reports": open_reports,
        "total_views": int(total_views),
        "city_breakdown": [{"city": c, "count": cnt} for c, cnt in city_breakdown],
    }


@router.get("/listings")
def admin_list_properties(
    approval_status: Optional[str] = None,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Property).options(joinedload(Property.images))
    if approval_status:
        q = q.filter(Property.approval_status == approval_status)
    rows = q.order_by(Property.created_at.desc()).limit(100).all()
    return [serialize_property(r, db) for r in rows]


@router.patch("/listings/{property_id}/moderate")
def moderate_listing(
    property_id: str,
    payload: AdminListingAction,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")
    prop.approval_status = payload.approval_status
    prop.rejection_reason = payload.rejection_reason
    if payload.is_featured is not None:
        prop.is_featured = payload.is_featured
    db.commit()
    db.refresh(prop)
    return serialize_property(prop, db)


@router.get("/users")
def admin_list_users(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "phone": u.phone,
            "role": u.role,
            "city": u.city,
            "is_verified": u.is_verified,
            "is_active": u.is_active,
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.patch("/users/{user_id}/toggle-active")
def toggle_user_active(
    user_id: str,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account.")
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found.")
    u.is_active = not u.is_active
    db.commit()
    return {"id": u.id, "is_active": u.is_active}


@router.post("/categories")
def create_category(
    payload: CategoryCreate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    cat = PropertyCategory(
        name=payload.name,
        slug=payload.slug,
        parent_group=payload.parent_group,
        description=payload.description,
        icon_name=payload.icon_name,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.get("/sources")
def admin_sources(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return db.query(PropertySource).order_by(PropertySource.name.asc()).all()


@router.patch("/sources/{source_id}")
def update_source(
    source_id: str,
    payload: SourceUpdate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    src = db.query(PropertySource).filter(PropertySource.id == source_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="Source not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(src, k, v)
    db.commit()
    db.refresh(src)
    return src


@router.post("/agent/sync")
async def trigger_sync_now(
    source_slug: Optional[str] = None,
    job_type: str = Query(default="manual_trigger", pattern="^(incremental|full_sync|manual_trigger)$"),
    _admin: User = Depends(get_current_admin),
):
    results = await run_source_sync(source_slug=source_slug, job_type=job_type)
    return {"status": "executed", "results": results}


class PartnerFeedImportRequest(BaseModel):
    source_slug: str = "partner-json-feed"
    raw_payload: str


@router.post("/agent/import-feed")
async def import_partner_feed(
    payload: PartnerFeedImportRequest,
    _admin: User = Depends(get_current_admin),
):
    """Ingest an authorized partner JSON or RSS/XML feed through the autonomous agent pipeline."""
    try:
        items = parse_rss_or_json_feed(payload.raw_payload)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid JSON/RSS feed format: {exc}")
    if not items:
        raise HTTPException(status_code=400, detail="No listing items found in payload.")
    result = await ingest_authorized_partner_items(payload.source_slug, items)
    return {"status": "imported", "result": result}


@router.get("/agent/jobs")
def list_sync_jobs(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    jobs = (
        db.query(SyncJob)
        .options(joinedload(SyncJob.source))
        .order_by(SyncJob.started_at.desc())
        .limit(40)
        .all()
    )
    return [
        {
            "id": j.id,
            "source_name": j.source.name if j.source else "All",
            "job_type": j.job_type,
            "status": j.status,
            "records_collected": j.records_collected,
            "records_updated": j.records_updated,
            "duplicates_detected": j.duplicates_detected,
            "unavailable_marked": j.unavailable_marked,
            "retry_count": j.retry_count,
            "error_message": j.error_message,
            "started_at": j.started_at,
            "completed_at": j.completed_at,
        }
        for j in jobs
    ]


@router.get("/agent/logs")
def list_agent_logs(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    logs = db.query(AgentLog).order_by(AgentLog.created_at.desc()).limit(60).all()
    return [
        {
            "id": l.id,
            "sync_job_id": l.sync_job_id,
            "level": l.level,
            "event_type": l.event_type,
            "message": l.message,
            "metadata": l.metadata_json,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/duplicates")
def list_duplicate_reviews(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = (
        db.query(ExternalSourceListing)
        .options(joinedload(ExternalSourceListing.source), joinedload(ExternalSourceListing.candidate_property))
        .filter(ExternalSourceListing.duplicate_status.in_(["pending_review", "auto_grouped"]))
        .order_by(ExternalSourceListing.collected_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "source_name": r.source.name if r.source else "External",
            "external_url": r.external_url,
            "raw_title": r.raw_title,
            "raw_price": float(r.raw_price) if r.raw_price else None,
            "raw_location": r.raw_location,
            "raw_size": r.raw_size,
            "duplicate_confidence": r.duplicate_confidence,
            "duplicate_status": r.duplicate_status,
            "candidate_property": {
                "id": r.candidate_property.id,
                "title": r.candidate_property.title,
                "city": r.candidate_property.city,
                "area": r.candidate_property.area,
                "asking_price": float(r.candidate_property.asking_price) if r.candidate_property.asking_price else None,
                "monthly_rent": float(r.candidate_property.monthly_rent) if r.candidate_property.monthly_rent else None,
            }
            if r.candidate_property
            else None,
        }
        for r in rows
    ]


@router.post("/duplicates/{ext_id}/resolve")
def resolve_duplicate(
    ext_id: str,
    payload: DuplicateAction,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    ext = db.query(ExternalSourceListing).filter(ExternalSourceListing.id == ext_id).first()
    if not ext:
        raise HTTPException(status_code=404, detail="Duplicate record not found.")

    if payload.action == "merge" and ext.duplicate_candidate_property_id:
        cand = db.query(Property).filter(Property.id == ext.duplicate_candidate_property_id).first()
        if cand:
            if not cand.duplicate_group_id:
                cand.duplicate_group_id = str(uuid.uuid4())
            cand.duplicate_review_status = "merged"
            old_prop_id = ext.property_id
            ext.property_id = cand.id
            ext.duplicate_status = "auto_grouped"
            if old_prop_id and old_prop_id != cand.id:
                dup_prop = db.query(Property).filter(Property.id == old_prop_id).first()
                if dup_prop:
                    dup_prop.availability_status = "unavailable"
    else:
        ext.duplicate_status = "dismissed"
        if ext.property_id:
            p = db.query(Property).filter(Property.id == ext.property_id).first()
            if p:
                p.duplicate_review_status = "confirmed_unique"

    db.commit()
    return {"id": ext.id, "duplicate_status": ext.duplicate_status}


@router.get("/reports")
def list_reports(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    reports = (
        db.query(Report)
        .options(joinedload(Report.property))
        .order_by(Report.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "property_id": r.property_id,
            "property_title": r.property.title if r.property else "Deleted",
            "reason": r.reason,
            "details": r.details,
            "status": r.status,
            "created_at": r.created_at,
        }
        for r in reports
    ]


@router.patch("/reports/{report_id}")
def update_report_status(
    report_id: str,
    status_val: str = Query(..., pattern="^(open|investigating|resolved|dismissed)$"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rep = db.query(Report).filter(Report.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Report not found.")
    rep.status = status_val
    rep.reviewed_by = admin.id
    db.commit()
    return {"id": rep.id, "status": rep.status}
