# EVA Signage E-Commerce — Security Audit & Test Report

## Security Controls Implemented
- **Authentication & Passwords**: `bcrypt` password hashing + signed HS256 JWT tokens + Role-Based Access Control (`require_admin`) protecting all `/api/admin/*` endpoints.
- **Server-Side Pricing**: Cart totals, bulk tiers, printing fees, packaging, UAE emirate delivery, coupon discounts, and 5% UAE VAT are strictly computed by `backend/app/services/pricing.py`. Frontend totals are ignored.
- **Payment Security**: No card details are stored. Payment confirmation requires HMAC-SHA256 webhook signature verification (`X-Webhook-Signature`) and idempotent `event_id` deduplication. Sandbox completion is disabled outside `PAYMENT_MODE=sandbox`.
- **Upload Security**: Strict MIME allowlist (`image/png`, `image/jpeg`, `image/svg+xml`, `application/pdf`), 25MB cap, PDF `%PDF` signature check, Pillow image verification, and SVG `<script>` tag blocking.
- **Production Safety Gate**: `backend/app/services/production.py` blocks moving any custom order to manufacturing until payment is confirmed/approved and customer artwork approval is recorded.
- **Audit Logging & Rate Limiting**: Sliding-window rate limiter on checkout/quote/contact endpoints + `audit_logs` table tracking user/admin mutations.

## Automated Verification Results
- **Backend E2E Suite (`pytest -v backend/tests/test_e2e_ecommerce.py`)**: **4/4 PASSED (100%)**
  - `test_01_browse_search_filter_and_pricing`: Verified 8 categories, search/filter, MOQ enforcement, and AED tiered bulk pricing.
  - `test_02_artwork_upload_validation_and_designer`: Verified `.exe` rejection, SVG XSS blocking, high-res PNG readiness check, and separate design + artwork persistence.
  - `test_03_full_customer_to_payment_to_production_journey`: Verified cart, coupon `EVA10`, UAE phone validation, checkout, invalid webhook rejection (401), signed webhook confirmation, duplicate webhook idempotency, unauthorized admin rejection (401), pre-approval production block (400), customer artwork approval, full 12-stage production pipeline to `delivered`, UAE VAT invoice, and email logging.
  - `test_04_bulk_quotation_and_sitemap`: Verified bulk quotation submission and XML sitemap generation.
- **Frontend Production Build (`npm.cmd run build`)**: **PASSED (0 TypeScript errors, Vite bundle built cleanly)**.
