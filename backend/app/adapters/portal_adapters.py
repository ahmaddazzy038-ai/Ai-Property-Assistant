"""Modular source adapters for major Pakistani property portals.

Compliance policy:
- Never bypasses CAPTCHAs, login walls, or anti-scraping protections.
- Checks robots.txt before fetching permitted feed URLs.
- Supports JSON and RSS/XML feeds with Pakistani PKR price & Marla/Kanal parsing.
- Each adapter activates automatically when an official API key or authorized feed URL
  is configured in environment variables.
"""

from typing import Any, Dict, List
import httpx

from app.adapters.base import AuthorizationRequiredError, BaseSourceAdapter, NormalizedListing
from app.adapters.partner_feed import PartnerFeedAdapter
from app.agent.compliance import check_robots_allowed
from app.agent.pk_parser import parse_pk_price, parse_pk_size, parse_rss_or_json_feed
from app.config import get_settings


def normalize_raw_item(item: Dict[str, Any], source_name: str) -> NormalizedListing:
    """Normalize diverse JSON/XML partner payloads into a standard NormalizedListing."""
    listing_type = str(item.get("listing_type", "buy")).lower()
    if listing_type not in ("buy", "rent"):
        listing_type = "rent" if "rent" in listing_type else "buy"

    raw_size = item.get("size") or item.get("size_value")
    if item.get("size_unit"):
        size_val = float(item.get("size_value") or 5)
        size_unit = str(item["size_unit"])
    else:
        size_val, size_unit = parse_pk_size(raw_size)

    asking = parse_pk_price(item.get("asking_price") or (item.get("price") if listing_type == "buy" else None))
    rent = parse_pk_price(item.get("monthly_rent") or (item.get("price") if listing_type == "rent" else None))

    return NormalizedListing(
        external_id=str(item.get("external_id") or item.get("id") or item.get("url")),
        external_url=str(item.get("external_url") or item.get("url") or ""),
        source_name=source_name,
        title=str(item.get("title") or "Untitled Property"),
        description=str(item.get("description") or item.get("title") or ""),
        listing_type=listing_type,
        property_type=str(item.get("property_type") or "Houses"),
        city=str(item.get("city") or "Lahore"),
        area=str(item.get("area") or "Central"),
        housing_society=item.get("housing_society"),
        complete_address=item.get("complete_address"),
        latitude=item.get("latitude"),
        longitude=item.get("longitude"),
        is_exact_location=bool(item.get("is_exact_location", False)),
        asking_price=asking,
        monthly_rent=rent,
        security_deposit=parse_pk_price(item.get("security_deposit")),
        size_value=size_val,
        size_unit=size_unit,
        bedrooms=int(item.get("bedrooms") or 0),
        bathrooms=int(item.get("bathrooms") or 0),
        is_furnished=bool(item.get("is_furnished", False)),
        construction_status=str(item.get("construction_status") or "new"),
        images=list(item.get("images") or []),
        availability_status=str(item.get("availability_status") or "available"),
        raw_payload=item,
    )


class ConfigurablePortalAdapter(BaseSourceAdapter):
    def __init__(self, slug: str, display_name: str, env_key_attr: str, env_feed_attr: str = ""):
        self.slug = slug
        self.display_name = display_name
        self.env_key_attr = env_key_attr
        self.env_feed_attr = env_feed_attr

    def _get_credentials(self):
        settings = get_settings()
        api_key = getattr(settings, self.env_key_attr, "").strip() if self.env_key_attr else ""
        feed_url = getattr(settings, self.env_feed_attr, "").strip() if self.env_feed_attr else ""
        return api_key, feed_url

    def is_authorized(self) -> bool:
        api_key, feed_url = self._get_credentials()
        return bool(api_key or feed_url)

    async def fetch_listings(self, job_type: str = "incremental") -> List[NormalizedListing]:
        api_key, feed_url = self._get_credentials()
        if not (api_key or feed_url):
            raise AuthorizationRequiredError(
                f"{self.display_name} requires official API authorization or a permitted partner feed URL "
                f"({self.env_key_attr or self.env_feed_attr}). Anti-bot bypass is strictly disabled."
            )

        if not feed_url:
            raise AuthorizationRequiredError(
                f"{self.display_name} API key is set, configure {self.env_feed_attr} endpoint to start sync."
            )

        allowed = await check_robots_allowed(feed_url)
        if not allowed:
            raise AuthorizationRequiredError(
                f"robots.txt disallows automated fetching from {feed_url}."
            )

        headers = {
            "Accept": "application/json, application/xml, text/xml",
            "User-Agent": "PakistanPropertyAIAgent/1.0",
        }
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"

        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(feed_url, headers=headers, params={"job_type": job_type})
            resp.raise_for_status()
            raw_items = parse_rss_or_json_feed(resp.text, resp.headers.get("content-type", ""))

        return [normalize_raw_item(item, self.display_name) for item in raw_items]


def get_adapter_registry() -> Dict[str, BaseSourceAdapter]:
    return {
        "partner-json-feed": PartnerFeedAdapter(),
        "zameen": ConfigurablePortalAdapter("zameen", "Zameen.com", "ZAMEEN_API_KEY", "ZAMEEN_FEED_URL"),
        "graana": ConfigurablePortalAdapter("graana", "Graana.com", "GRAANA_API_KEY", "GRAANA_FEED_URL"),
        "olx-pk": ConfigurablePortalAdapter("olx-pk", "OLX Pakistan", "OLX_PK_PARTNER_TOKEN", ""),
        "ilaan": ConfigurablePortalAdapter("ilaan", "Ilaan.com", "", "ILAAN_FEED_URL"),
        "jagahonline": ConfigurablePortalAdapter("jagahonline", "JagahOnline.com", "", "JAGAHONLINE_FEED_URL"),
    }
