"""Permitted listing image verification and local media caching for the collection agent."""

import hashlib
from pathlib import Path
from typing import List
import httpx

from app.config import get_settings

VALID_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


async def cache_permitted_images(image_urls: List[str]) -> List[str]:
    """Download and verify permitted external feed images locally so listings never break."""
    settings = get_settings()
    cache_dir = settings.upload_dir / "cached"
    cache_dir.mkdir(parents=True, exist_ok=True)
    resolved: List[str] = []

    async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
        for url in image_urls[:8]:
            clean_url = (url or "").strip()
            if not clean_url:
                continue
            # Keep already-local paths as-is
            if clean_url.startswith("/uploads/"):
                resolved.append(clean_url)
                continue
            try:
                resp = await client.get(clean_url)
                ctype = (resp.headers.get("content-type") or "").split(";")[0].strip().lower()
                if resp.status_code == 200 and ctype in VALID_IMAGE_TYPES and len(resp.content) > 512:
                    ext = ".png" if "png" in ctype else ".webp" if "webp" in ctype else ".jpg"
                    digest = hashlib.sha256(clean_url.encode("utf-8")).hexdigest()[:16]
                    target: Path = cache_dir / f"{digest}{ext}"
                    if not target.exists():
                        target.write_bytes(resp.content)
                    resolved.append(f"/uploads/cached/{target.name}")
                else:
                    resolved.append(clean_url)
            except Exception:
                resolved.append(clean_url)

    return resolved
