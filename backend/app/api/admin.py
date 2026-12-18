import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.models import (
    ArtworkFile,
    AuditLog,
    Category,
    Coupon,
    Customer,
    EmailNotification,
    Inventory,
    Order,
    OrderItem,
    Payment,
    Product,
    ProductImage,
    ProductPricingRule,
    ProductionJob,
    ProductionUpdate,
    Quotation,
    Shipment,
    User,
)
from app.security.auth import log_audit, require_admin
from app.services.email import send_email_notification
from app.services.production import validate_stage_transition

router = APIRouter(prefix="/api/admin", tags=["Admin & Production"], dependencies=[Depends(require_admin)])
settings = get_settings()


@router.get("/dashboard")
def admin_dashboard(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    start_today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    total_revenue = db.query(func.coalesce(func.sum(Order.grand_total), 0)).filter(Order.payment_status == "paid").scalar() or 0
    today_sales = (
        db.query(func.coalesce(func.sum(Order.grand_total), 0))
        .filter(Order.payment_status == "paid", Order.created_at >= start_today)
        .scalar()
        or 0
    )
    monthly_sales = (
        db.query(func.coalesce(func.sum(Order.grand_total), 0))
        .filter(Order.payment_status == "paid", Order.created_at >= start_month)
        .scalar()
        or 0
    )

    total_orders = db.query(Order).count()
    pending_orders = db.query(Order).filter(Order.status.in_(["order_received", "payment_pending", "artwork_review"])).count()
    in_production = db.query(Order).filter(Order.status.in_(["production_queue", "printing", "quality_control", "packaging"])).count()
    completed_orders = db.query(Order).filter(Order.status.in_(["delivered", "completed"])).count()
    pending_quotations = db.query(Quotation).filter(Quotation.status == "pending").count()
    new_customers = db.query(Customer).filter(Customer.created_at >= start_month).count()

    best_sellers = (
        db.query(OrderItem.product_name, func.sum(OrderItem.quantity).label("units"), func.sum(OrderItem.line_total).label("rev"))
        .group_by(OrderItem.product_name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(5)
        .all()
    )
    low_stock = (
        db.query(Inventory, Product)
        .join(Product, Product.id == Inventory.product_id)
        .filter(Inventory.track_inventory == True, Inventory.quantity_on_hand <= Inventory.reorder_threshold)
        .all()
    )
    payment_breakdown = (
        db.query(Order.payment_status, func.count(Order.id))
        .group_by(Order.payment_status)
        .all()
    )

    return {
        "kpis": {
            "total_revenue": float(total_revenue),
            "today_sales": float(today_sales),
            "monthly_sales": float(monthly_sales),
            "total_orders": total_orders,
            "pending_orders": pending_orders,
            "orders_in_production": in_production,
            "completed_orders": completed_orders,
            "pending_quotations": pending_quotations,
            "new_customers": new_customers,
        },
        "best_selling_products": [
            {"product_name": r[0], "units_sold": int(r[1] or 0), "revenue": float(r[2] or 0)} for r in best_sellers
        ],
        "low_stock_products": [
            {"product_id": p.id, "name": p.name, "sku": p.sku, "qty": inv.quantity_on_hand} for inv, p in low_stock
        ],
        "payment_status_breakdown": {row[0]: row[1] for row in payment_breakdown},
    }


class PricingTierInput(BaseModel):
    min_qty: int
    max_qty: Optional[int] = None
    unit_price: float
    customer_tier: str = "all"


class ProductUpsertRequest(BaseModel):
    sku: str
    name: str
    name_ar: Optional[str] = None
    slug: str
    category_id: int
    short_description: Optional[str] = None
    description: Optional[str] = None
    material: Optional[str] = None
    min_order_qty: int = 25
    production_lead_time_days: int = 5
    base_price: float = 0.0
    price_on_request: bool = False
    artwork_prep_fee: float = 0.0
    stock_status: str = "made_to_order"
    is_customizable: bool = True
    is_featured: bool = False
    is_active: bool = True
    image_url: Optional[str] = None
    allowed_printing_methods: list[str] = ["uv_print", "screen_print"]
    available_colors: list[dict] = [{"name": "White", "hex": "#FFFFFF"}]
    available_sizes: list[str] = ["Standard"]
    pricing_tiers: list[PricingTierInput] = []


@router.get("/products")
def admin_list_products(db: Session = Depends(get_db)):
    products = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.pricing_rules), joinedload(Product.images))
        .filter(Product.deleted_at.is_(None))
        .order_by(Product.id.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "sku": p.sku,
            "name": p.name,
            "name_ar": p.name_ar,
            "slug": p.slug,
            "category_id": p.category_id,
            "category_name": p.category.name if p.category else None,
            "base_price": float(p.base_price),
            "min_order_qty": p.min_order_qty,
            "stock_status": p.stock_status,
            "is_active": p.is_active,
            "is_featured": p.is_featured,
            "price_on_request": p.price_on_request,
            "primary_image": p.images[0].url if p.images else "/images/products/mug.svg",
            "pricing_tiers": [
                {"id": r.id, "min_qty": r.min_qty, "max_qty": r.max_qty, "unit_price": float(r.unit_price)}
                for r in p.pricing_rules
            ],
        }
        for p in products
    ]


@router.post("/products", status_code=201)
def admin_create_product(
    payload: ProductUpsertRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.query(Product).filter((Product.sku == payload.sku) | (Product.slug == payload.slug)).first():
        raise HTTPException(status_code=400, detail="Product SKU or slug already exists.")

    p = Product(
        sku=payload.sku,
        name=payload.name,
        name_ar=payload.name_ar,
        slug=payload.slug,
        category_id=payload.category_id,
        short_description=payload.short_description,
        description=payload.description,
        material=payload.material,
        min_order_qty=payload.min_order_qty,
        production_lead_time_days=payload.production_lead_time_days,
        base_price=Decimal(str(payload.base_price)),
        price_on_request=payload.price_on_request,
        artwork_prep_fee=Decimal(str(payload.artwork_prep_fee)),
        stock_status=payload.stock_status,
        is_customizable=payload.is_customizable,
        is_featured=payload.is_featured,
        is_active=payload.is_active,
        allowed_printing_methods=payload.allowed_printing_methods,
        available_colors=payload.available_colors,
        available_sizes=payload.available_sizes,
    )
    db.add(p)
    db.flush()

    db.add(
        ProductImage(
            product_id=p.id,
            url=payload.image_url or "/images/products/mug.svg",
            alt_text=p.name,
            view_type="front",
            is_primary=True,
        )
    )
    for t in payload.pricing_tiers:
        db.add(
            ProductPricingRule(
                product_id=p.id,
                min_qty=t.min_qty,
                max_qty=t.max_qty,
                unit_price=Decimal(str(t.unit_price)),
                customer_tier=t.customer_tier,
                is_active=True,
            )
        )
    db.add(Inventory(product_id=p.id, quantity_on_hand=100, track_inventory=False))
    log_audit(db, action="product.create", entity_type="product", entity_id=str(p.id), actor=admin)
    db.commit()
    return {"id": p.id, "sku": p.sku, "slug": p.slug}


@router.put("/products/{product_id}")
def admin_update_product(
    product_id: int,
    payload: ProductUpsertRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    p.sku = payload.sku
    p.name = payload.name
    p.name_ar = payload.name_ar
    p.slug = payload.slug
    p.category_id = payload.category_id
    p.short_description = payload.short_description
    p.description = payload.description
    p.material = payload.material
    p.min_order_qty = payload.min_order_qty
    p.production_lead_time_days = payload.production_lead_time_days
    p.base_price = Decimal(str(payload.base_price))
    p.price_on_request = payload.price_on_request
    p.artwork_prep_fee = Decimal(str(payload.artwork_prep_fee))
    p.stock_status = payload.stock_status
    p.is_customizable = payload.is_customizable
    p.is_featured = payload.is_featured
    p.is_active = payload.is_active

    if payload.pricing_tiers:
        db.query(ProductPricingRule).filter(ProductPricingRule.product_id == p.id).delete()
        for t in payload.pricing_tiers:
            db.add(
                ProductPricingRule(
                    product_id=p.id,
                    min_qty=t.min_qty,
                    max_qty=t.max_qty,
                    unit_price=Decimal(str(t.unit_price)),
                    customer_tier=t.customer_tier,
                    is_active=True,
                )
            )
    log_audit(db, action="product.update", entity_type="product", entity_id=str(p.id), actor=admin)
    db.commit()
    return {"id": p.id, "updated": True}


@router.delete("/products/{product_id}")
def admin_archive_product(product_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    p.is_active = False
    p.deleted_at = datetime.now(timezone.utc)
    log_audit(db, action="product.archive", entity_type="product", entity_id=str(p.id), actor=admin)
    db.commit()
    return {"archived": True}


@router.get("/orders")
def admin_list_orders(status_filter: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Order).options(
        joinedload(Order.items).joinedload(OrderItem.customization),
        joinedload(Order.production_jobs),
    )
    if status_filter:
        q = q.filter(Order.status == status_filter)
    orders = q.order_by(Order.created_at.desc()).all()
    return [
        {
            "id": o.id,
            "order_number": o.order_number,
            "customer_name": o.customer_name,
            "company_name": o.company_name,
            "customer_email": o.customer_email,
            "customer_phone": o.customer_phone,
            "status": o.status,
            "payment_status": o.payment_status,
            "payment_method": o.payment_method,
            "artwork_approved": o.artwork_approved,
            "grand_total": float(o.grand_total),
            "currency": o.currency,
            "fulfillment_type": o.fulfillment_type,
            "created_at": o.created_at.isoformat(),
            "items": [
                {
                    "id": i.id,
                    "product_name": i.product_name,
                    "quantity": i.quantity,
                    "line_total": float(i.line_total),
                    "artwork_url": i.customization.artwork_url if i.customization else None,
                    "preview_url": i.customization.preview_url if i.customization else None,
                    "printing_method": i.customization.printing_method if i.customization else None,
                }
                for i in o.items
            ],
        }
        for o in orders
    ]


class OrderStatusPatch(BaseModel):
    status: str
    payment_status: Optional[str] = None
    artwork_approved: Optional[bool] = None
    internal_notes: Optional[str] = None
    tracking_number: Optional[str] = None


@router.patch("/orders/{order_id}/status")
def admin_update_order_status(
    order_id: int,
    payload: OrderStatusPatch,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    order = (
        db.query(Order)
        .options(joinedload(Order.items).joinedload(OrderItem.customization))
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if payload.payment_status:
        order.payment_status = payload.payment_status
    if payload.artwork_approved is not None:
        order.artwork_approved = payload.artwork_approved
    if payload.internal_notes is not None:
        order.internal_notes = payload.internal_notes

    validate_stage_transition(order, payload.status)
    order.status = payload.status

    if payload.status == "shipped":
        db.add(
            Shipment(
                order_id=order.id,
                carrier="EVA UAE Fleet",
                tracking_number=payload.tracking_number or f"EVA-TRK-{order.id}",
                status="dispatched",
                dispatched_at=datetime.now(timezone.utc),
            )
        )
        send_email_notification(
            db,
            event_type="order_dispatched",
            recipient_email=order.customer_email,
            subject=f"Your EVA Signage Order {order.order_number} Has Been Dispatched",
            body_text=f"Dear {order.customer_name},\n\nYour order {order.order_number} is now dispatched. Tracking: {payload.tracking_number or f'EVA-TRK-{order.id}'}.",
            channel="customer",
        )
    elif payload.status == "delivered":
        send_email_notification(
            db,
            event_type="order_delivered",
            recipient_email=order.customer_email,
            subject=f"Order {order.order_number} Delivered – EVA Signage",
            body_text=f"Dear {order.customer_name},\n\nYour EVA Signage order {order.order_number} has been delivered. Thank you for choosing EVA Signage UAE.",
            channel="customer",
        )
    elif payload.status == "production_queue":
        send_email_notification(
            db,
            event_type="production_started",
            recipient_email=order.customer_email,
            subject=f"Production Started – Order {order.order_number}",
            body_text=f"Dear {order.customer_name},\n\nArtwork and payment are confirmed. Order {order.order_number} has entered our UAE production queue.",
            channel="customer",
        )

    log_audit(
        db,
        action="order.status_update",
        entity_type="order",
        entity_id=order.order_number,
        actor=admin,
        details={"status": order.status, "payment_status": order.payment_status},
    )
    db.commit()
    return {"id": order.id, "order_number": order.order_number, "status": order.status, "payment_status": order.payment_status}


@router.get("/quotations")
def admin_list_quotations(db: Session = Depends(get_db)):
    quotes = db.query(Quotation).options(joinedload(Quotation.items)).order_by(Quotation.created_at.desc()).all()
    return [
        {
            "id": q.id,
            "quote_number": q.quote_number,
            "full_name": q.full_name,
            "company_name": q.company_name,
            "email": q.email,
            "phone": q.phone,
            "emirate": q.emirate,
            "status": q.status,
            "quoted_total": float(q.quoted_total) if q.quoted_total is not None else None,
            "customer_notes": q.customer_notes,
            "admin_notes": q.admin_notes,
            "created_at": q.created_at.isoformat(),
            "items": [
                {
                    "id": i.id,
                    "product_name": i.product_name,
                    "quantity": i.quantity,
                    "printing_method": i.printing_method,
                    "quoted_unit_price": float(i.quoted_unit_price) if i.quoted_unit_price is not None else None,
                }
                for i in q.items
            ],
        }
        for q in quotes
    ]


class QuoteApproveRequest(BaseModel):
    quoted_subtotal: float
    admin_notes: Optional[str] = None


@router.post("/quotations/{quote_id}/approve")
def admin_approve_quotation(
    quote_id: int,
    payload: QuoteApproveRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Quotation).filter(Quotation.id == quote_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")

    sub = Decimal(str(payload.quoted_subtotal))
    vat = (sub * Decimal(str(settings.UAE_VAT_RATE))).quantize(Decimal("0.01"))
    tot = sub + vat

    q.quoted_subtotal = sub
    q.quoted_vat = vat
    q.quoted_total = tot
    q.admin_notes = payload.admin_notes
    q.status = "approved"

    send_email_notification(
        db,
        event_type="quote_approved",
        recipient_email=q.email,
        subject=f"EVA Signage Quotation Ready – {q.quote_number}",
        body_text=f"Dear {q.full_name},\n\nYour quotation {q.quote_number} has been prepared.\nSubtotal: AED {sub}\nVAT (5%): AED {vat}\nTotal: AED {tot}\n\nContact +971 50 845 6400 to confirm.",
        channel="customer",
    )
    log_audit(db, action="quotation.approve", entity_type="quotation", entity_id=q.quote_number, actor=admin)
    db.commit()
    return {"id": q.id, "quote_number": q.quote_number, "status": q.status, "quoted_total": float(tot)}


class ProductionCreateRequest(BaseModel):
    order_id: int
    assigned_staff: str
    printing_method: Optional[str] = None
    deadline: Optional[str] = None
    notes: Optional[str] = None


class ProductionUpdateRequest(BaseModel):
    stage: str
    assigned_staff: Optional[str] = None
    rejected_qty: Optional[int] = None
    wastage_qty: Optional[int] = None
    qc_passed: Optional[bool] = None
    qc_notes: Optional[str] = None
    notes: Optional[str] = None


@router.get("/production")
def admin_list_production(db: Session = Depends(get_db)):
    jobs = (
        db.query(ProductionJob)
        .options(joinedload(ProductionJob.order), joinedload(ProductionJob.updates))
        .order_by(ProductionJob.created_at.desc())
        .all()
    )
    return [
        {
            "id": j.id,
            "job_number": j.job_number,
            "order_id": j.order_id,
            "order_number": j.order.order_number if j.order else None,
            "customer_name": j.order.customer_name if j.order else None,
            "assigned_staff": j.assigned_staff,
            "printing_method": j.printing_method,
            "stage": j.stage,
            "deadline": j.deadline.isoformat() if j.deadline else None,
            "rejected_qty": j.rejected_qty,
            "wastage_qty": j.wastage_qty,
            "qc_passed": j.qc_passed,
            "qc_notes": j.qc_notes,
            "notes": j.notes,
            "updates": [
                {"stage": u.stage, "updated_by": u.updated_by, "notes": u.notes, "created_at": u.created_at.isoformat()}
                for u in j.updates
            ],
        }
        for j in jobs
    ]


@router.post("/production", status_code=201)
def admin_create_production_job(
    payload: ProductionCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    order = (
        db.query(Order)
        .options(joinedload(Order.items).joinedload(OrderItem.customization))
        .filter(Order.id == payload.order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    validate_stage_transition(order, "production_queue")

    job_num = f"JOB-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
    deadline_dt = datetime.fromisoformat(payload.deadline) if payload.deadline else None
    job = ProductionJob(
        job_number=job_num,
        order_id=order.id,
        assigned_staff=payload.assigned_staff,
        printing_method=payload.printing_method,
        stage="production_queue",
        deadline=deadline_dt,
        notes=payload.notes,
    )
    db.add(job)
    db.flush()
    db.add(ProductionUpdate(production_job_id=job.id, stage="production_queue", updated_by=admin.full_name, notes=payload.notes or "Assigned to production queue"))
    order.status = "production_queue"
    log_audit(db, action="production.create", entity_type="production_job", entity_id=job_num, actor=admin)
    db.commit()
    return {"id": job.id, "job_number": job_num, "stage": job.stage}


@router.patch("/production/{job_id}")
def admin_update_production_job(
    job_id: int,
    payload: ProductionUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    job = db.query(ProductionJob).options(joinedload(ProductionJob.order)).filter(ProductionJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Production job not found")

    validate_stage_transition(job.order, payload.stage)
    job.stage = payload.stage
    if payload.assigned_staff is not None:
        job.assigned_staff = payload.assigned_staff
    if payload.rejected_qty is not None:
        job.rejected_qty = payload.rejected_qty
    if payload.wastage_qty is not None:
        job.wastage_qty = payload.wastage_qty
    if payload.qc_passed is not None:
        job.qc_passed = payload.qc_passed
    if payload.qc_notes is not None:
        job.qc_notes = payload.qc_notes
    if payload.notes is not None:
        job.notes = payload.notes

    job.order.status = payload.stage
    db.add(ProductionUpdate(production_job_id=job.id, stage=payload.stage, updated_by=admin.full_name, notes=payload.notes))
    log_audit(db, action="production.update", entity_type="production_job", entity_id=job.job_number, actor=admin, details={"stage": payload.stage})
    db.commit()
    return {"id": job.id, "job_number": job.job_number, "stage": job.stage}


@router.get("/artwork")
def admin_list_artwork(db: Session = Depends(get_db)):
    files = db.query(ArtworkFile).order_by(ArtworkFile.created_at.desc()).limit(100).all()
    return [
        {
            "id": f.id,
            "original_filename": f.original_filename,
            "file_url": f.file_url,
            "mime_type": f.mime_type,
            "file_size_bytes": f.file_size_bytes,
            "width_px": f.width_px,
            "height_px": f.height_px,
            "print_readiness_status": f.print_readiness_status,
            "print_readiness_notes": f.print_readiness_notes,
            "created_at": f.created_at.isoformat(),
        }
        for f in files
    ]


@router.get("/customers")
def admin_list_customers(db: Session = Depends(get_db)):
    customers = db.query(Customer).order_by(Customer.created_at.desc()).all()
    return [
        {
            "id": c.id,
            "full_name": c.full_name,
            "company_name": c.company_name,
            "email": c.email,
            "phone": c.phone,
            "customer_tier": c.customer_tier,
            "created_at": c.created_at.isoformat(),
        }
        for c in customers
    ]


@router.get("/coupons")
def admin_list_coupons(db: Session = Depends(get_db)):
    coupons = db.query(Coupon).order_by(Coupon.created_at.desc()).all()
    return [
        {
            "id": c.id,
            "code": c.code,
            "description": c.description,
            "discount_type": c.discount_type,
            "discount_value": float(c.discount_value),
            "min_order_amount": float(c.min_order_amount),
            "used_count": c.used_count,
            "is_active": c.is_active,
        }
        for c in coupons
    ]


class CouponCreateRequest(BaseModel):
    code: str
    description: Optional[str] = None
    discount_type: str = "percentage"
    discount_value: float
    min_order_amount: float = 0.0


@router.post("/coupons", status_code=201)
def admin_create_coupon(payload: CouponCreateRequest, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    code = payload.code.strip().upper()
    if db.query(Coupon).filter(Coupon.code == code).first():
        raise HTTPException(status_code=400, detail="Coupon code already exists")
    c = Coupon(
        code=code,
        description=payload.description,
        discount_type=payload.discount_type,
        discount_value=Decimal(str(payload.discount_value)),
        min_order_amount=Decimal(str(payload.min_order_amount)),
        is_active=True,
    )
    db.add(c)
    log_audit(db, action="coupon.create", entity_type="coupon", entity_id=code, actor=admin)
    db.commit()
    return {"id": c.id, "code": c.code}


@router.get("/emails")
def admin_list_emails(db: Session = Depends(get_db)):
    logs = db.query(EmailNotification).order_by(EmailNotification.created_at.desc()).limit(100).all()
    return [
        {
            "id": e.id,
            "channel": e.channel,
            "event_type": e.event_type,
            "recipient_email": e.recipient_email,
            "subject": e.subject,
            "status": e.status,
            "created_at": e.created_at.isoformat(),
        }
        for e in logs
    ]


@router.get("/audit-logs")
def admin_list_audit_logs(db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(150).all()
    return [
        {
            "id": a.id,
            "actor_email": a.actor_email,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "details": a.details,
            "created_at": a.created_at.isoformat(),
        }
        for a in logs
    ]


@router.get("/reports")
def admin_reports(db: Session = Depends(get_db)):
    by_status = db.query(Order.status, func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0)).group_by(Order.status).all()
    return {
        "orders_by_status": [
            {"status": r[0], "count": r[1], "total_aed": float(r[2])} for r in by_status
        ]
    }
