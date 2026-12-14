"""Image upload storage service supporting local disk, Supabase Storage, and Cloudinary."""

import uuid
from pathlib import Path
from typing import Dict
from fastapi import UploadFile
import httpx

from app.config import get_settings

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


async def save_property_image(file: UploadFile, base_url: str = "") -> Dict[str, str]:
    """Save uploaded image to Supabase Storage (if configured) or local uploads directory."""
    settings = get_settings()
    ext = Path(file.filename or "image.jpg").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        ext = ".jpg"

    filename = f"{uuid.uuid4().hex}{ext}"
    content = await file.read()

    # Option 1: Supabase Storage if URL + Service Key are configured
    if settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
        storage_path = f"listings/{filename}"
        upload_url = (
            f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/"
            f"{settings.SUPABASE_STORAGE_BUCKET}/{storage_path}"
        )
        headers = {
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
            "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
            "Content-Type": file.content_type or "image/jpeg",
        }
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(upload_url, content=content, headers=headers)
            if resp.status_code in (200, 201):
                public_url = (
                    f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/public/"
                    f"{settings.SUPABASE_STORAGE_BUCKET}/{storage_path}"
                )
                return {"image_url": public_url, "storage_path": storage_path, "provider": "supabase_storage"}

    # Option 2: Local persistent upload directory served at /uploads/
    dest = settings.upload_dir / filename
    dest.write_bytes(content)
    prefix = base_url.rstrip("/") if base_url else ""
    return {
        "image_url": f"{prefix}/uploads/{filename}",
        "storage_path": str(dest),
        "provider": "local",
    }
