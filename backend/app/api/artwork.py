import base64
import io
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile
from PIL import Image
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import ArtworkFile, Design, Product, User
from app.security.auth import get_optional_user

router = APIRouter(prefix="/api", tags=["Artwork & Designer"])
settings = get_settings()

ALLOWED_MIME_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/svg+xml": ".svg",
    "application/pdf": ".pdf",
}


def _ensure_upload_dirs() -> tuple[Path, Path]:
    base = Path(settings.UPLOAD_DIR)
    orig = base / "artwork"
    prev = base / "previews"
    orig.mkdir(parents=True, exist_ok=True)
    prev.mkdir(parents=True, exist_ok=True)
    return orig, prev


@router.post("/artwork/upload", status_code=201)
async def upload_artwork(
    file: UploadFile = File(...),
    x_cart_session: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Only PNG, JPG, SVG, and PDF artwork files are accepted.",
        )

    raw = await file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_MB}MB.",
        )

    # Validate file header signatures & resolution for print readiness
    width_px, height_px = None, None
    readiness = "pending_review"
    notes = "Queued for EVA pre-press review. Screen previews are not final production proofs."

    if content_type == "application/pdf":
        if not raw.startswith(b"%PDF"):
            raise HTTPException(status_code=400, detail="Invalid PDF file signature.")
        readiness = "passed"
        notes = "Vector/PDF file received. Pre-press team will verify bleed, CMYK conversion, and outline fonts."
    elif content_type == "image/svg+xml":
        head = raw[:512].decode("utf-8", errors="ignore").lower()
        if "<svg" not in head:
            raise HTTPException(status_code=400, detail="Invalid SVG file content.")
        if "<script" in raw.decode("utf-8", errors="ignore").lower():
            raise HTTPException(status_code=400, detail="SVG files containing scripts are blocked for security.")
        readiness = "passed"
        notes = "Vector SVG file received. Ideal for crisp scaling and laser/UV production."
    else:
        try:
            with Image.open(io.BytesIO(raw)) as img:
                width_px, height_px = img.size
            if width_px < 600 or height_px < 600:
                readiness = "needs_attention"
                notes = f"Low resolution ({width_px}x{height_px}px). Recommend at least 1000px or vector SVG/PDF for sharp print quality."
            else:
                readiness = "passed"
                notes = f"High resolution ({width_px}x{height_px}px) raster image. Pending EVA pre-press check."
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Corrupted or unreadable image file.") from exc

    orig_dir, _ = _ensure_upload_dirs()
    ext = ALLOWED_MIME_TYPES[content_type]
    stored_name = f"art_{uuid.uuid4().hex}{ext}"
    file_path = orig_dir / stored_name
    file_path.write_bytes(raw)

    record = ArtworkFile(
        customer_id=user.customer.id if (user and user.customer) else None,
        session_id=x_cart_session,
        original_filename=file.filename or stored_name,
        stored_filename=stored_name,
        file_url=f"/uploads/artwork/{stored_name}",
        mime_type=content_type,
        file_size_bytes=len(raw),
        width_px=width_px,
        height_px=height_px,
        print_readiness_status=readiness,
        print_readiness_notes=notes,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "id": record.id,
        "original_filename": record.original_filename,
        "file_url": record.file_url,
        "mime_type": record.mime_type,
        "file_size_bytes": record.file_size_bytes,
        "width_px": record.width_px,
        "height_px": record.height_px,
        "print_readiness_status": record.print_readiness_status,
        "print_readiness_notes": record.print_readiness_notes,
    }


class SaveDesignRequest(BaseModel):
    product_id: int
    name: str = "Custom EVA Design"
    selected_color: Optional[str] = None
    selected_color_hex: Optional[str] = None
    printing_method: Optional[str] = None
    print_location: str = "front"
    artwork_file_id: Optional[int] = None
    preview_data_url: Optional[str] = None
    canvas_state: dict
    requires_production_review: bool = True


@router.post("/designs", status_code=201)
def save_design(
    payload: SaveDesignRequest,
    x_cart_session: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    preview_url = None
    if payload.preview_data_url and payload.preview_data_url.startswith("data:image/png;base64,"):
        _, prev_dir = _ensure_upload_dirs()
        b64 = payload.preview_data_url.split(",", 1)[1]
        try:
            img_bytes = base64.b64decode(b64)
            prev_name = f"prev_{uuid.uuid4().hex}.png"
            (prev_dir / prev_name).write_bytes(img_bytes)
            preview_url = f"/uploads/previews/{prev_name}"
        except Exception:
            preview_url = None

    design = Design(
        customer_id=user.customer.id if (user and user.customer) else None,
        session_id=x_cart_session,
        product_id=product.id,
        name=payload.name,
        selected_color=payload.selected_color,
        selected_color_hex=payload.selected_color_hex,
        printing_method=payload.printing_method,
        print_location=payload.print_location,
        artwork_file_id=payload.artwork_file_id,
        preview_image_url=preview_url,
        canvas_state=payload.canvas_state,
        requires_production_review=payload.requires_production_review,
    )
    db.add(design)
    db.commit()
    db.refresh(design)

    return {
        "id": design.id,
        "name": design.name,
        "product_id": design.product_id,
        "preview_image_url": design.preview_image_url,
        "artwork_file_id": design.artwork_file_id,
        "requires_production_review": design.requires_production_review,
    }


@router.get("/designs/{design_id}")
def get_design(design_id: int, db: Session = Depends(get_db)):
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")
    return {
        "id": design.id,
        "name": design.name,
        "product_id": design.product_id,
        "selected_color": design.selected_color,
        "selected_color_hex": design.selected_color_hex,
        "printing_method": design.printing_method,
        "print_location": design.print_location,
        "artwork_file_id": design.artwork_file_id,
        "preview_image_url": design.preview_image_url,
        "canvas_state": design.canvas_state,
        "requires_production_review": design.requires_production_review,
    }
