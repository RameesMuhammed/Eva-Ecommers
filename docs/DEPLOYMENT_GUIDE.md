# EVA Signage E-Commerce — Deployment & Operations Guide

## 1. Local Development

### Backend (FastAPI)
```powershell
cd "e:\eva ecommerce\backend"
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
Default seeded admin credentials (change immediately in production):
- Email: `admin@evasignage.ae`
- Password: `EvaAdmin@2026`

### Frontend (React + Vite)
```powershell
cd "e:\eva ecommerce"
npm.cmd run dev
```
Open `http://localhost:5173/shop` (Vite proxies `/api` and `/uploads` to `http://127.0.0.1:8000`).

## 2. Production Deployment Checklist (`https://evasignage.ae/shop/`)

1. Copy `backend/.env.example` to `backend/.env` and configure:
   - Strong `SECRET_KEY`
   - PostgreSQL `DATABASE_URL`
   - `PAYMENT_MODE=production` and live credentials for `stripe`, `telr`, or `paytabs` (this automatically disables `/api/payments/sandbox/complete`)
   - Verified EVA SMTP settings (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`) and test delivery
2. Run `npm.cmd run build` and serve `dist/` under `/shop` (Nginx reverse proxy `/api` and `/uploads` to FastAPI/Gunicorn/Uvicorn while preserving all existing `evasignage.ae` pages).
3. Configure HTTPS/TLS and daily automated PostgreSQL + `/uploads` backups.
