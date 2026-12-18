from decimal import Decimal, ROUND_HALF_UP
from typing import Optional
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import (
    Coupon,
    Customer,
    PrintingMethod,
    Product,
    ProductPricingRule,
    ShippingMethod,
)

settings = get_settings()
TWO_PLACES = Decimal("0.01")


def _money(val: Decimal | float | int) -> Decimal:
    return Decimal(str(val)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_item_pricing(
    db: Session,
    product: Product,
    quantity: int,
    printing_method_code: Optional[str] = None,
    print_colors: int = 1,
    print_sides: int = 1,
    packaging_option_code: Optional[str] = None,
    finishing_option_code: Optional[str] = None,
    customer: Optional[Customer] = None,
) -> dict:
    """
    Server-side Smart Quantity Pricing Engine.
    Never trusts frontend prices.
    """
    if quantity < product.min_order_qty:
        raise ValueError(f"Minimum order quantity for {product.name} is {product.min_order_qty}.")
    if quantity > product.max_order_qty:
        raise ValueError(f"Maximum online order quantity for {product.name} is {product.max_order_qty}. Please request a bulk quotation.")

    tier = customer.customer_tier if customer else "standard"

    # Find best matching active pricing rule
    rules = (
        db.query(ProductPricingRule)
        .filter(
            ProductPricingRule.product_id == product.id,
            ProductPricingRule.is_active == True,
            ProductPricingRule.min_qty <= quantity,
        )
        .order_by(ProductPricingRule.min_qty.desc())
        .all()
    )

    matched_rule = None
    for rule in rules:
        if rule.max_qty is not None and quantity > rule.max_qty:
            continue
        if rule.customer_tier in ("all", tier):
            matched_rule = rule
            if rule.customer_tier == tier:
                break

    base_unit_price = _money(matched_rule.unit_price if matched_rule else product.base_price)

    # Apply customer-specific discount if applicable
    if customer and customer.custom_discount_pct > 0:
        factor = Decimal(100 - customer.custom_discount_pct) / Decimal(100)
        base_unit_price = _money(base_unit_price * factor)

    product_subtotal = _money(base_unit_price * quantity)

    # Printing method calculation
    printing_setup_fee = Decimal("0.00")
    printing_per_unit = Decimal("0.00")
    printing_method_name = None
    if printing_method_code:
        pm = (
            db.query(PrintingMethod)
            .filter(PrintingMethod.code == printing_method_code, PrintingMethod.is_active == True)
            .first()
        )
        if pm:
            printing_method_name = pm.name
            extra_colors = max(0, print_colors - 1)
            extra_sides = max(0, print_sides - 1)
            printing_setup_fee = _money(pm.setup_fee)
            printing_per_unit = _money(
                Decimal(str(pm.per_unit_fee))
                + (Decimal(str(pm.per_extra_color_fee)) * extra_colors)
                + (Decimal(str(pm.extra_side_fee)) * extra_sides)
            )

    printing_total = _money(printing_setup_fee + (printing_per_unit * quantity))

    # Artwork preparation fee
    artwork_prep_fee = _money(product.artwork_prep_fee) if printing_method_code else Decimal("0.00")

    # Packaging & finishing fees from product JSON config
    packaging_unit_fee = Decimal("0.00")
    if packaging_option_code and product.packaging_options:
        for opt in product.packaging_options:
            if opt.get("code") == packaging_option_code:
                packaging_unit_fee = _money(opt.get("fee", 0))
                break
    packaging_total = _money(packaging_unit_fee * quantity)

    finishing_unit_fee = Decimal("0.00")
    if finishing_option_code and product.finishing_options:
        for opt in product.finishing_options:
            if opt.get("code") == finishing_option_code:
                finishing_unit_fee = _money(opt.get("fee", 0))
                break
    finishing_total = _money(finishing_unit_fee * quantity)

    line_total = _money(product_subtotal + printing_total + artwork_prep_fee + packaging_total + finishing_total)
    effective_unit_price = _money(line_total / quantity)

    return {
        "product_id": product.id,
        "quantity": quantity,
        "currency": settings.CURRENCY,
        "price_on_request": product.price_on_request,
        "base_unit_price": float(base_unit_price),
        "effective_unit_price": float(effective_unit_price),
        "product_subtotal": float(product_subtotal),
        "printing_method": printing_method_code,
        "printing_method_name": printing_method_name,
        "printing_setup_fee": float(printing_setup_fee),
        "printing_per_unit": float(printing_per_unit),
        "printing_total": float(printing_total),
        "artwork_prep_fee": float(artwork_prep_fee),
        "packaging_total": float(packaging_total),
        "finishing_total": float(finishing_total),
        "line_total": float(line_total),
    }


def calculate_shipping_cost(
    db: Session,
    subtotal_after_discount: Decimal,
    fulfillment_type: str = "delivery",
    shipping_method_code: Optional[str] = None,
    emirate: Optional[str] = None,
) -> Decimal:
    if fulfillment_type == "branch_pickup":
        return Decimal("0.00")

    query = db.query(ShippingMethod).filter(ShippingMethod.is_active == True)
    method = None
    if shipping_method_code:
        method = query.filter(ShippingMethod.code == shipping_method_code).first()
    if not method:
        method = query.filter(ShippingMethod.method_type == "delivery").first()
    if not method:
        return Decimal("25.00")

    if method.free_above_amount is not None and subtotal_after_discount >= Decimal(str(method.free_above_amount)):
        return Decimal("0.00")

    if emirate and method.emirate_rates and emirate in method.emirate_rates:
        return _money(method.emirate_rates[emirate])

    return _money(method.base_cost)


def calculate_coupon_discount(
    db: Session,
    coupon_code: Optional[str],
    subtotal: Decimal,
) -> tuple[Decimal, Optional[str]]:
    if not coupon_code:
        return Decimal("0.00"), None

    coupon = (
        db.query(Coupon)
        .filter(Coupon.code == coupon_code.strip().upper(), Coupon.is_active == True)
        .first()
    )
    if not coupon:
        return Decimal("0.00"), "Invalid or inactive coupon code"

    if coupon.max_uses is not None and coupon.used_count >= coupon.max_uses:
        return Decimal("0.00"), "Coupon usage limit reached"

    if subtotal < Decimal(str(coupon.min_order_amount)):
        return Decimal("0.00"), f"Minimum order of AED {coupon.min_order_amount} required for this coupon"

    if coupon.discount_type == "percentage":
        disc = _money(subtotal * (Decimal(str(coupon.discount_value)) / Decimal(100)))
    else:
        disc = _money(min(subtotal, Decimal(str(coupon.discount_value))))

    return disc, None


def calculate_order_totals(
    db: Session,
    priced_items: list[dict],
    coupon_code: Optional[str] = None,
    fulfillment_type: str = "delivery",
    shipping_method_code: Optional[str] = None,
    emirate: Optional[str] = None,
) -> dict:
    subtotal = _money(sum(Decimal(str(i["product_subtotal"])) for i in priced_items))
    printing_total = _money(
        sum(Decimal(str(i["printing_total"])) + Decimal(str(i["artwork_prep_fee"])) for i in priced_items)
    )
    packaging_total = _money(
        sum(Decimal(str(i["packaging_total"])) + Decimal(str(i["finishing_total"])) for i in priced_items)
    )
    pre_discount = _money(subtotal + printing_total + packaging_total)

    discount_total, coupon_error = calculate_coupon_discount(db, coupon_code, pre_discount)
    taxable_merchandise = _money(max(Decimal("0.00"), pre_discount - discount_total))

    shipping_total = calculate_shipping_cost(
        db,
        taxable_merchandise,
        fulfillment_type=fulfillment_type,
        shipping_method_code=shipping_method_code,
        emirate=emirate,
    )

    taxable_total = _money(taxable_merchandise + shipping_total)
    vat_rate = Decimal(str(settings.UAE_VAT_RATE))
    vat_total = _money(taxable_total * vat_rate)
    grand_total = _money(taxable_total + vat_total)

    return {
        "currency": settings.CURRENCY,
        "subtotal": float(subtotal),
        "printing_total": float(printing_total),
        "packaging_total": float(packaging_total),
        "discount_total": float(discount_total),
        "shipping_total": float(shipping_total),
        "vat_rate": float(vat_rate),
        "vat_total": float(vat_total),
        "grand_total": float(grand_total),
        "coupon_code": coupon_code.strip().upper() if (coupon_code and not coupon_error) else None,
        "coupon_error": coupon_error,
    }
