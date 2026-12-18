import json
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.models import (
    ArtworkFile,
    Cart,
    CartItem,
    Coupon,
    Design,
    Invoice,
    Order,
    OrderCustomization,
    OrderItem,
    Payment,
    PaymentTransaction,
    Product,
    ProductionJob,
    Quotation,
    QuotationItem,
    User,
)
from app.security.auth import (
    UAE_EMIRATES,
    enforce_rate_limit,
    get_optional_user,
    log_audit,
    normalize_uae_phone,
)
from app.services.email import send_email_notification
from app.services.payments import get_payment_gateway, sign_sandbox_webhook_payload
from app.services.pricing import calculate_item_pricing, calculate_order_totals

router = APIRouter(prefix="/api", tags=["Cart, Checkout, Orders & Quotes"])
settings = get_settings()


def _get_or_create_cart(db: Session, session_id: str, user: Optional[User]) -> Cart:
    cart = (
        db.query(Cart)
        .options(
            joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.images),
            joinedload(Cart.items).joinedload(CartItem.design),
            joinedload(Cart.items).joinedload(CartItem.artwork_file),
        )
        .filter(Cart.session_id == session_id)
        .first()
    )
    if not cart:
        cart = Cart(
            session_id=session_id,
            customer_id=user.customer.id if (user and user.customer) else None,
        )
        db.add(cart)
        db.commit()
        db.refresh(cart)
    elif user and user.customer and not cart.customer_id:
        cart.customer_id = user.customer.id
        db.commit()
    return cart


def _serialize_cart(
    db: Session,
    cart: Cart,
    user: Optional[User],
    fulfillment_type: str = "delivery",
    shipping_method_code: Optional[str] = None,
    emirate: Optional[str] = None,
) -> dict:
    customer = user.customer if user else None
    priced_items = []
    items_out = []

    for ci in cart.items:
        if not ci.product or not ci.product.is_active:
            continue
        try:
            pricing = calculate_item_pricing(
                db=db,
                product=ci.product,
                quantity=ci.quantity,
                printing_method_code=ci.printing_method,
                print_colors=ci.print_colors,
                print_sides=ci.print_sides,
                packaging_option_code=ci.packaging_option,
                finishing_option_code=ci.finishing_option,
                customer=customer,
            )
        except ValueError:
            # Clamp to product min_order_qty if rules changed
            qty = max(ci.quantity, ci.product.min_order_qty)
            pricing = calculate_item_pricing(
                db=db,
                product=ci.product,
                quantity=qty,
                printing_method_code=ci.printing_method,
                print_colors=ci.print_colors,
                print_sides=ci.print_sides,
                packaging_option_code=ci.packaging_option,
                finishing_option_code=ci.finishing_option,
                customer=customer,
            )

        priced_items.append(pricing)
        primary_img = ci.product.images[0].url if ci.product.images else "/images/products/mug.svg"
        items_out.append(
            {
                "id": ci.id,
                "product_id": ci.product_id,
                "product_slug": ci.product.slug,
                "product_name": ci.product.name,
                "product_name_ar": ci.product.name_ar,
                "product_sku": ci.product.sku,
                "product_image": primary_img,
                "min_order_qty": ci.product.min_order_qty,
                "quantity": ci.quantity,
                "selected_color": ci.selected_color,
                "selected_size": ci.selected_size,
                "printing_method": ci.printing_method,
                "print_colors": ci.print_colors,
                "print_sides": ci.print_sides,
                "packaging_option": ci.packaging_option,
                "finishing_option": ci.finishing_option,
                "design_id": ci.design_id,
                "preview_image_url": ci.design.preview_image_url if ci.design else None,
                "artwork_file_id": ci.artwork_file_id or (ci.design.artwork_file_id if ci.design else None),
                "artwork_filename": ci.artwork_file.original_filename if ci.artwork_file else None,
                "customization_notes": ci.customization_notes,
                "pricing": pricing,
            }
        )

    totals = calculate_order_totals(
        db=db,
        priced_items=priced_items,
        coupon_code=cart.coupon_code,
        fulfillment_type=fulfillment_type,
        shipping_method_code=shipping_method_code,
        emirate=emirate,
    )

    return {
        "session_id": cart.session_id,
        "items": items_out,
        "item_count": len(items_out),
        "totals": totals,
    }


class CartAddRequest(BaseModel):
    product_id: int
    quantity: int = Field(..., ge=1)
    selected_color: Optional[str] = None
    selected_size: Optional[str] = None
    printing_method: Optional[str] = None
    print_colors: int = Field(1, ge=1, le=8)
    print_sides: int = Field(1, ge=1, le=4)
    packaging_option: Optional[str] = None
    finishing_option: Optional[str] = None
    design_id: Optional[int] = None
    artwork_file_id: Optional[int] = None
    customization_notes: Optional[str] = None


class CartItemUpdateRequest(BaseModel):
    quantity: int = Field(..., ge=1)
    selected_color: Optional[str] = None
    selected_size: Optional[str] = None
    printing_method: Optional[str] = None
    print_colors: Optional[int] = None
    print_sides: Optional[int] = None
    packaging_option: Optional[str] = None
    finishing_option: Optional[str] = None


class CouponApplyRequest(BaseModel):
    coupon_code: Optional[str] = None


@router.get("/cart")
def get_cart(
    x_cart_session: Optional[str] = Header(default=None),
    fulfillment_type: str = "delivery",
    shipping_method_code: Optional[str] = None,
    emirate: Optional[str] = None,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    sid = x_cart_session or f"guest_{uuid.uuid4().hex}"
    cart = _get_or_create_cart(db, sid, user)
    return _serialize_cart(db, cart, user, fulfillment_type, shipping_method_code, emirate)


@router.post("/cart", status_code=201)
def add_to_cart(
    payload: CartAddRequest,
    x_cart_session: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == payload.product_id, Product.is_active == True).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if payload.quantity < product.min_order_qty:
        raise HTTPException(status_code=400, detail=f"Minimum order quantity for {product.name} is {product.min_order_qty}.")
    if payload.quantity > product.max_order_qty:
        raise HTTPException(status_code=400, detail=f"Maximum online quantity is {product.max_order_qty}. Please submit a bulk quote request.")

    sid = x_cart_session or f"guest_{uuid.uuid4().hex}"
    cart = _get_or_create_cart(db, sid, user)

    item = CartItem(
        cart_id=cart.id,
        product_id=product.id,
        quantity=payload.quantity,
        selected_color=payload.selected_color,
        selected_size=payload.selected_size,
        printing_method=payload.printing_method,
        print_colors=payload.print_colors,
        print_sides=payload.print_sides,
        packaging_option=payload.packaging_option,
        finishing_option=payload.finishing_option,
        design_id=payload.design_id,
        artwork_file_id=payload.artwork_file_id,
        customization_notes=payload.customization_notes,
    )
    db.add(item)
    db.commit()
    cart = _get_or_create_cart(db, sid, user)
    return _serialize_cart(db, cart, user)


@router.patch("/cart/items/{item_id}")
def update_cart_item(
    item_id: int,
    payload: CartItemUpdateRequest,
    x_cart_session: str = Header(...),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, x_cart_session, user)
    item = db.query(CartItem).filter(CartItem.id == item_id, CartItem.cart_id == cart.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    product = db.query(Product).filter(Product.id == item.product_id).first()
    if product and payload.quantity < product.min_order_qty:
        raise HTTPException(status_code=400, detail=f"Minimum order quantity is {product.min_order_qty}.")

    item.quantity = payload.quantity
    if payload.selected_color is not None:
        item.selected_color = payload.selected_color
    if payload.selected_size is not None:
        item.selected_size = payload.selected_size
    if payload.printing_method is not None:
        item.printing_method = payload.printing_method
    if payload.print_colors is not None:
        item.print_colors = payload.print_colors
    if payload.print_sides is not None:
        item.print_sides = payload.print_sides
    if payload.packaging_option is not None:
        item.packaging_option = payload.packaging_option
    if payload.finishing_option is not None:
        item.finishing_option = payload.finishing_option

    db.commit()
    cart = _get_or_create_cart(db, x_cart_session, user)
    return _serialize_cart(db, cart, user)


@router.delete("/cart/items/{item_id}")
def remove_cart_item(
    item_id: int,
    x_cart_session: str = Header(...),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, x_cart_session, user)
    item = db.query(CartItem).filter(CartItem.id == item_id, CartItem.cart_id == cart.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    db.delete(item)
    db.commit()
    cart = _get_or_create_cart(db, x_cart_session, user)
    return _serialize_cart(db, cart, user)


@router.post("/cart/coupon")
def apply_coupon(
    payload: CouponApplyRequest,
    x_cart_session: str = Header(...),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, x_cart_session, user)
    cart.coupon_code = payload.coupon_code.strip().upper() if payload.coupon_code else None
    db.commit()
    cart = _get_or_create_cart(db, x_cart_session, user)
    return _serialize_cart(db, cart, user)


class AddressPayload(BaseModel):
    emirate: str
    area: str
    building: Optional[str] = None
    landmark: Optional[str] = None


class CheckoutRequest(BaseModel):
    full_name: str = Field(..., min_length=2)
    company_name: Optional[str] = None
    email: EmailStr
    phone: str
    fulfillment_type: str = "delivery"  # delivery | branch_pickup
    pickup_branch: Optional[str] = None
    shipping_method_code: Optional[str] = None
    shipping_address: Optional[AddressPayload] = None
    billing_address: Optional[AddressPayload] = None
    delivery_instructions: Optional[str] = None
    payment_method: str = "online"  # online | bank_transfer | cod | quotation
    payment_provider: Optional[str] = None  # stripe | telr | paytabs
    coupon_code: Optional[str] = None


def _create_order_from_cart(
    payload: CheckoutRequest,
    session_id: str,
    user: Optional[User],
    db: Session,
) -> dict:
    try:
        phone_norm = normalize_uae_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if payload.fulfillment_type == "delivery":
        if not payload.shipping_address:
            raise HTTPException(status_code=400, detail="Delivery address is required for courier delivery.")
        if payload.shipping_address.emirate not in UAE_EMIRATES:
            raise HTTPException(status_code=400, detail=f"Emirate must be one of: {', '.join(UAE_EMIRATES)}")

    cart = _get_or_create_cart(db, session_id, user)
    if not cart.items:
        raise HTTPException(status_code=400, detail="Your shopping cart is empty.")

    coupon_to_use = payload.coupon_code or cart.coupon_code
    emirate = payload.shipping_address.emirate if payload.shipping_address else None
    customer = user.customer if user else None

    # Server-side pricing recomputation (never trust client totals)
    priced_rows = []
    for ci in cart.items:
        product = db.query(Product).filter(Product.id == ci.product_id, Product.is_active == True).first()
        if not product:
            raise HTTPException(status_code=400, detail="One or more products in cart are no longer available.")
        try:
            pricing = calculate_item_pricing(
                db=db,
                product=product,
                quantity=ci.quantity,
                printing_method_code=ci.printing_method,
                print_colors=ci.print_colors,
                print_sides=ci.print_sides,
                packaging_option_code=ci.packaging_option,
                finishing_option_code=ci.finishing_option,
                customer=customer,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        priced_rows.append((ci, product, pricing))

    totals = calculate_order_totals(
        db=db,
        priced_items=[p for _, _, p in priced_rows],
        coupon_code=coupon_to_use,
        fulfillment_type=payload.fulfillment_type,
        shipping_method_code=payload.shipping_method_code,
        emirate=emirate,
    )

    # If customer chose "quotation" at checkout, create a Quotation instead of an immediate payment order
    if payload.payment_method == "quotation":
        q_num = f"EVA-Q-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
        quote = Quotation(
            quote_number=q_num,
            customer_id=customer.id if customer else None,
            full_name=payload.full_name,
            company_name=payload.company_name,
            email=payload.email.lower(),
            phone=phone_norm,
            emirate=emirate,
            status="pending",
            quoted_subtotal=Decimal(str(totals["subtotal"] + totals["printing_total"] + totals["packaging_total"])),
            quoted_vat=Decimal(str(totals["vat_total"])),
            quoted_total=Decimal(str(totals["grand_total"])),
            customer_notes=payload.delivery_instructions,
        )
        db.add(quote)
        db.flush()
        for ci, product, pricing in priced_rows:
            db.add(
                QuotationItem(
                    quotation_id=quote.id,
                    product_id=product.id,
                    product_name=product.name,
                    quantity=ci.quantity,
                    printing_method=ci.printing_method,
                    specifications={
                        "color": ci.selected_color,
                        "size": ci.selected_size,
                        "print_sides": ci.print_sides,
                        "packaging": ci.packaging_option,
                    },
                    artwork_file_id=ci.artwork_file_id or (ci.design.artwork_file_id if ci.design else None),
                    quoted_unit_price=Decimal(str(pricing["effective_unit_price"])),
                )
            )
        db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
        send_email_notification(
            db,
            event_type="quote_received",
            recipient_email=payload.email.lower(),
            subject=f"EVA Signage Quotation Request Received – {q_num}",
            body_text=f"Dear {payload.full_name},\n\nWe received your quotation request {q_num}. Our sales team will review specifications and artwork shortly.\n\nWhatsApp: +971 50 845 6400",
            channel="customer",
        )
        send_email_notification(
            db,
            event_type="quote_received",
            recipient_email=settings.ADMIN_ALERT_EMAIL,
            subject=f"[Internal] New Quotation Request {q_num}",
            body_text=f"Customer: {payload.full_name} ({payload.company_name or 'Individual'})\nTotal Estimate: AED {totals['grand_total']}",
            channel="internal",
        )
        db.commit()
        return {"type": "quotation", "quote_number": q_num, "totals": totals}

    order_num = f"EVA-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    has_artwork = any((ci.artwork_file_id or (ci.design and ci.design.artwork_file_id)) for ci, _, _ in priced_rows)

    order = Order(
        order_number=order_num,
        customer_id=customer.id if customer else None,
        customer_name=payload.full_name.strip(),
        company_name=payload.company_name,
        customer_email=payload.email.lower().strip(),
        customer_phone=phone_norm,
        fulfillment_type=payload.fulfillment_type,
        pickup_branch=payload.pickup_branch,
        shipping_method_code=payload.shipping_method_code,
        shipping_address=payload.shipping_address.model_dump() if payload.shipping_address else None,
        billing_address=payload.billing_address.model_dump() if payload.billing_address else None,
        delivery_instructions=payload.delivery_instructions,
        status="payment_pending" if payload.payment_method == "online" else "order_received",
        payment_status="pending",
        payment_method=payload.payment_method,
        artwork_approved=not has_artwork,
        currency=settings.CURRENCY,
        subtotal=Decimal(str(totals["subtotal"])),
        printing_total=Decimal(str(totals["printing_total"])),
        packaging_total=Decimal(str(totals["packaging_total"])),
        discount_total=Decimal(str(totals["discount_total"])),
        shipping_total=Decimal(str(totals["shipping_total"])),
        vat_total=Decimal(str(totals["vat_total"])),
        grand_total=Decimal(str(totals["grand_total"])),
        coupon_code=totals["coupon_code"],
    )
    db.add(order)
    db.flush()

    for ci, product, pricing in priced_rows:
        oi = OrderItem(
            order_id=order.id,
            product_id=product.id,
            product_name=product.name,
            product_sku=product.sku,
            quantity=ci.quantity,
            unit_price=Decimal(str(pricing["base_unit_price"])),
            printing_cost=Decimal(str(pricing["printing_total"] + pricing["artwork_prep_fee"])),
            packaging_cost=Decimal(str(pricing["packaging_total"] + pricing["finishing_total"])),
            line_total=Decimal(str(pricing["line_total"])),
        )
        db.add(oi)
        db.flush()

        art_id = ci.artwork_file_id or (ci.design.artwork_file_id if ci.design else None)
        art_url = None
        if art_id:
            art = db.query(ArtworkFile).filter(ArtworkFile.id == art_id).first()
            art_url = art.file_url if art else None

        db.add(
            OrderCustomization(
                order_item_id=oi.id,
                selected_color=ci.selected_color,
                selected_size=ci.selected_size,
                printing_method=ci.printing_method,
                print_colors=ci.print_colors,
                print_sides=ci.print_sides,
                packaging_option=ci.packaging_option,
                finishing_option=ci.finishing_option,
                design_id=ci.design_id,
                artwork_file_id=art_id,
                artwork_url=art_url,
                preview_url=ci.design.preview_image_url if ci.design else None,
                customer_approved_artwork=False,
                notes=ci.customization_notes,
            )
        )

    # Create tax invoice record
    inv_num = f"INV-{order_num}"
    db.add(
        Invoice(
            invoice_number=inv_num,
            order_id=order.id,
            subtotal=order.subtotal + order.printing_total + order.packaging_total - order.discount_total + order.shipping_total,
            vat_amount=order.vat_total,
            total_amount=order.grand_total,
            currency=order.currency,
        )
    )

    if totals["coupon_code"]:
        coupon = db.query(Coupon).filter(Coupon.code == totals["coupon_code"]).first()
        if coupon:
            coupon.used_count += 1

    # Payment session creation
    payment_info = None
    if payload.payment_method == "online":
        gateway = get_payment_gateway(payload.payment_provider)
        session_data = gateway.create_checkout_session(
            order_number=order.order_number,
            amount=order.grand_total,
            currency=order.currency,
            customer_email=order.customer_email,
            return_url=f"{settings.FRONTEND_URL}/shop/order-confirmation/{order.order_number}",
            cancel_url=f"{settings.FRONTEND_URL}/shop/payment-result?order={order.order_number}&status=failed",
        )
        payment = Payment(
            order_id=order.id,
            provider=session_data["provider"],
            provider_reference=session_data["provider_reference"],
            amount=order.grand_total,
            currency=order.currency,
            status="pending",
            checkout_url=session_data["checkout_url"],
        )
        db.add(payment)
        payment_info = session_data
    else:
        payment = Payment(
            order_id=order.id,
            provider="offline",
            provider_reference=f"OFF-{order.order_number}",
            amount=order.grand_total,
            currency=order.currency,
            status="pending",
        )
        db.add(payment)

    # Clear cart items after successful order creation
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.coupon_code = None

    send_email_notification(
        db,
        event_type="new_order",
        recipient_email=order.customer_email,
        subject=f"EVA Signage Order Confirmation – {order.order_number}",
        body_text=(
            f"Dear {order.customer_name},\n\n"
            f"Thank you for your order {order.order_number} with EVA Signage UAE.\n"
            f"Grand Total (incl. 5% UAE VAT): AED {order.grand_total}\n"
            f"Payment Method: {order.payment_method}\n\n"
            f"Track your order anytime at {settings.SHOP_PUBLIC_URL}/track-order\n"
            f"Support WhatsApp: +971 50 845 6400"
        ),
        channel="customer",
    )
    send_email_notification(
        db,
        event_type="new_order",
        recipient_email=settings.ADMIN_ALERT_EMAIL,
        subject=f"[EVA Store] New Order {order.order_number} – AED {order.grand_total}",
        body_text=f"Customer: {order.customer_name}\nPhone: {order.customer_phone}\nTotal: AED {order.grand_total}",
        channel="internal",
    )
    log_audit(db, action="order.create", entity_type="order", entity_id=order.order_number, actor=user)
    db.commit()

    return {
        "type": "order",
        "order_id": order.id,
        "order_number": order.order_number,
        "status": order.status,
        "payment_status": order.payment_status,
        "grand_total": float(order.grand_total),
        "currency": order.currency,
        "payment": payment_info,
    }


@router.post("/checkout", status_code=201, dependencies=[Depends(enforce_rate_limit)])
def checkout(
    payload: CheckoutRequest,
    x_cart_session: str = Header(...),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _create_order_from_cart(payload, x_cart_session, user, db)


@router.post("/orders", status_code=201, dependencies=[Depends(enforce_rate_limit)])
def create_order_alias(
    payload: CheckoutRequest,
    x_cart_session: str = Header(...),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _create_order_from_cart(payload, x_cart_session, user, db)


@router.get("/orders/track/{order_number}")
def track_order(order_number: str, db: Session = Depends(get_db)):
    order = (
        db.query(Order)
        .options(
            joinedload(Order.items).joinedload(OrderItem.customization),
            joinedload(Order.production_jobs).joinedload(ProductionJob.updates),
            joinedload(Order.shipments),
            joinedload(Order.invoice),
        )
        .filter(Order.order_number == order_number.strip().upper())
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found. Please check your order number.")

    return {
        "order_number": order.order_number,
        "customer_name": order.customer_name,
        "company_name": order.company_name,
        "status": order.status,
        "payment_status": order.payment_status,
        "payment_method": order.payment_method,
        "artwork_approved": order.artwork_approved,
        "fulfillment_type": order.fulfillment_type,
        "pickup_branch": order.pickup_branch,
        "currency": order.currency,
        "subtotal": float(order.subtotal),
        "printing_total": float(order.printing_total),
        "packaging_total": float(order.packaging_total),
        "discount_total": float(order.discount_total),
        "shipping_total": float(order.shipping_total),
        "vat_total": float(order.vat_total),
        "grand_total": float(order.grand_total),
        "invoice_number": order.invoice.invoice_number if order.invoice else None,
        "created_at": order.created_at.isoformat(),
        "items": [
            {
                "id": i.id,
                "product_name": i.product_name,
                "product_sku": i.product_sku,
                "quantity": i.quantity,
                "unit_price": float(i.unit_price),
                "line_total": float(i.line_total),
                "customization": {
                    "color": i.customization.selected_color,
                    "size": i.customization.selected_size,
                    "printing_method": i.customization.printing_method,
                    "print_sides": i.customization.print_sides,
                    "packaging_option": i.customization.packaging_option,
                    "preview_url": i.customization.preview_url,
                    "artwork_url": i.customization.artwork_url,
                    "customer_approved_artwork": i.customization.customer_approved_artwork,
                }
                if i.customization
                else None,
            }
            for i in order.items
        ],
        "production_jobs": [
            {
                "job_number": j.job_number,
                "stage": j.stage,
                "printing_method": j.printing_method,
                "deadline": j.deadline.isoformat() if j.deadline else None,
                "qc_passed": j.qc_passed,
                "updates": [
                    {"stage": u.stage, "notes": u.notes, "created_at": u.created_at.isoformat()}
                    for u in j.updates
                ],
            }
            for j in order.production_jobs
        ],
        "shipments": [
            {
                "carrier": s.carrier,
                "tracking_number": s.tracking_number,
                "status": s.status,
                "dispatched_at": s.dispatched_at.isoformat() if s.dispatched_at else None,
                "delivered_at": s.delivered_at.isoformat() if s.delivered_at else None,
            }
            for s in order.shipments
        ],
    }


@router.post("/orders/{order_number}/approve-artwork")
def customer_approve_artwork(order_number: str, db: Session = Depends(get_db)):
    order = (
        db.query(Order)
        .options(joinedload(Order.items).joinedload(OrderItem.customization))
        .filter(Order.order_number == order_number.strip().upper())
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.artwork_approved = True
    now = datetime.now(timezone.utc)
    for item in order.items:
        if item.customization:
            item.customization.customer_approved_artwork = True
            item.customization.approved_at = now

    if order.status in ("artwork_review", "customer_artwork_approval", "order_received") and order.payment_status in ("paid", "authorized"):
        order.status = "production_queue"

    log_audit(db, action="order.artwork_approved", entity_type="order", entity_id=order.order_number)
    db.commit()
    return {"order_number": order.order_number, "artwork_approved": True, "status": order.status}


@router.get("/orders/{order_number}/invoice")
def get_order_invoice(order_number: str, db: Session = Depends(get_db)):
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.invoice))
        .filter(Order.order_number == order_number.strip().upper())
        .first()
    )
    if not order or not order.invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return {
        "invoice_number": order.invoice.invoice_number,
        "issued_at": order.invoice.issued_at.isoformat(),
        "seller": {
            "name": "EVA Signage / EVA Advertising & Printing",
            "address": "Opposite Immigration, Al Nakheel, Ras Al Khaimah, UAE",
            "dubai_branch": "39th Street, Al Karama, Dubai, UAE",
            "email": "info@evasignage.ae",
            "phone": "+971 50 845 6400",
        },
        "buyer": {
            "name": order.customer_name,
            "company": order.company_name,
            "email": order.customer_email,
            "phone": order.customer_phone,
        },
        "order_number": order.order_number,
        "payment_status": order.payment_status,
        "currency": order.currency,
        "subtotal": float(order.subtotal),
        "printing_total": float(order.printing_total),
        "packaging_total": float(order.packaging_total),
        "discount_total": float(order.discount_total),
        "shipping_total": float(order.shipping_total),
        "vat_total": float(order.vat_total),
        "grand_total": float(order.grand_total),
        "items": [
            {
                "sku": i.product_sku,
                "name": i.product_name,
                "quantity": i.quantity,
                "unit_price": float(i.unit_price),
                "line_total": float(i.line_total),
            }
            for i in order.items
        ],
    }


def _process_verified_webhook(db: Session, provider: str, payload: dict) -> dict:
    event_id = payload.get("event_id")
    if event_id:
        existing = db.query(PaymentTransaction).filter(PaymentTransaction.event_id == event_id).first()
        if existing:
            return {"processed": True, "duplicate": True, "status": existing.status}

    ref = payload.get("provider_reference")
    payment = db.query(Payment).filter(Payment.provider_reference == ref).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment reference not found")

    new_status = payload.get("status", "failed")
    if new_status not in {"pending", "authorized", "paid", "failed", "refunded", "partially_refunded"}:
        raise HTTPException(status_code=400, detail="Invalid payment status")

    tx = PaymentTransaction(
        payment_id=payment.id,
        event_id=event_id or f"evt_{uuid.uuid4().hex}",
        event_type=f"{provider}.payment.{new_status}",
        status=new_status,
        raw_payload=payload,
        verified=True,
    )
    db.add(tx)
    payment.status = new_status

    order = db.query(Order).filter(Order.id == payment.order_id).first()
    if order:
        order.payment_status = new_status
        if new_status == "paid":
            order.status = "artwork_review" if not order.artwork_approved else "order_received"
            send_email_notification(
                db,
                event_type="payment_confirmation",
                recipient_email=order.customer_email,
                subject=f"Payment Confirmed – Order {order.order_number}",
                body_text=f"Dear {order.customer_name},\n\nWe have confirmed your payment of AED {order.grand_total} for order {order.order_number}.",
                channel="customer",
            )
        elif new_status == "failed":
            send_email_notification(
                db,
                event_type="payment_failure",
                recipient_email=order.customer_email,
                subject=f"Payment Failed – Order {order.order_number}",
                body_text=f"Dear {order.customer_name},\n\nYour payment attempt for order {order.order_number} was unsuccessful. Please retry or contact EVA Signage at +971 50 845 6400.",
                channel="customer",
            )

    db.commit()
    return {"processed": True, "duplicate": False, "order_number": order.order_number if order else None, "status": new_status}


@router.post("/payments/webhook/{provider}")
async def payment_webhook(
    provider: str,
    request: Request,
    x_webhook_signature: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    gateway = get_payment_gateway(provider)
    if not gateway.verify_webhook_signature(raw_body, x_webhook_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    payload = json.loads(raw_body.decode("utf-8"))
    return _process_verified_webhook(db, provider, payload)


class SandboxPaymentCompleteRequest(BaseModel):
    provider: str = "stripe"
    provider_reference: str
    outcome: str = "paid"  # paid | failed


@router.post("/payments/sandbox/complete")
def complete_sandbox_payment(payload: SandboxPaymentCompleteRequest, db: Session = Depends(get_db)):
    if settings.PAYMENT_MODE != "sandbox":
        raise HTTPException(status_code=403, detail="Sandbox completion endpoint is disabled in production mode.")
    if payload.outcome not in ("paid", "failed"):
        raise HTTPException(status_code=400, detail="Outcome must be 'paid' or 'failed'")

    event_payload = {
        "event_id": f"sandbox_{payload.provider_reference}_{payload.outcome}",
        "provider_reference": payload.provider_reference,
        "status": payload.outcome,
    }
    raw, sig = sign_sandbox_webhook_payload(payload.provider, event_payload)
    gateway = get_payment_gateway(payload.provider)
    if not gateway.verify_webhook_signature(raw, sig):
        raise HTTPException(status_code=500, detail="Sandbox signature verification error")
    return _process_verified_webhook(db, payload.provider, event_payload)


class QuoteItemInput(BaseModel):
    product_id: Optional[int] = None
    product_name: str
    quantity: int = Field(..., ge=1)
    printing_method: Optional[str] = None
    specifications: Optional[dict] = None
    artwork_file_id: Optional[int] = None


class QuoteCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2)
    company_name: Optional[str] = None
    email: EmailStr
    phone: str
    emirate: Optional[str] = None
    customer_notes: Optional[str] = None
    items: list[QuoteItemInput] = Field(..., min_length=1)


@router.post("/quotes", status_code=201, dependencies=[Depends(enforce_rate_limit)])
def create_quote(
    payload: QuoteCreateRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    try:
        phone_norm = normalize_uae_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    q_num = f"EVA-Q-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
    quote = Quotation(
        quote_number=q_num,
        customer_id=user.customer.id if (user and user.customer) else None,
        full_name=payload.full_name.strip(),
        company_name=payload.company_name,
        email=payload.email.lower().strip(),
        phone=phone_norm,
        emirate=payload.emirate,
        status="pending",
        customer_notes=payload.customer_notes,
    )
    db.add(quote)
    db.flush()

    for it in payload.items:
        db.add(
            QuotationItem(
                quotation_id=quote.id,
                product_id=it.product_id,
                product_name=it.product_name,
                quantity=it.quantity,
                printing_method=it.printing_method,
                specifications=it.specifications,
                artwork_file_id=it.artwork_file_id,
            )
        )

    send_email_notification(
        db,
        event_type="quote_received",
        recipient_email=quote.email,
        subject=f"Quotation Request {q_num} Received – EVA Signage UAE",
        body_text=f"Dear {quote.full_name},\n\nThank you for requesting a bulk quotation ({q_num}). Our team will prepare a formal AED quotation shortly.\n\nWhatsApp: +971 50 845 6400",
        channel="customer",
    )
    send_email_notification(
        db,
        event_type="quote_received",
        recipient_email=settings.ADMIN_ALERT_EMAIL,
        subject=f"[Internal] Bulk Quotation Request {q_num}",
        body_text=f"From: {quote.full_name} ({quote.company_name or 'Individual'})\nPhone: {quote.phone}\nItems: {len(payload.items)}",
        channel="internal",
    )
    db.commit()
    return {"id": quote.id, "quote_number": q_num, "status": quote.status}


class ContactRequest(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    company_name: Optional[str] = None
    subject: str
    message: str


@router.post("/contact", status_code=201, dependencies=[Depends(enforce_rate_limit)])
def submit_contact(payload: ContactRequest, db: Session = Depends(get_db)):
    send_email_notification(
        db,
        event_type="contact_enquiry",
        recipient_email=settings.EVA_SUPPORT_EMAIL,
        subject=f"[Contact] {payload.subject} – {payload.full_name}",
        body_text=f"Name: {payload.full_name}\nCompany: {payload.company_name or '-'}\nEmail: {payload.email}\nPhone: {payload.phone}\n\n{payload.message}",
        channel="internal",
    )
    db.commit()
    return {"submitted": True, "message": "Thank you. EVA Signage UAE will respond shortly."}
