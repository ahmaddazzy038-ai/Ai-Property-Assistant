"""Abstract base adapter for authorized property data integrations."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class NormalizedListing:
    external_id: str
    external_url: str
    source_name: str
    title: str
    description: str
    listing_type: str  # buy | rent
    property_type: str
    city: str
    area: str
    housing_society: Optional[str]
    complete_address: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    is_exact_location: bool
    asking_price: Optional[float]
    monthly_rent: Optional[float]
    security_deposit: Optional[float]
    size_value: float
    size_unit: str
    bedrooms: int = 0
    bathrooms: int = 0
    is_furnished: bool = False
    construction_status: str = "new"
    images: List[str] = field(default_factory=list)
    availability_status: str = "available"
    raw_payload: Dict[str, Any] = field(default_factory=dict)


class AuthorizationRequiredError(RuntimeError):
    """Raised when a portal adapter lacks authorized API keys or permitted feeds."""


class BaseSourceAdapter(ABC):
    slug: str
    display_name: str

    @abstractmethod
    def is_authorized(self) -> bool:
        """Return True only when an official API key, token, or permitted feed is configured."""

    @abstractmethod
    async def fetch_listings(self, job_type: str = "incremental") -> List[NormalizedListing]:
        """Fetch authorized listings. Never bypasses CAPTCHAs, logins, or anti-bot protections."""
