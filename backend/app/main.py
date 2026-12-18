from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from app.api import admin, artwork, auth, catalog, commerce
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import Category, Product
from app.seed import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="EVA Signage UAE Full-Stack E-Commerce, Customization & Production API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

upload_path = Path(settings.UPLOAD_DIR)
upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(upload_path)), name="uploads")

app.include_router(catalog.router)
app.include_router(auth.router)
app.include_router(artwork.router)
app.include_router(commerce.router)
app.include_router(admin.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "eva-signage-ecommerce",
        "currency": settings.CURRENCY,
        "payment_provider": settings.PAYMENT_PROVIDER,
        "payment_mode": settings.PAYMENT_MODE,
    }


@app.get("/shop/sitemap.xml", include_in_schema=False)
def sitemap_xml():
    db = SessionLocal()
    try:
        cats = db.query(Category).filter(Category.is_active == True).all()
        prods = db.query(Product).filter(Product.is_active == True).all()
    finally:
        db.close()

    base = settings.SHOP_PUBLIC_URL.rstrip("/")
    urls = [
        f"{base}",
        f"{base}/products",
        f"{base}/request-quote",
        f"{base}/track-order",
        f"{base}/about",
        f"{base}/contact",
        f"{base}/faq",
    ]
    urls.extend(f"{base}/category/{c.slug}" for c in cats)
    urls.extend(f"{base}/product/{p.slug}" for p in prods)

    xml_items = "\n".join(f"  <url><loc>{u}</loc></url>" for u in urls)
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{xml_items}\n</urlset>'
    return Response(content=xml, media_type="application/xml")


# Serve built React frontend (dist/) when available — enables single-URL hosting & public tunnel
DIST_DIR = Path(__file__).resolve().parent.parent.parent / "dist"
if DIST_DIR.exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    images_dir = DIST_DIR / "images"
    if images_dir.exists():
        app.mount("/images", StaticFiles(directory=str(images_dir)), name="images")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("uploads/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(DIST_DIR / "index.html"))
