"""Property image multipart upload endpoint."""

from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile

from app.auth import get_current_user
from app.models import User
from app.services.storage import save_property_image

router = APIRouter(prefix="/api/uploads", tags=["Uploads"])


@router.post("/images")
async def upload_property_images(
    request: Request,
    files: List[UploadFile] = File(...),
    _current_user: User = Depends(get_current_user),
):
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")
    if len(files) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 images allowed per upload.")

    base_url = str(request.base_url).rstrip("/")
    uploaded = []
    for file in files:
        result = await save_property_image(file, base_url=base_url)
        uploaded.append(result)
    return {"images": uploaded}
