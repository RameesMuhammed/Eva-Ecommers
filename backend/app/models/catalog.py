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


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    name_ar = Column(String(160), nullable=True)
    slug = Column(String(180), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    description_ar = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    parent_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    sort_order = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    seo_title = Column(String(255), nullable=True)
    seo_description = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    products = relationship("Product", back_populates="category")


class PrintingMethod(Base):
    __tablename__ = "printing_methods"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(128), nullable=False)
    name_ar = Column(String(128), nullable=True)
    description = Column(Text, nullable=True)
    setup_fee = Column(Numeric(10, 2), default=0, nullable=False)
    per_unit_fee = Column(Numeric(10, 2), default=0, nullable=False)
    per_extra_color_fee = Column(Numeric(10, 2), default=0, nullable=False)
    extra_side_fee = Column(Numeric(10, 2), default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    name_ar = Column(String(255), nullable=True)
    slug = Column(String(255), unique=True, nullable=False, index=True)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False, index=True)
    short_description = Column(String(500), nullable=True)
    short_description_ar = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    description_ar = Column(Text, nullable=True)
    material = Column(String(255), nullable=True)
    material_ar = Column(String(255), nullable=True)
    available_colors = Column(JSON, default=list, nullable=False)  # [{"name": "White", "hex": "#FFFFFF"}]
    available_sizes = Column(JSON, default=list, nullable=False)   # ["Standard", "330ml"]
    printing_area = Column(String(255), nullable=True)
    allowed_printing_methods = Column(JSON, default=list, nullable=False)  # list of printing_method codes
    packaging_options = Column(JSON, default=list, nullable=False)  # [{"code": "standard", "name": "...", "fee": 0}]
    finishing_options = Column(JSON, default=list, nullable=False)  # [{"code": "matte", "name": "...", "fee": 0}]
    min_order_qty = Column(Integer, default=25, nullable=False)
    max_order_qty = Column(Integer, default=10000, nullable=False)
    production_lead_time_days = Column(Integer, default=5, nullable=False)
    base_price = Column(Numeric(10, 2), default=0, nullable=False)  # Admin-configurable; 0 => Quote Required if price_on_request
    price_on_request = Column(Boolean, default=False, nullable=False)
    artwork_prep_fee = Column(Numeric(10, 2), default=0, nullable=False)
    stock_status = Column(String(32), default="made_to_order", nullable=False)  # in_stock | made_to_order | out_of_stock
    is_customizable = Column(Boolean, default=True, nullable=False)
    requires_artwork_approval = Column(Boolean, default=True, nullable=False)
    is_featured = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    designer_config = Column(JSON, nullable=True)  # print area bounding box & views
    seo_title = Column(String(255), nullable=True)
    seo_description = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    category = relationship("Category", back_populates="products")
    images = relationship("ProductImage", back_populates="product", cascade="all, delete-orphan", order_by="ProductImage.sort_order")
    variants = relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan")
    attributes = relationship("ProductAttribute", back_populates="product", cascade="all, delete-orphan")
    options = relationship("ProductOption", back_populates="product", cascade="all, delete-orphan")
    pricing_rules = relationship("ProductPricingRule", back_populates="product", cascade="all, delete-orphan", order_by="ProductPricingRule.min_qty")
    inventory = relationship("Inventory", back_populates="product", uselist=False, cascade="all, delete-orphan")


class ProductImage(Base):
    __tablename__ = "product_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    url = Column(String(500), nullable=False)
    alt_text = Column(String(255), nullable=True)
    view_type = Column(String(32), default="front", nullable=False)  # front | back | side | gallery
    sort_order = Column(Integer, default=0, nullable=False)
    is_primary = Column(Boolean, default=False, nullable=False)

    product = relationship("Product", back_populates="images")


class ProductVariant(Base):
    __tablename__ = "product_variants"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    sku = Column(String(64), unique=True, nullable=False)
    color_name = Column(String(64), nullable=True)
    color_hex = Column(String(16), nullable=True)
    size_name = Column(String(64), nullable=True)
    price_delta = Column(Numeric(10, 2), default=0, nullable=False)
    stock_qty = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    product = relationship("Product", back_populates="variants")


class ProductAttribute(Base):
    __tablename__ = "product_attributes"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(128), nullable=False)
    name_ar = Column(String(128), nullable=True)
    value = Column(String(255), nullable=False)
    value_ar = Column(String(255), nullable=True)

    product = relationship("Product", back_populates="attributes")


class ProductOption(Base):
    __tablename__ = "product_options"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    option_group = Column(String(64), nullable=False)  # capacity | sides | packaging | finishing
    label = Column(String(128), nullable=False)
    label_ar = Column(String(128), nullable=True)
    code = Column(String(64), nullable=False)
    price_modifier = Column(Numeric(10, 2), default=0, nullable=False)
    is_per_unit = Column(Boolean, default=True, nullable=False)

    product = relationship("Product", back_populates="options")
    __table_args__ = (UniqueConstraint("product_id", "option_group", "code", name="uq_product_option_code"),)


class ProductPricingRule(Base):
    __tablename__ = "product_pricing_rules"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    min_qty = Column(Integer, nullable=False)
    max_qty = Column(Integer, nullable=True)
    unit_price = Column(Numeric(10, 2), nullable=False)
    discount_pct = Column(Numeric(5, 2), default=0, nullable=False)
    customer_tier = Column(String(32), default="all", nullable=False)  # all | corporate | vip
    is_active = Column(Boolean, default=True, nullable=False)

    product = relationship("Product", back_populates="pricing_rules")


class Inventory(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), unique=True, nullable=False)
    quantity_on_hand = Column(Integer, default=0, nullable=False)
    reserved_quantity = Column(Integer, default=0, nullable=False)
    reorder_threshold = Column(Integer, default=50, nullable=False)
    track_inventory = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    product = relationship("Product", back_populates="inventory")
