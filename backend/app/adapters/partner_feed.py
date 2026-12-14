"""Authorized Partner JSON Feed adapter demonstrating live HTTP collection."""

from typing import List
import httpx

from app.adapters.base import BaseSourceAdapter, NormalizedListing
from app.config import get_settings


class PartnerFeedAdapter(BaseSourceAdapter):
    slug = "partner-json-feed"
    display_name = "Authorized Partner JSON Feed"

    def is_authorized(self) -> bool:
        return True

    async def fetch_listings(self, job_type: str = "incremental") -> List[NormalizedListing]:
        settings = get_settings()
        feed_url = settings.PARTNER_JSON_FEED_URL.strip() or (
            f"http://127.0.0.1:{settings.API_PORT}/api/sources/sample-partner-feed"
        )
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(feed_url, params={"job_type": job_type})
            resp.raise_for_status()
            payload = resp.json()

        items = payload.get("listings", [])
        results: List[NormalizedListing] = []
        for item in items:
            results.append(
                NormalizedListing(
                    external_id=str(item["external_id"]),
                    external_url=item["external_url"],
                    source_name=item.get("source_name", self.display_name),
                    title=item["title"],
                    description=item["description"],
                    listing_type=item["listing_type"],
                    property_type=item["property_type"],
                    city=item["city"],
                    area=item["area"],
                    housing_society=item.get("housing_society"),
                    complete_address=item.get("complete_address"),
                    latitude=item.get("latitude"),
                    longitude=item.get("longitude"),
                    is_exact_location=bool(item.get("is_exact_location", False)),
                    asking_price=item.get("asking_price"),
                    monthly_rent=item.get("monthly_rent"),
                    security_deposit=item.get("security_deposit"),
                    size_value=float(item["size_value"]),
                    size_unit=item["size_unit"],
                    bedrooms=int(item.get("bedrooms", 0)),
                    bathrooms=int(item.get("bathrooms", 0)),
                    is_furnished=bool(item.get("is_furnished", False)),
                    construction_status=item.get("construction_status", "new"),
                    images=list(item.get("images", [])),
                    availability_status=item.get("availability_status", "available"),
                    raw_payload=item,
                )
            )
        return results
