from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base
from app.models.auth import utcnow


class ArtworkFile(Base):
    __tablename__ = "artwork_files"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    session_id = Column(String(128), nullable=True, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), unique=True, nullable=False)
    file_url = Column(String(500), nullable=False)
    mime_type = Column(String(128), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    width_px = Column(Integer, nullable=True)
    height_px = Column(Integer, nullable=True)
    print_readiness_status = Column(String(32), default="pending_review", nullable=False)  # pending_review | passed | needs_attention | approved | rejected
    print_readiness_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Design(Base):
    __tablename__ = "designs"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    session_id = Column(String(128), nullable=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), default="Custom Design", nullable=False)
    selected_color = Column(String(64), nullable=True)
    selected_color_hex = Column(String(16), nullable=True)
    printing_method = Column(String(64), nullable=True)
    print_location = Column(String(64), default="front", nullable=False)
    artwork_file_id = Column(Integer, ForeignKey("artwork_files.id", ondelete="SET NULL"), nullable=True)
    preview_image_url = Column(String(500), nullable=True)
    canvas_state = Column(JSON, nullable=False)  # position, scale, rotation, text, font, bg
    requires_production_review = Column(Boolean, default=True, nullable=False)
    customer_approved = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    artwork_file = relationship("ArtworkFile")


class Cart(Base):
    __tablename__ = "carts"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(128), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    coupon_code = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    items = relationship("CartItem", back_populates="cart", cascade="all, delete-orphan")


class CartItem(Base):
    __tablename__ = "cart_items"

    id = Column(Integer, primary_key=True, index=True)
    cart_id = Column(Integer, ForeignKey("carts.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Integer, nullable=False)
    selected_color = Column(String(64), nullable=True)
    selected_size = Column(String(64), nullable=True)
    printing_method = Column(String(64), nullable=True)
    print_colors = Column(Integer, default=1, nullable=False)
    print_sides = Column(Integer, default=1, nullable=False)
    packaging_option = Column(String(64), nullable=True)
    finishing_option = Column(String(64), nullable=True)
    design_id = Column(Integer, ForeignKey("designs.id", ondelete="SET NULL"), nullable=True)
    artwork_file_id = Column(Integer, ForeignKey("artwork_files.id", ondelete="SET NULL"), nullable=True)
    customization_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    cart = relationship("Cart", back_populates="items")
    product = relationship("Product")
    design = relationship("Design")
    artwork_file = relationship("ArtworkFile")


class Wishlist(Base):
    __tablename__ = "wishlists"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    __table_args__ = (UniqueConstraint("customer_id", "product_id", name="uq_wishlist_customer_product"),)


class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    description = Column(String(255), nullable=True)
    discount_type = Column(String(32), default="percentage", nullable=False)  # percentage | fixed
    discount_value = Column(Numeric(10, 2), nullable=False)
    min_order_amount = Column(Numeric(10, 2), default=0, nullable=False)
    max_uses = Column(Integer, nullable=True)
    used_count = Column(Integer, default=0, nullable=False)
    valid_from = Column(DateTime(timezone=True), nullable=True)
    valid_until = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Discount(Base):
    __tablename__ = "discounts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    scope = Column(String(32), default="catalog", nullable=False)  # catalog | category | product | customer_tier
    target_id = Column(String(64), nullable=True)
    discount_pct = Column(Numeric(5, 2), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ShippingMethod(Base):
    __tablename__ = "shipping_methods"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(64), unique=True, nullable=False)
    name = Column(String(160), nullable=False)
    name_ar = Column(String(160), nullable=True)
    description = Column(String(255), nullable=True)
    method_type = Column(String(32), default="delivery", nullable=False)  # delivery | pickup
    base_cost = Column(Numeric(10, 2), default=0, nullable=False)
    free_above_amount = Column(Numeric(10, 2), nullable=True)
    emirate_rates = Column(JSON, nullable=True)  # {"Dubai": 25, "Ras Al Khaimah": 15, ...}
    estimated_days = Column(String(64), default="2-4 business days", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
