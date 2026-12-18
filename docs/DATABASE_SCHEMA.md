# EVA Signage E-Commerce — Database Schema

The normalized relational schema (`backend/app/models/`) uses SQLAlchemy 2.0 + Alembic migrations and supports SQLite (local development/testing) and PostgreSQL (production).

## Entity Groups (34 Tables)

1. **Identity & RBAC (`app/models/auth.py`)**: `roles`, `permissions`, `role_permissions`, `users`, `customers`, `customer_addresses`, `audit_logs`
2. **Configurable Catalog & Pricing (`app/models/catalog.py`)**: `categories`, `printing_methods`, `products`, `product_images`, `product_variants`, `product_attributes`, `product_options`, `product_pricing_rules`, `inventory`
3. **Customization & Cart (`app/models/commerce.py`)**: `artwork_files`, `designs`, `carts`, `cart_items`, `wishlists`, `coupons`, `discounts`, `shipping_methods`
4. **Orders, Payments & Production (`app/models/orders.py`)**: `orders`, `order_items`, `order_customizations`, `payments`, `payment_transactions`, `quotations`, `quotation_items`, `production_jobs`, `production_updates`, `shipments`, `invoices`, `email_notifications`

## Key Integrity Controls
- Foreign keys with cascading or `SET NULL` delete behavior.
- Unique constraints on `users.email`, `products.sku`, `products.slug`, `orders.order_number`, `payment_transactions.event_id` (webhook idempotency), and `invoices.invoice_number`.
- Original `artwork_files` are stored separately from `designs.preview_image_url`.
