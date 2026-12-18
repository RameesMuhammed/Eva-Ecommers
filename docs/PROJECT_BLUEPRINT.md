# EVA Signage E-Commerce Platform — Initial Audit & Project Blueprint

## 1. Initial Workspace Audit

| Area | Audit Finding |
|---|---|
| Workspace Path | `e:\eva ecommerce` (0 existing files at start — greenfield build designed to integrate at `https://evasignage.ae/shop/`) |
| Verified Business Identity | **EVA Signage / EVA Advertising & Printing (UAE)** — Official Email: `info@evasignage.ae`, WhatsApp (All Branches): `+971 50 845 6400` |
| Verified Branches | **Ras Al Khaimah Flagship Hub**: EVA Advertising (Opposite Immigration, Al Nakheel, RAK, `+971 7 223 9044`), EVA Stamps & Printing (Al Nakheel, RAK, `+971 7 244 6657`); **Dubai Branch**: EVA Advertising – Dubai (39th Street, Al Karama, Dubai, UAE) |
| Existing Website Preservation | Main marketing/service pages at `https://evasignage.ae/` remain untouched; store mounts cleanly under `/shop/*` and admin under `/admin/*`, with top-bar navigation linking back to EVA Signage main services. |
| Frontend Stack | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + React Router v7 + Lucide icons |
| Backend Stack | Python 3.12 + FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2 + JWT Auth (`passlib/bcrypt` + `python-jose`) |
| Database | SQLite (development/testing) with PostgreSQL-compatible normalized relational schema (34 entities) |
| Payment Abstraction | Unified `PaymentGateway` interface supporting **Stripe** (default sandbox), **Telr**, and **PayTabs** with HMAC/signature webhook verification and idempotent callback processing |
| Localization | Bilingual English (`en`, LTR) & Arabic (`ar`, RTL) with UAE AED currency formatting and 5% UAE VAT calculation |

## 2. Core Architecture

- **Frontend (`src/`)**: Responsive storefront (`/shop`), catalog, category & product detail pages, interactive Canvas/SVG Custom Product Designer (`/shop/customize/:productId`), artwork upload with print-readiness checks, bulk quotation builder (`/shop/request-quote`), persistent guest/customer cart, UAE 7-emirate checkout, order confirmation & tracking, customer account portal, policy/info pages, and full Admin & Production Management dashboard (`/admin/*`).
- **Backend (`backend/app/`)**: Modular FastAPI application with `config`, `models`, `schemas`, `services` (Pricing Engine, Payment Abstraction, Email Notification Outbox, Production Workflow State Machine, Artwork Validation), `security` (JWT, RBAC, rate limiting, MIME/size checks), and `api` routers.
- **Business Rules Enforced**:
  1. Server-side pricing engine calculates every cart total, bulk tier, printing cost, packaging, delivery, discount, and 5% VAT — frontend prices are never trusted.
  2. Configurable admin catalog: all products, variants, prices, MOQs, stock/made-to-order flags, and printing methods are managed in the database.
  3. Original uploaded artwork is stored separately from generated design previews, with explicit artwork approval gates before manufacturing.
  4. Production workflow requires payment/approval + artwork approval before advancing to `production_queue`.
  5. Verified EVA contact & branch details only — no invented addresses, fake reviews, or fake sales counters.
