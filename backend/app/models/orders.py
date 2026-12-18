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
)
from sqlalchemy.orm import relationship
from app.database import Base
from app.models.auth import utcnow


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(64), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_name = Column(String(255), nullable=False)
    company_name = Column(String(255), nullable=True)
    customer_email = Column(String(255), nullable=False, index=True)
    customer_phone = Column(String(32), nullable=False)

    fulfillment_type = Column(String(32), default="delivery", nullable=False)  # delivery | branch_pickup
    pickup_branch = Column(String(128), nullable=True)
    shipping_method_code = Column(String(64), nullable=True)
    shipping_address = Column(JSON, nullable=True)
    billing_address = Column(JSON, nullable=True)
    delivery_instructions = Column(Text, nullable=True)

    status = Column(String(48), default="order_received", nullable=False, index=True)
    payment_status = Column(String(32), default="pending", nullable=False, index=True)
    payment_method = Column(String(32), default="online", nullable=False)  # online | bank_transfer | cod | quotation
    artwork_approved = Column(Boolean, default=False, nullable=False)

    currency = Column(String(8), default="AED", nullable=False)
    subtotal = Column(Numeric(12, 2), default=0, nullable=False)
    printing_total = Column(Numeric(12, 2), default=0, nullable=False)
    packaging_total = Column(Numeric(12, 2), default=0, nullable=False)
    discount_total = Column(Numeric(12, 2), default=0, nullable=False)
    shipping_total = Column(Numeric(12, 2), default=0, nullable=False)
    vat_total = Column(Numeric(12, 2), default=0, nullable=False)
    grand_total = Column(Numeric(12, 2), default=0, nullable=False)
    coupon_code = Column(String(64), nullable=True)

    internal_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")
    production_jobs = relationship("ProductionJob", back_populates="order", cascade="all, delete-orphan")
    shipments = relationship("Shipment", back_populates="order", cascade="all, delete-orphan")
    invoice = relationship("Invoice", back_populates="order", uselist=False, cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    product_name = Column(String(255), nullable=False)
    product_sku = Column(String(64), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(10, 2), nullable=False)
    printing_cost = Column(Numeric(10, 2), default=0, nullable=False)
    packaging_cost = Column(Numeric(10, 2), default=0, nullable=False)
    line_total = Column(Numeric(12, 2), nullable=False)

    order = relationship("Order", back_populates="items")
    customization = relationship("OrderCustomization", back_populates="order_item", uselist=False, cascade="all, delete-orphan")


class OrderCustomization(Base):
    __tablename__ = "order_customizations"

    id = Column(Integer, primary_key=True, index=True)
    order_item_id = Column(Integer, ForeignKey("order_items.id", ondelete="CASCADE"), unique=True, nullable=False)
    selected_color = Column(String(64), nullable=True)
    selected_size = Column(String(64), nullable=True)
    printing_method = Column(String(64), nullable=True)
    print_colors = Column(Integer, default=1, nullable=False)
    print_sides = Column(Integer, default=1, nullable=False)
    packaging_option = Column(String(64), nullable=True)
    finishing_option = Column(String(64), nullable=True)
    design_id = Column(Integer, ForeignKey("designs.id", ondelete="SET NULL"), nullable=True)
    artwork_file_id = Column(Integer, ForeignKey("artwork_files.id", ondelete="SET NULL"), nullable=True)
    artwork_url = Column(String(500), nullable=True)
    preview_url = Column(String(500), nullable=True)
    customer_approved_artwork = Column(Boolean, default=False, nullable=False)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)

    order_item = relationship("OrderItem", back_populates="customization")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(32), nullable=False)  # stripe | telr | paytabs | offline
    provider_reference = Column(String(255), nullable=True, index=True)
    amount = Column(Numeric(12, 2), nullable=False)
    currency = Column(String(8), default="AED", nullable=False)
    status = Column(String(32), default="pending", nullable=False, index=True)  # pending | authorized | paid | failed | refunded | partially_refunded
    checkout_url = Column(String(1000), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    order = relationship("Order", back_populates="payments")
    transactions = relationship("PaymentTransaction", back_populates="payment", cascade="all, delete-orphan")


class PaymentTransaction(Base):
    __tablename__ = "payment_transactions"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("payments.id", ondelete="CASCADE"), nullable=False, index=True)
    event_id = Column(String(255), unique=True, nullable=True, index=True)  # idempotency key for webhooks
    event_type = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False)
    raw_payload = Column(JSON, nullable=True)
    verified = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    payment = relationship("Payment", back_populates="transactions")


class Quotation(Base):
    __tablename__ = "quotations"

    id = Column(Integer, primary_key=True, index=True)
    quote_number = Column(String(64), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    full_name = Column(String(255), nullable=False)
    company_name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=False, index=True)
    phone = Column(String(32), nullable=False)
    emirate = Column(String(64), nullable=True)
    status = Column(String(32), default="pending", nullable=False, index=True)  # pending | reviewed | sent | approved | converted | rejected
    quoted_subtotal = Column(Numeric(12, 2), nullable=True)
    quoted_vat = Column(Numeric(12, 2), nullable=True)
    quoted_total = Column(Numeric(12, 2), nullable=True)
    valid_until = Column(DateTime(timezone=True), nullable=True)
    customer_notes = Column(Text, nullable=True)
    admin_notes = Column(Text, nullable=True)
    converted_order_id = Column(Integer, ForeignKey("orders.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    items = relationship("QuotationItem", back_populates="quotation", cascade="all, delete-orphan")


class QuotationItem(Base):
    __tablename__ = "quotation_items"

    id = Column(Integer, primary_key=True, index=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    product_name = Column(String(255), nullable=False)
    quantity = Column(Integer, nullable=False)
    printing_method = Column(String(64), nullable=True)
    specifications = Column(JSON, nullable=True)
    artwork_file_id = Column(Integer, ForeignKey("artwork_files.id", ondelete="SET NULL"), nullable=True)
    quoted_unit_price = Column(Numeric(10, 2), nullable=True)

    quotation = relationship("Quotation", back_populates="items")


class ProductionJob(Base):
    __tablename__ = "production_jobs"

    id = Column(Integer, primary_key=True, index=True)
    job_number = Column(String(64), unique=True, nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_staff = Column(String(160), nullable=True)
    printing_method = Column(String(64), nullable=True)
    stage = Column(String(48), default="artwork_review", nullable=False, index=True)
    deadline = Column(DateTime(timezone=True), nullable=True)
    rejected_qty = Column(Integer, default=0, nullable=False)
    wastage_qty = Column(Integer, default=0, nullable=False)
    qc_passed = Column(Boolean, default=False, nullable=False)
    qc_notes = Column(Text, nullable=True)
    production_images = Column(JSON, default=list, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    order = relationship("Order", back_populates="production_jobs")
    updates = relationship("ProductionUpdate", back_populates="job", cascade="all, delete-orphan", order_by="ProductionUpdate.created_at")


class ProductionUpdate(Base):
    __tablename__ = "production_updates"

    id = Column(Integer, primary_key=True, index=True)
    production_job_id = Column(Integer, ForeignKey("production_jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    stage = Column(String(48), nullable=False)
    updated_by = Column(String(160), nullable=True)
    notes = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    job = relationship("ProductionJob", back_populates="updates")


class Shipment(Base):
    __tablename__ = "shipments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    carrier = Column(String(128), default="EVA UAE Fleet", nullable=False)
    tracking_number = Column(String(128), nullable=True, index=True)
    status = Column(String(32), default="preparing", nullable=False)  # preparing | dispatched | in_transit | delivered | ready_for_pickup | picked_up
    dispatched_at = Column(DateTime(timezone=True), nullable=True)
    delivered_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    order = relationship("Order", back_populates="shipments")


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(64), unique=True, nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    subtotal = Column(Numeric(12, 2), nullable=False)
    vat_amount = Column(Numeric(12, 2), nullable=False)
    total_amount = Column(Numeric(12, 2), nullable=False)
    currency = Column(String(8), default="AED", nullable=False)
    issued_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    order = relationship("Order", back_populates="invoice")


class EmailNotification(Base):
    __tablename__ = "email_notifications"

    id = Column(Integer, primary_key=True, index=True)
    channel = Column(String(32), default="customer", nullable=False)  # customer | internal | admin
    event_type = Column(String(64), nullable=False, index=True)
    recipient_email = Column(String(255), nullable=False, index=True)
    subject = Column(String(255), nullable=False)
    body_text = Column(Text, nullable=False)
    status = Column(String(32), default="queued", nullable=False)  # queued | sent | failed | logged_dev
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
