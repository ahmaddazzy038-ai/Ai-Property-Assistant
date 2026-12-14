"""Pydantic v2 request and response schemas."""

from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


# --- Auth & Users ---
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    phone: Optional[str] = None
    city: Optional[str] = None
    role: str = Field(default="user", pattern="^(user|agent)$")
    agency_name: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=6, max_length=128)


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    agency_name: Optional[str] = None
    avatar_url: Optional[str] = None


class UserOut(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    avatar_url: Optional[str] = None
    city: Optional[str] = None
    agency_name: Optional[str] = None
    is_verified: bool
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Properties ---
class PropertyImageOut(BaseModel):
    id: str
    image_url: str
    caption: Optional[str] = None
    is_primary: bool
    sort_order: int

    model_config = {"from_attributes": True}


class PriceHistoryOut(BaseModel):
    id: str
    price_type: str
    old_price: Optional[float] = None
    new_price: float
    change_source: str
    recorded_at: datetime

    model_config = {"from_attributes": True}


class ExternalSourceLinkOut(BaseModel):
    id: str
    source_id: str
    source_name: Optional[str] = None
    external_url: str
    raw_price: Optional[float] = None
    collected_at: datetime

    model_config = {"from_attributes": True}


class PropertyCreate(BaseModel):
    title: str = Field(..., min_length=5, max_length=255)
    description: str = Field(..., min_length=10)
    listing_type: str = Field(..., pattern="^(buy|rent)$")
    property_type: str
    city: str
    area: str
    housing_society: Optional[str] = None
    complete_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_exact_location: bool = False
    asking_price: Optional[float] = Field(default=None, ge=0)
    monthly_rent: Optional[float] = Field(default=None, ge=0)
    security_deposit: Optional[float] = Field(default=None, ge=0)
    size_value: float = Field(..., gt=0)
    size_unit: str = Field(..., pattern="^(Marla|Kanal|Sq\\. Ft\\.|Sq\\. Yds\\.|Acre)$")
    bedrooms: int = Field(default=0, ge=0, le=50)
    bathrooms: int = Field(default=0, ge=0, le=50)
    is_furnished: bool = False
    construction_status: str = Field(default="new", pattern="^(new|old|under_construction|plot)$")
    owner_name: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    image_urls: List[str] = Field(default_factory=list)


class PropertyUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    listing_type: Optional[str] = None
    property_type: Optional[str] = None
    city: Optional[str] = None
    area: Optional[str] = None
    housing_society: Optional[str] = None
    complete_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_exact_location: Optional[bool] = None
    asking_price: Optional[float] = None
    monthly_rent: Optional[float] = None
    security_deposit: Optional[float] = None
    size_value: Optional[float] = None
    size_unit: Optional[str] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    is_furnished: Optional[bool] = None
    construction_status: Optional[str] = None
    availability_status: Optional[str] = None
    owner_name: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    image_urls: Optional[List[str]] = None


class PropertyOut(BaseModel):
    id: str
    owner_id: Optional[str] = None
    title: str
    slug: Optional[str] = None
    description: str
    listing_type: str
    property_type: str
    city: str
    area: str
    housing_society: Optional[str] = None
    complete_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_exact_location: bool
    asking_price: Optional[float] = None
    monthly_rent: Optional[float] = None
    security_deposit: Optional[float] = None
    currency: str
    size_value: float
    size_unit: str
    size_sqft: Optional[float] = None
    size_marla: Optional[float] = None
    bedrooms: int
    bathrooms: int
    is_furnished: bool
    construction_status: str
    owner_name: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    approval_status: str
    rejection_reason: Optional[str] = None
    availability_status: str
    is_featured: bool
    is_third_party: bool
    is_demo: bool
    original_source_name: Optional[str] = None
    original_listing_url: Optional[str] = None
    duplicate_group_id: Optional[str] = None
    duplicate_review_status: Optional[str] = None
    views_count: int
    collected_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    images: List[PropertyImageOut] = []
    price_history: List[PriceHistoryOut] = []
    external_sources: List[ExternalSourceLinkOut] = []
    nearby_amenities: Optional[Dict[str, Any]] = None

    model_config = {"from_attributes": True}


class PropertyListResponse(BaseModel):
    items: List[PropertyOut]
    total: int
    page: int
    page_size: int


# --- Inquiries & Favourites & Reports ---
class BuyingInquiryCreate(BaseModel):
    property_id: str
    buyer_name: str = Field(..., min_length=2)
    buyer_email: EmailStr
    buyer_phone: str = Field(..., min_length=7)
    offered_price: Optional[float] = None
    message: str = Field(..., min_length=5)


class RentalInquiryCreate(BaseModel):
    property_id: str
    tenant_name: str = Field(..., min_length=2)
    tenant_email: EmailStr
    tenant_phone: str = Field(..., min_length=7)
    desired_move_in_date: Optional[date] = None
    lease_duration_months: int = Field(default=12, ge=1, le=120)
    offered_monthly_rent: Optional[float] = None
    message: str = Field(..., min_length=5)


class ReportCreate(BaseModel):
    property_id: str
    reason: str = Field(..., pattern="^(fake_listing|wrong_price|already_sold_rented|duplicate|spam|other)$")
    details: Optional[str] = None


# --- AI Chatbot ---
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: Optional[str] = None
    session_token: str = Field(default="guest-session")


class ChatResponse(BaseModel):
    conversation_id: str
    reply: str
    extracted_filters: Dict[str, Any]
    missing_fields: List[str]
    suggested_nearby: bool = False
    properties: List[PropertyOut]
    llm_mode: str


# --- Admin ---
class AdminListingAction(BaseModel):
    approval_status: str = Field(..., pattern="^(approved|rejected|pending)$")
    rejection_reason: Optional[str] = None
    is_featured: Optional[bool] = None


class SourceUpdate(BaseModel):
    is_enabled: Optional[bool] = None
    authorization_status: Optional[str] = None
    sync_interval_hours: Optional[int] = None
    config: Optional[Dict[str, Any]] = None


class CategoryCreate(BaseModel):
    name: str
    slug: str
    parent_group: str = Field(..., pattern="^(residential|commercial|plot|agricultural)$")
    description: Optional[str] = None
    icon_name: Optional[str] = "Home"


class DuplicateAction(BaseModel):
    action: str = Field(..., pattern="^(merge|dismiss)$")
