"""Autonomous Property Data Collection Agent.

Handles scheduled, manual, and direct partner-feed synchronization across Pakistani property sources:
- Robots.txt compliance & zero anti-bot bypass
- Retries with exponential backoff & source latency telemetry
- Automatic geocoding fallback for city/housing-society coordinates
- Local caching/verification of permitted property images
- Price-change & price-drop alert detection -> price_history + agent_logs
- Unavailable property detection on full_sync
- Multi-signal duplicate detection (auto-group >= 0.86; flag 0.60-0.85 for admin review)
"""

import asyncio
import hashlib
import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.adapters.base import AuthorizationRequiredError, NormalizedListing
from app.adapters.portal_adapters import get_adapter_registry, normalize_raw_item
from app.agent.geocoder import resolve_coordinates
from app.agent.media_cache import cache_permitted_images
from app.database import SessionLocal
from app.models import (
    AgentLog,
    ExternalSourceListing,
    PriceHistory,
    Property,
    PropertyCategory,
    PropertyImage,
    PropertySource,
    SyncJob,
)
from app.services.deduplication import find_duplicate_candidate
from app.services.valuation import convert_to_sqft_and_marla


def _log(
    db: Session,
    *,
    sync_job_id: str,
    source_id: Optional[str],
    level: str,
    event_type: str,
    message: str,
    metadata: Optional[dict] = None,
) -> None:
    entry = AgentLog(
        sync_job_id=sync_job_id,
        source_id=source_id,
        level=level,
        event_type=event_type,
        message=message,
        metadata_json=metadata or {},
    )
    db.add(entry)
    db.commit()


def _hash_listing(item: NormalizedListing) -> str:
    payload = json.dumps(
        {
            "title": item.title,
            "asking_price": item.asking_price,
            "monthly_rent": item.monthly_rent,
            "availability": item.availability_status,
            "description": item.description[:200],
        },
        sort_keys=True,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


async def _process_normalized_listings(
    db: Session,
    *,
    source: PropertySource,
    job: SyncJob,
    listings: List[NormalizedListing],
    job_type: str,
) -> dict:
    categories = {c.name.lower(): c.id for c in db.query(PropertyCategory).all()}
    collected = 0
    updated = 0
    dups = 0
    unavailable_marked = 0
    seen_external_ids = set()

    for item in listings:
        seen_external_ids.add(item.external_id)
        new_hash = _hash_listing(item)
        size_sqft, size_marla = convert_to_sqft_and_marla(item.size_value, item.size_unit)
        item_price = item.asking_price if item.listing_type == "buy" else item.monthly_rent
        lat, lng, exact_loc = resolve_coordinates(
            item.city, item.area, item.latitude, item.longitude, item.is_exact_location
        )
        cached_images = await cache_permitted_images(item.images)

        existing_ext = (
            db.query(ExternalSourceListing)
            .filter(
                ExternalSourceListing.source_id == source.id,
                ExternalSourceListing.external_id == item.external_id,
            )
            .first()
        )

        if existing_ext:
            existing_ext.last_seen_at = datetime.now(timezone.utc)
            existing_ext.availability_status = item.availability_status
            if existing_ext.content_hash != new_hash:
                existing_ext.content_hash = new_hash
                existing_ext.raw_title = item.title
                existing_ext.raw_price = item_price
                existing_ext.raw_description = item.description
                existing_ext.raw_payload = item.raw_payload
                if existing_ext.property_id:
                    prop = db.query(Property).filter(Property.id == existing_ext.property_id).first()
                    if prop:
                        old_val = float(prop.asking_price if prop.listing_type == "buy" else (prop.monthly_rent or 0))
                        if item_price is not None and abs(old_val - float(item_price)) > 1:
                            db.add(
                                PriceHistory(
                                    property_id=prop.id,
                                    price_type="asking_price" if prop.listing_type == "buy" else "monthly_rent",
                                    old_price=old_val,
                                    new_price=item_price,
                                    change_source=f"agent_sync:{source.slug}",
                                )
                            )
                            if old_val > 0 and float(item_price) < old_val:
                                drop_pct = round(((old_val - float(item_price)) / old_val) * 100, 1)
                                _log(
                                    db,
                                    sync_job_id=job.id,
                                    source_id=source.id,
                                    level="INFO",
                                    event_type="price_drop_alert",
                                    message=f"Price drop (-{drop_pct}%) detected on '{prop.title}' from {old_val:,.0f} to {float(item_price):,.0f} PKR.",
                                    metadata={"property_id": prop.id, "drop_pct": drop_pct},
                                )
                            if prop.listing_type == "buy":
                                prop.asking_price = item.asking_price
                            else:
                                prop.monthly_rent = item.monthly_rent
                        prop.availability_status = item.availability_status
                        prop.collected_at = datetime.now(timezone.utc)
                        updated += 1
            db.commit()
            continue

        cand_prop, confidence, reason = find_duplicate_candidate(
            db,
            city=item.city,
            area=item.area,
            housing_society=item.housing_society,
            listing_type=item.listing_type,
            property_type=item.property_type,
            size_marla=size_marla,
            price=item_price,
            title=item.title,
            description=item.description,
            latitude=lat,
            longitude=lng,
        )

        if cand_prop and confidence >= 0.86:
            if not cand_prop.duplicate_group_id:
                cand_prop.duplicate_group_id = str(uuid.uuid4())
            db.add(
                ExternalSourceListing(
                    property_id=cand_prop.id,
                    source_id=source.id,
                    external_id=item.external_id,
                    external_url=item.external_url,
                    raw_title=item.title,
                    raw_price=item_price,
                    raw_listing_type=item.listing_type,
                    raw_location=f"{item.area}, {item.city}",
                    raw_size=f"{item.size_value:g} {item.size_unit}",
                    raw_description=item.description,
                    raw_payload=item.raw_payload,
                    content_hash=new_hash,
                    duplicate_confidence=confidence,
                    duplicate_candidate_property_id=cand_prop.id,
                    duplicate_status="auto_grouped",
                )
            )
            dups += 1
            _log(
                db,
                sync_job_id=job.id,
                source_id=source.id,
                level="INFO",
                event_type="duplicate_auto_grouped",
                message=f"Auto-grouped '{item.title}' with '{cand_prop.title}' (confidence {confidence:.2f}: {reason})",
            )
            db.commit()
            continue

        new_prop = Property(
            source_id=source.id,
            category_id=categories.get(item.property_type.lower()),
            title=item.title,
            slug=f"{source.slug}-{item.external_id}-{uuid.uuid4().hex[:6]}",
            description=item.description,
            listing_type=item.listing_type,
            property_type=item.property_type,
            city=item.city,
            area=item.area,
            housing_society=item.housing_society,
            complete_address=item.complete_address,
            latitude=lat,
            longitude=lng,
            is_exact_location=exact_loc,
            asking_price=item.asking_price,
            monthly_rent=item.monthly_rent,
            security_deposit=item.security_deposit,
            size_value=item.size_value,
            size_unit=item.size_unit,
            size_sqft=size_sqft,
            size_marla=size_marla,
            bedrooms=item.bedrooms,
            bathrooms=item.bathrooms,
            is_furnished=item.is_furnished,
            construction_status=item.construction_status,
            approval_status="approved",
            availability_status=item.availability_status,
            is_third_party=True,
            is_demo=bool(item.raw_payload.get("is_demo", False)),
            original_source_name=item.source_name,
            original_listing_url=item.external_url,
            duplicate_review_status="pending_review" if (cand_prop and confidence >= 0.60) else "clean",
            collected_at=datetime.now(timezone.utc),
        )
        db.add(new_prop)
        db.flush()

        for idx, img_url in enumerate(cached_images):
            db.add(
                PropertyImage(
                    property_id=new_prop.id,
                    image_url=img_url,
                    is_primary=(idx == 0),
                    sort_order=idx,
                )
            )

        if item_price is not None:
            db.add(
                PriceHistory(
                    property_id=new_prop.id,
                    price_type="asking_price" if item.listing_type == "buy" else "monthly_rent",
                    old_price=None,
                    new_price=item_price,
                    change_source=f"agent_sync:{source.slug}",
                )
            )

        dup_status = "pending_review" if (cand_prop and confidence >= 0.60) else "unique"
        if dup_status == "pending_review":
            dups += 1

        db.add(
            ExternalSourceListing(
                property_id=new_prop.id,
                source_id=source.id,
                external_id=item.external_id,
                external_url=item.external_url,
                raw_title=item.title,
                raw_price=item_price,
                raw_listing_type=item.listing_type,
                raw_location=f"{item.area}, {item.city}",
                raw_size=f"{item.size_value:g} {item.size_unit}",
                raw_description=item.description,
                raw_payload=item.raw_payload,
                content_hash=new_hash,
                duplicate_confidence=confidence if cand_prop else None,
                duplicate_candidate_property_id=cand_prop.id if (cand_prop and confidence >= 0.60) else None,
                duplicate_status=dup_status,
            )
        )
        collected += 1
        db.commit()

    if job_type == "full_sync" and seen_external_ids:
        stale = (
            db.query(ExternalSourceListing)
            .filter(
                ExternalSourceListing.source_id == source.id,
                ExternalSourceListing.availability_status == "available",
                ExternalSourceListing.external_id.notin_(list(seen_external_ids)),
            )
            .all()
        )
        for st in stale:
            st.availability_status = "unavailable"
            if st.property_id:
                p = db.query(Property).filter(Property.id == st.property_id).first()
                if p:
                    p.availability_status = "unavailable"
            unavailable_marked += 1
        db.commit()

    return {
        "collected": collected,
        "updated": updated,
        "duplicates": dups,
        "unavailable_marked": unavailable_marked,
    }


async def run_source_sync(
    source_slug: Optional[str] = None,
    job_type: str = "incremental",
    max_retries: int = 3,
) -> List[dict]:
    """Execute synchronization for one source or all enabled external sources."""
    db = SessionLocal()
    registry = get_adapter_registry()
    summaries: List[dict] = []

    try:
        query = db.query(PropertySource).filter(PropertySource.slug != "direct-user")
        if source_slug:
            query = query.filter(PropertySource.slug == source_slug)
        else:
            query = query.filter(PropertySource.is_enabled.is_(True))

        sources = query.all()

        for source in sources:
            t_start = time.monotonic()
            job = SyncJob(
                source_id=source.id,
                job_type=job_type,
                status="running",
                started_at=datetime.now(timezone.utc),
            )
            db.add(job)
            db.commit()
            db.refresh(job)

            adapter = registry.get(source.slug)
            if not adapter:
                job.status = "skipped"
                job.error_message = f"No adapter registered for {source.slug}"
                job.completed_at = datetime.now(timezone.utc)
                db.commit()
                _log(db, sync_job_id=job.id, source_id=source.id, level="WARNING", event_type="adapter_missing", message=job.error_message)
                summaries.append({"source": source.slug, "status": job.status})
                continue

            if not adapter.is_authorized():
                job.status = "skipped"
                job.error_message = (
                    f"{source.name} is awaiting official API authorization / permitted feed configuration."
                )
                job.completed_at = datetime.now(timezone.utc)
                source.last_sync_status = "pending_permission"
                db.commit()
                _log(db, sync_job_id=job.id, source_id=source.id, level="INFO", event_type="authorization_pending", message=job.error_message)
                summaries.append({"source": source.slug, "status": "skipped", "reason": "authorization_pending"})
                continue

            listings: List[NormalizedListing] = []
            last_error: Optional[str] = None
            for attempt in range(1, max_retries + 1):
                try:
                    listings = await adapter.fetch_listings(job_type=job_type)
                    last_error = None
                    break
                except AuthorizationRequiredError as exc:
                    last_error = str(exc)
                    break
                except Exception as exc:
                    last_error = str(exc)
                    job.retry_count = attempt
                    db.commit()
                    _log(
                        db,
                        sync_job_id=job.id,
                        source_id=source.id,
                        level="WARNING",
                        event_type="sync_retry",
                        message=f"Attempt {attempt}/{max_retries} failed for {source.name}: {exc}",
                    )
                    if attempt < max_retries:
                        await asyncio.sleep(min(2 ** attempt, 5))

            if last_error is not None:
                job.status = "failed"
                job.error_message = last_error
                job.completed_at = datetime.now(timezone.utc)
                source.last_sync_status = "failed"
                db.commit()
                _log(db, sync_job_id=job.id, source_id=source.id, level="ERROR", event_type="sync_failed", message=last_error)
                summaries.append({"source": source.slug, "status": "failed", "error": last_error})
                continue

            stats = await _process_normalized_listings(
                db, source=source, job=job, listings=listings, job_type=job_type
            )
            duration_ms = round((time.monotonic() - t_start) * 1000, 1)

            job.status = "completed"
            job.records_collected = stats["collected"]
            job.records_updated = stats["updated"]
            job.duplicates_detected = stats["duplicates"]
            job.unavailable_marked = stats["unavailable_marked"]
            job.completed_at = datetime.now(timezone.utc)
            source.last_sync_at = datetime.now(timezone.utc)
            source.last_sync_status = "completed"
            db.commit()

            _log(
                db,
                sync_job_id=job.id,
                source_id=source.id,
                level="INFO",
                event_type="sync_completed",
                message=(
                    f"Synced {source.name} ({job_type}) in {duration_ms}ms: {stats['collected']} collected, "
                    f"{stats['updated']} updated, {stats['duplicates']} duplicates detected, "
                    f"{stats['unavailable_marked']} marked unavailable."
                ),
                metadata={**stats, "duration_ms": duration_ms},
            )
            summaries.append({"source": source.slug, "status": "completed", "duration_ms": duration_ms, **stats})
    finally:
        db.close()

    return summaries


async def ingest_authorized_partner_items(source_slug: str, raw_items: List[Dict[str, Any]]) -> dict:
    """Directly run the autonomous collection pipeline on an authorized JSON/RSS payload."""
    db = SessionLocal()
    try:
        source = db.query(PropertySource).filter(PropertySource.slug == source_slug).first()
        if not source:
            source = db.query(PropertySource).filter(PropertySource.slug == "partner-json-feed").first()
        job = SyncJob(
            source_id=source.id,
            job_type="manual_trigger",
            status="running",
            started_at=datetime.now(timezone.utc),
        )
        db.add(job)
        db.commit()
        db.refresh(job)

        normalized = [normalize_raw_item(item, source.name) for item in raw_items]
        stats = await _process_normalized_listings(
            db, source=source, job=job, listings=normalized, job_type="manual_trigger"
        )
        job.status = "completed"
        job.records_collected = stats["collected"]
        job.records_updated = stats["updated"]
        job.duplicates_detected = stats["duplicates"]
        job.completed_at = datetime.now(timezone.utc)
        source.last_sync_at = datetime.now(timezone.utc)
        source.last_sync_status = "completed"
        db.commit()

        _log(
            db,
            sync_job_id=job.id,
            source_id=source.id,
            level="INFO",
            event_type="partner_feed_imported",
            message=f"Imported {len(raw_items)} partner items into {source.name}: {stats}",
            metadata=stats,
        )
        return {"source": source.slug, "job_id": job.id, **stats}
    finally:
        db.close()
