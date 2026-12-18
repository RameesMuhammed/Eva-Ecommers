from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Category, PrintingMethod, Product, ShippingMethod, User
from app.security.auth import get_optional_user
from app.services.pricing import calculate_item_pricing

router = APIRouter(prefix="/api", tags=["Catalog"])


def serialize_product(p: Product, include_details: bool = False) -> dict:
    primary_img = next((img.url for img in p.images if img.is_primary), None) or (
        p.images[0].url if p.images else "/images/products/mug.svg"
    )
    data = {
        "id": p.id,
        "sku": p.sku,
        "name": p.name,
        "name_ar": p.name_ar,
        "slug": p.slug,
        "category_id": p.category_id,
        "category_slug": p.category.slug if p.category else None,
        "category_name": p.category.name if p.category else None,
        "category_name_ar": p.category.name_ar if p.category else None,
        "short_description": p.short_description,
        "short_description_ar": p.short_description_ar,
        "material": p.material,
        "material_ar": p.material_ar,
        "available_colors": p.available_colors or [],
        "available_sizes": p.available_sizes or [],
        "printing_area": p.printing_area,
        "allowed_printing_methods": p.allowed_printing_methods or [],
        "packaging_options": p.packaging_options or [],
        "finishing_options": p.finishing_options or [],
        "min_order_qty": p.min_order_qty,
        "max_order_qty": p.max_order_qty,
        "production_lead_time_days": p.production_lead_time_days,
        "base_price": float(p.base_price),
        "price_on_request": p.price_on_request,
        "artwork_prep_fee": float(p.artwork_prep_fee),
        "stock_status": p.stock_status,
        "is_customizable": p.is_customizable,
        "requires_artwork_approval": p.requires_artwork_approval,
        "is_featured": p.is_featured,
        "is_active": p.is_active,
        "primary_image": primary_img,
        "designer_config": p.designer_config,
        "pricing_tiers": [
            {
                "id": r.id,
                "min_qty": r.min_qty,
                "max_qty": r.max_qty,
                "unit_price": float(r.unit_price),
                "customer_tier": r.customer_tier,
            }
            for r in p.pricing_rules
            if r.is_active
        ],
    }
    if include_details:
        data.update(
            {
                "description": p.description,
                "description_ar": p.description_ar,
                "seo_title": p.seo_title,
                "seo_description": p.seo_description,
                "images": [
                    {
                        "id": i.id,
                        "url": i.url,
                        "alt_text": i.alt_text,
                        "view_type": i.view_type,
                        "is_primary": i.is_primary,
                    }
                    for i in p.images
                ],
                "attributes": [
                    {
                        "id": a.id,
                        "name": a.name,
                        "name_ar": a.name_ar,
                        "value": a.value,
                        "value_ar": a.value_ar,
                    }
                    for a in p.attributes
                ],
                "inventory_qty": p.inventory.quantity_on_hand if p.inventory else 0,
            }
        )
    return data


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = (
        db.query(Category)
        .filter(Category.is_active == True, Category.deleted_at.is_(None))
        .order_by(Category.sort_order.asc(), Category.name.asc())
        .all()
    )
    return [
        {
            "id": c.id,
            "name": c.name,
            "name_ar": c.name_ar,
            "slug": c.slug,
            "description": c.description,
            "description_ar": c.description_ar,
            "image_url": c.image_url,
            "seo_title": c.seo_title,
            "seo_description": c.seo_description,
            "product_count": db.query(Product)
            .filter(Product.category_id == c.id, Product.is_active == True, Product.deleted_at.is_(None))
            .count(),
        }
        for c in cats
    ]


@router.get("/printing-methods")
def list_printing_methods(db: Session = Depends(get_db)):
    methods = db.query(PrintingMethod).filter(PrintingMethod.is_active == True).all()
    return [
        {
            "id": m.id,
            "code": m.code,
            "name": m.name,
            "name_ar": m.name_ar,
            "description": m.description,
            "setup_fee": float(m.setup_fee),
            "per_unit_fee": float(m.per_unit_fee),
            "per_extra_color_fee": float(m.per_extra_color_fee),
            "extra_side_fee": float(m.extra_side_fee),
        }
        for m in methods
    ]


@router.get("/shipping-methods")
def list_shipping_methods(db: Session = Depends(get_db)):
    methods = db.query(ShippingMethod).filter(ShippingMethod.is_active == True).all()
    return [
        {
            "id": m.id,
            "code": m.code,
            "name": m.name,
            "name_ar": m.name_ar,
            "description": m.description,
            "method_type": m.method_type,
            "base_cost": float(m.base_cost),
            "free_above_amount": float(m.free_above_amount) if m.free_above_amount is not None else None,
            "emirate_rates": m.emirate_rates,
            "estimated_days": m.estimated_days,
        }
        for m in methods
    ]


@router.get("/products")
def list_products(
    search: Optional[str] = None,
    category: Optional[str] = None,
    featured: Optional[bool] = None,
    customizable: Optional[bool] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort: str = Query("featured", pattern="^(featured|price_asc|price_desc|newest|name)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.images), joinedload(Product.pricing_rules))
        .filter(Product.is_active == True, Product.deleted_at.is_(None))
    )

    if search:
        term = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Product.name.ilike(term),
                Product.name_ar.ilike(term),
                Product.sku.ilike(term),
                Product.short_description.ilike(term),
                Product.material.ilike(term),
            )
        )
    if category:
        q = q.join(Category).filter(Category.slug == category)
    if featured is not None:
        q = q.filter(Product.is_featured == featured)
    if customizable is not None:
        q = q.filter(Product.is_customizable == customizable)
    if min_price is not None:
        q = q.filter(Product.base_price >= min_price)
    if max_price is not None:
        q = q.filter(Product.base_price <= max_price)

    if sort == "price_asc":
        q = q.order_by(Product.base_price.asc())
    elif sort == "price_desc":
        q = q.order_by(Product.base_price.desc())
    elif sort == "newest":
        q = q.order_by(Product.created_at.desc())
    elif sort == "name":
        q = q.order_by(Product.name.asc())
    else:
        q = q.order_by(Product.is_featured.desc(), Product.id.asc())

    total = q.count()
    items = q.offset((page - 1) * page_size).limit(page_size).all()

    return {
        "items": [serialize_product(p) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/products/{id_or_slug}")
def get_product(id_or_slug: str, db: Session = Depends(get_db)):
    q = db.query(Product).options(
        joinedload(Product.category),
        joinedload(Product.images),
        joinedload(Product.attributes),
        joinedload(Product.pricing_rules),
        joinedload(Product.inventory),
    )
    if id_or_slug.isdigit():
        product = q.filter(Product.id == int(id_or_slug), Product.deleted_at.is_(None)).first()
    else:
        product = q.filter(Product.slug == id_or_slug, Product.deleted_at.is_(None)).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    related = (
        db.query(Product)
        .options(joinedload(Product.images), joinedload(Product.pricing_rules), joinedload(Product.category))
        .filter(
            Product.category_id == product.category_id,
            Product.id != product.id,
            Product.is_active == True,
            Product.deleted_at.is_(None),
        )
        .limit(4)
        .all()
    )
    data = serialize_product(product, include_details=True)
    data["related_products"] = [serialize_product(r) for r in related]
    return data


@router.get("/products/{product_id}/pricing")
def get_product_pricing(
    product_id: int,
    quantity: int = Query(..., ge=1),
    printing_method: Optional[str] = None,
    print_colors: int = Query(1, ge=1, le=8),
    print_sides: int = Query(1, ge=1, le=4),
    packaging_option: Optional[str] = None,
    finishing_option: Optional[str] = None,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    customer = user.customer if user else None
    try:
        return calculate_item_pricing(
            db=db,
            product=product,
            quantity=quantity,
            printing_method_code=printing_method,
            print_colors=print_colors,
            print_sides=print_sides,
            packaging_option_code=packaging_option,
            finishing_option_code=finishing_option,
            customer=customer,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
