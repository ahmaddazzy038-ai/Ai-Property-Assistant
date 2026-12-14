"""SQLAlchemy ORM models mirroring the 17 Supabase PostgreSQL tables."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    auth_user_id = Column(String(36), unique=True, nullable=True)
    full_name = Column(String(200), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(50), nullable=True)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(30), nullable=False, default="user")  # user, agent, admin
    avatar_url = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    agency_name = Column(String(200), nullable=True)
    is_verified = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    reset_token = Column(String(255), nullable=True)
    reset_token_expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    properties = relationship("Property", back_populates="owner")
    admin_profile = relationship("AdminUser", back_populates="user", uselist=False, cascade="all, delete-orphan")


class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    admin_level = Column(String(30), nullable=False, default="moderator")
    permissions = Column(
        JSON,
        nullable=False,
        default=lambda: {
            "approve_listings": True,
            "manage_sources": True,
            "review_duplicates": True,
            "manage_users": True,
        },
    )
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="admin_profile")


class PropertyCategory(Base):
    __tablename__ = "property_categories"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(120), unique=True, nullable=False)
    slug = Column(String(120), unique=True, nullable=False)
    parent_group = Column(String(50), nullable=False)  # residential, commercial, plot, agricultural
    description = Column(Text, nullable=True)
    icon_name = Column(String(60), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class PropertyLocation(Base):
    __tablename__ = "property_locations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    city = Column(String(100), nullable=False, index=True)
    area = Column(String(150), nullable=False, index=True)
    housing_society = Column(String(200), nullable=True, index=True)
    full_address = Column(Text, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_exact_coordinates = Column(Boolean, nullable=False, default=False)
    nearby_amenities = Column(JSON, nullable=False, default=dict)
    dc_rate_per_marla = Column(Numeric(15, 2), nullable=True)
    fbr_rate_per_marla = Column(Numeric(15, 2), nullable=True)
    avg_market_rate_per_marla = Column(Numeric(15, 2), nullable=True)
    valuation_source = Column(String(255), default="District Collector & FBR Statutory Tables")
    valuation_updated_at = Column(DateTime(timezone=True), default=utcnow)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class PropertySource(Base):
    __tablename__ = "property_sources"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(150), unique=True, nullable=False)
    slug = Column(String(120), unique=True, nullable=False)
    base_url = Column(Text, nullable=False)
    adapter_type = Column(String(50), nullable=False)  # official_api, partner_feed, rss_feed, adapter_pending_auth, direct_user
    is_enabled = Column(Boolean, nullable=False, default=False)
    requires_authorization = Column(Boolean, nullable=False, default=True)
    authorization_status = Column(String(50), nullable=False, default="pending_permission")
    sync_interval_hours = Column(Integer, nullable=False, default=6)
    last_sync_at = Column(DateTime(timezone=True), nullable=True)
    last_sync_status = Column(String(50), default="idle")
    config = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Property(Base):
    __tablename__ = "properties"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    category_id = Column(String(36), ForeignKey("property_categories.id", ondelete="SET NULL"), nullable=True)
    location_id = Column(String(36), ForeignKey("property_locations.id", ondelete="SET NULL"), nullable=True)
    source_id = Column(String(36), ForeignKey("property_sources.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(255), nullable=False)
    slug = Column(String(280), unique=True, nullable=True)
    description = Column(Text, nullable=False)
    listing_type = Column(String(20), nullable=False, index=True)  # buy, rent
    property_type = Column(String(100), nullable=False, index=True)

    city = Column(String(100), nullable=False, index=True)
    area = Column(String(150), nullable=False, index=True)
    housing_society = Column(String(200), nullable=True, index=True)
    complete_address = Column(Text, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_exact_location = Column(Boolean, nullable=False, default=False)

    asking_price = Column(Numeric(18, 2), nullable=True, index=True)
    monthly_rent = Column(Numeric(18, 2), nullable=True, index=True)
    security_deposit = Column(Numeric(18, 2), nullable=True)
    currency = Column(String(10), nullable=False, default="PKR")

    size_value = Column(Numeric(12, 2), nullable=False)
    size_unit = Column(String(30), nullable=False)  # Marla, Kanal, Sq. Ft., Sq. Yds., Acre
    size_sqft = Column(Numeric(14, 2), nullable=True)
    size_marla = Column(Numeric(14, 4), nullable=True, index=True)

    bedrooms = Column(Integer, default=0)
    bathrooms = Column(Integer, default=0)
    is_furnished = Column(Boolean, default=False)
    construction_status = Column(String(40), default="new")  # new, old, under_construction, plot

    owner_name = Column(String(200), nullable=True)
    contact_phone = Column(String(50), nullable=True)
    contact_email = Column(String(255), nullable=True)

    approval_status = Column(String(30), nullable=False, default="pending", index=True)  # pending, approved, rejected
    rejection_reason = Column(Text, nullable=True)
    availability_status = Column(String(30), nullable=False, default="available", index=True)  # available, sold, rented, unavailable
    is_featured = Column(Boolean, nullable=False, default=False)
    is_third_party = Column(Boolean, nullable=False, default=False)
    is_demo = Column(Boolean, nullable=False, default=False)

    original_source_name = Column(String(150), nullable=True)
    original_listing_url = Column(Text, nullable=True)
    duplicate_group_id = Column(String(36), nullable=True, index=True)
    duplicate_review_status = Column(String(30), default="clean")  # clean, merged, pending_review, confirmed_unique

    views_count = Column(Integer, nullable=False, default=0)
    collected_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    owner = relationship("User", back_populates="properties")
    category = relationship("PropertyCategory")
    location = relationship("PropertyLocation")
    source = relationship("PropertySource")
    images = relationship("PropertyImage", back_populates="property", cascade="all, delete-orphan", order_by="PropertyImage.sort_order")
    price_history_entries = relationship("PriceHistory", back_populates="property", cascade="all, delete-orphan", order_by="PriceHistory.recorded_at.desc()")
    external_listings = relationship("ExternalSourceListing", foreign_keys="ExternalSourceListing.property_id", back_populates="property")


class PropertyImage(Base):
    __tablename__ = "property_images"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url = Column(Text, nullable=False)
    storage_path = Column(Text, nullable=True)
    caption = Column(String(255), nullable=True)
    is_primary = Column(Boolean, nullable=False, default=False)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    property = relationship("Property", back_populates="images")


class ExternalSourceListing(Base):
    __tablename__ = "external_source_listings"
    __table_args__ = (UniqueConstraint("source_id", "external_id", name="uq_source_external_id"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="SET NULL"), nullable=True)
    source_id = Column(String(36), ForeignKey("property_sources.id", ondelete="CASCADE"), nullable=False)
    external_id = Column(String(255), nullable=False)
    external_url = Column(Text, nullable=False)
    raw_title = Column(String(255), nullable=False)
    raw_price = Column(Numeric(18, 2), nullable=True)
    raw_listing_type = Column(String(20), nullable=True)
    raw_location = Column(String(255), nullable=True)
    raw_size = Column(String(100), nullable=True)
    raw_description = Column(Text, nullable=True)
    raw_payload = Column(JSON, nullable=False, default=dict)
    content_hash = Column(String(128), nullable=True)
    availability_status = Column(String(30), nullable=False, default="available")
    duplicate_confidence = Column(Float, nullable=True)
    duplicate_candidate_property_id = Column(String(36), ForeignKey("properties.id", ondelete="SET NULL"), nullable=True)
    duplicate_status = Column(String(30), nullable=False, default="unique")  # unique, auto_grouped, pending_review, dismissed
    collected_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    last_seen_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    property = relationship("Property", foreign_keys=[property_id], back_populates="external_listings")
    candidate_property = relationship("Property", foreign_keys=[duplicate_candidate_property_id])
    source = relationship("PropertySource")


class PropertyInquiry(Base):
    __tablename__ = "property_inquiries"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    buyer_name = Column(String(200), nullable=False)
    buyer_email = Column(String(255), nullable=False)
    buyer_phone = Column(String(50), nullable=False)
    offered_price = Column(Numeric(18, 2), nullable=True)
    message = Column(Text, nullable=False)
    status = Column(String(30), nullable=False, default="new")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    property = relationship("Property")


class RentalInquiry(Base):
    __tablename__ = "rental_inquiries"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    tenant_name = Column(String(200), nullable=False)
    tenant_email = Column(String(255), nullable=False)
    tenant_phone = Column(String(50), nullable=False)
    desired_move_in_date = Column(Date, nullable=True)
    lease_duration_months = Column(Integer, default=12)
    offered_monthly_rent = Column(Numeric(18, 2), nullable=True)
    message = Column(Text, nullable=False)
    status = Column(String(30), nullable=False, default="new")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    property = relationship("Property")


class Favourite(Base):
    __tablename__ = "favourites"
    __table_args__ = (UniqueConstraint("user_id", "property_id", name="uq_user_favourite_property"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    property = relationship("Property")


class PriceHistory(Base):
    __tablename__ = "price_history"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    price_type = Column(String(30), nullable=False)  # asking_price, monthly_rent, estimated_market
    old_price = Column(Numeric(18, 2), nullable=True)
    new_price = Column(Numeric(18, 2), nullable=False)
    change_source = Column(String(60), nullable=False, default="manual")
    recorded_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    property = relationship("Property", back_populates="price_history_entries")


class ChatConversation(Base):
    __tablename__ = "chat_conversations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    session_token = Column(String(120), nullable=False, index=True)
    title = Column(String(200), default="Pakistan Property AI Search")
    context_json = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    messages = relationship("ChatMessage", back_populates="conversation", cascade="all, delete-orphan", order_by="ChatMessage.created_at.asc()")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    conversation_id = Column(String(36), ForeignKey("chat_conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user, assistant, tool
    content = Column(Text, nullable=False)
    matched_property_ids = Column(JSON, nullable=False, default=list)
    extracted_filters = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    conversation = relationship("ChatConversation", back_populates="messages")


class Report(Base):
    __tablename__ = "reports"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    reporter_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reason = Column(String(50), nullable=False)
    details = Column(Text, nullable=True)
    status = Column(String(30), nullable=False, default="open")
    reviewed_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    property = relationship("Property")


class SyncJob(Base):
    __tablename__ = "sync_jobs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    source_id = Column(String(36), ForeignKey("property_sources.id", ondelete="SET NULL"), nullable=True)
    job_type = Column(String(30), nullable=False)  # incremental, full_sync, manual_trigger
    status = Column(String(30), nullable=False, default="queued")
    records_collected = Column(Integer, nullable=False, default=0)
    records_updated = Column(Integer, nullable=False, default=0)
    duplicates_detected = Column(Integer, nullable=False, default=0)
    unavailable_marked = Column(Integer, nullable=False, default=0)
    retry_count = Column(Integer, nullable=False, default=0)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    source = relationship("PropertySource")


class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    sync_job_id = Column(String(36), ForeignKey("sync_jobs.id", ondelete="CASCADE"), nullable=True, index=True)
    source_id = Column(String(36), ForeignKey("property_sources.id", ondelete="SET NULL"), nullable=True)
    level = Column(String(20), nullable=False, default="INFO")
    event_type = Column(String(80), nullable=False)
    message = Column(Text, nullable=False)
    metadata_json = Column("metadata", JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
