# EVA Signage E-Commerce — REST API Documentation

Interactive OpenAPI / Swagger UI is available at `/docs` when running the FastAPI backend.

## Public Storefront APIs
- `GET /api/health` — Service & payment gateway mode health check
- `GET /api/categories` — Active bilingual categories with product counts
- `GET /api/printing-methods` — Configurable printing methods & fees
- `GET /api/shipping-methods` — UAE 7-emirate shipping & RAK/Dubai branch pickup methods
- `GET /api/products` — Search, category filter, price filter, sort, pagination
- `GET /api/products/{id_or_slug}` — Full product detail, images, attributes, pricing tiers, related products
- `GET /api/products/{id}/pricing` — Server-side Smart Quantity Pricing calculation (AED)
- `POST /api/artwork/upload` — Secure PNG/JPG/SVG/PDF upload with resolution & XSS checks
- `POST /api/designs` & `GET /api/designs/{id}` — Save/fetch custom product designer layouts & previews
- `GET /api/cart`, `POST /api/cart`, `PATCH /api/cart/items/{id}`, `DELETE /api/cart/items/{id}`, `POST /api/cart/coupon`
- `POST /api/checkout` / `POST /api/orders` — Transaction-safe order or quotation creation
- `GET /api/orders/track/{order_number}`, `POST /api/orders/{order_number}/approve-artwork`, `GET /api/orders/{order_number}/invoice`
- `POST /api/payments/webhook/{provider}` — HMAC-verified, idempotent payment webhook (`stripe`, `telr`, `paytabs`)
- `POST /api/quotes` & `POST /api/contact`

## Customer Account APIs (Bearer JWT)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/forgot-password`
- `GET /PUT /api/customer/profile`
- `GET /POST /DELETE /api/customer/addresses`
- `GET /api/customer/orders`, `GET /api/customer/quotations`, `GET /api/customer/designs`
- `GET /POST /DELETE /api/customer/wishlist`

## Admin & Production APIs (Admin RBAC Required)
- `GET /api/admin/dashboard`, `GET /api/admin/reports`
- `GET /POST /PUT /DELETE /api/admin/products`
- `GET /api/admin/orders`, `PATCH /api/admin/orders/{id}/status`
- `GET /api/admin/quotations`, `POST /api/admin/quotations/{id}/approve`
- `GET /POST /PATCH /api/admin/production`
- `GET /api/admin/artwork`, `GET /api/admin/customers`, `GET /POST /api/admin/coupons`, `GET /api/admin/emails`, `GET /api/admin/audit-logs`
