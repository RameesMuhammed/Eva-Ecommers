import io
import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

# Use isolated test SQLite DB
TEST_DB = Path(__file__).resolve().parent / "test_eva.db"
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["PAYMENT_MODE"] = "sandbox"

from app.main import app  # noqa: E402
from app.services.payments import sign_sandbox_webhook_payload  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    if TEST_DB.exists():
        try:
            TEST_DB.unlink()
        except OSError:
            pass


def _make_png_bytes(width: int = 800, height: int = 800) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color=(24, 24, 27)).save(buf, format="PNG")
    return buf.getvalue()


def test_01_browse_search_filter_and_pricing(client: TestClient):
    cats = client.get("/api/categories")
    assert cats.status_code == 200
    assert len(cats.json()) == 8

    prods = client.get("/api/products?search=mug&category=customized-mugs-drinkware")
    assert prods.status_code == 200
    items = prods.json()["items"]
    assert len(items) >= 1
    mug = items[0]

    # Invalid quantity below MOQ must fail
    bad_qty = client.get(f"/api/products/{mug['id']}/pricing?quantity=1")
    assert bad_qty.status_code == 400

    # Valid tiered pricing (250 units cheaper per unit than 25 units)
    p25 = client.get(f"/api/products/{mug['id']}/pricing?quantity=25&printing_method=sublimation").json()
    p250 = client.get(f"/api/products/{mug['id']}/pricing?quantity=250&printing_method=sublimation").json()
    assert p250["base_unit_price"] < p25["base_unit_price"]
    assert p250["currency"] == "AED"


def test_02_artwork_upload_validation_and_designer(client: TestClient):
    # Invalid MIME file must be rejected
    bad = client.post(
        "/api/artwork/upload",
        files={"file": ("malware.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert bad.status_code == 400

    # SVG with script tag must be blocked (XSS protection)
    xss_svg = client.post(
        "/api/artwork/upload",
        files={"file": ("evil.svg", b"<svg><script>alert(1)</script></svg>", "image/svg+xml")},
    )
    assert xss_svg.status_code == 400

    # Valid high-res PNG artwork
    good = client.post(
        "/api/artwork/upload",
        files={"file": ("company-logo.png", _make_png_bytes(1000, 1000), "image/png")},
        headers={"X-Cart-Session": "test-session-1"},
    )
    assert good.status_code == 201
    art = good.json()
    assert art["print_readiness_status"] == "passed"

    # Save design linked to original artwork
    design = client.post(
        "/api/designs",
        json={
            "product_id": 1,
            "name": "Corporate Mug Front",
            "selected_color": "Pure White",
            "printing_method": "sublimation",
            "print_location": "front",
            "artwork_file_id": art["id"],
            "canvas_state": {"logoPos": {"x": 50, "y": 46}, "logoScale": 1.1},
        },
        headers={"X-Cart-Session": "test-session-1"},
    )
    assert design.status_code == 201
    assert design.json()["artwork_file_id"] == art["id"]


def test_03_full_customer_to_payment_to_production_journey(client: TestClient):
    session_hdr = {"X-Cart-Session": "e2e-journey-session"}

    # Upload artwork
    art = client.post(
        "/api/artwork/upload",
        files={"file": ("logo.png", _make_png_bytes(900, 900), "image/png")},
        headers=session_hdr,
    ).json()

    # Add to cart
    cart_res = client.post(
        "/api/cart",
        json={
            "product_id": 1,
            "quantity": 100,
            "selected_color": "Pure White",
            "selected_size": "330ml (11oz)",
            "printing_method": "sublimation",
            "print_sides": 2,
            "artwork_file_id": art["id"],
        },
        headers=session_hdr,
    )
    assert cart_res.status_code == 201
    cart = cart_res.json()
    assert cart["item_count"] == 1
    assert cart["totals"]["vat_total"] > 0

    # Apply valid coupon EVA10
    coupon_res = client.post("/api/cart/coupon", json={"coupon_code": "EVA10"}, headers=session_hdr)
    assert coupon_res.status_code == 200
    assert coupon_res.json()["totals"]["discount_total"] > 0

    # Invalid UAE phone must fail
    bad_phone = client.post(
        "/api/checkout",
        json={
            "full_name": "Ahmed Al Mansoori",
            "email": "ahmed@example.ae",
            "phone": "12345",
            "fulfillment_type": "delivery",
            "shipping_address": {"emirate": "Dubai", "area": "Business Bay"},
            "payment_method": "online",
            "payment_provider": "stripe",
        },
        headers=session_hdr,
    )
    assert bad_phone.status_code == 400

    # Valid checkout
    chk = client.post(
        "/api/checkout",
        json={
            "full_name": "Ahmed Al Mansoori",
            "company_name": "Emirates Corporate LLC",
            "email": "ahmed@example.ae",
            "phone": "+971 50 123 4567",
            "fulfillment_type": "delivery",
            "shipping_method_code": "uae_standard",
            "shipping_address": {"emirate": "Dubai", "area": "Business Bay", "building": "Bay Square 4"},
            "payment_method": "online",
            "payment_provider": "stripe",
        },
        headers=session_hdr,
    )
    assert chk.status_code == 201
    order_data = chk.json()
    order_number = order_data["order_number"]
    provider_ref = order_data["payment"]["provider_reference"]

    # Unauthorized webhook (invalid signature) must be rejected
    bad_wh = client.post(
        "/api/payments/webhook/stripe",
        content=json.dumps({"event_id": "evt_fake", "provider_reference": provider_ref, "status": "paid"}),
        headers={"X-Webhook-Signature": "invalid-sig"},
    )
    assert bad_wh.status_code == 401

    # Valid signed webhook
    wh_payload = {"event_id": "evt_e2e_paid_1", "provider_reference": provider_ref, "status": "paid"}
    raw_bytes, sig = sign_sandbox_webhook_payload("stripe", wh_payload)
    good_wh = client.post(
        "/api/payments/webhook/stripe",
        content=raw_bytes,
        headers={"X-Webhook-Signature": sig, "Content-Type": "application/json"},
    )
    assert good_wh.status_code == 200
    assert good_wh.json()["duplicate"] is False

    # Duplicate webhook callback must be idempotent
    dup_wh = client.post(
        "/api/payments/webhook/stripe",
        content=raw_bytes,
        headers={"X-Webhook-Signature": sig, "Content-Type": "application/json"},
    )
    assert dup_wh.status_code == 200
    assert dup_wh.json()["duplicate"] is True

    # Unauthorized admin request must be blocked
    unauth_admin = client.get("/api/admin/dashboard")
    assert unauth_admin.status_code == 401

    # Login as Admin
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@evasignage.ae", "password": "EvaAdmin@2026"},
    )
    assert admin_login.status_code == 200
    admin_hdr = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    # Verify order cannot enter production before artwork approval
    blocked_prod = client.post(
        "/api/admin/production",
        json={"order_id": order_data["order_id"], "assigned_staff": "RAK Studio"},
        headers=admin_hdr,
    )
    assert blocked_prod.status_code == 400

    # Customer approves artwork
    appr = client.post(f"/api/orders/{order_number}/approve-artwork")
    assert appr.status_code == 200
    assert appr.json()["artwork_approved"] is True

    # Now admin assigns production job and advances to delivered
    job = client.post(
        "/api/admin/production",
        json={"order_id": order_data["order_id"], "assigned_staff": "RAK Print Team", "printing_method": "sublimation"},
        headers=admin_hdr,
    )
    assert job.status_code == 201
    job_id = job.json()["id"]

    for stage in ["printing", "quality_control", "packaging", "shipped", "delivered"]:
        adv = client.patch(
            f"/api/admin/production/{job_id}",
            json={"stage": stage, "qc_passed": stage in ("packaging", "shipped", "delivered")},
            headers=admin_hdr,
        )
        assert adv.status_code == 200

    # Customer tracks delivered order & downloads UAE VAT invoice
    tracked = client.get(f"/api/orders/track/{order_number}")
    assert tracked.status_code == 200
    assert tracked.json()["status"] == "delivered"
    assert tracked.json()["payment_status"] == "paid"

    inv = client.get(f"/api/orders/{order_number}/invoice")
    assert inv.status_code == 200
    assert inv.json()["vat_total"] > 0

    # Verify email notifications were logged
    emails = client.get("/api/admin/emails", headers=admin_hdr)
    assert emails.status_code == 200
    assert len(emails.json()) >= 2


def test_04_bulk_quotation_and_sitemap(client: TestClient):
    q = client.post(
        "/api/quotes",
        json={
            "full_name": "Sara Al Hashimi",
            "company_name": "RAK Events",
            "email": "sara@rakevents.ae",
            "phone": "0508456400",
            "emirate": "Ras Al Khaimah",
            "items": [{"product_name": "Executive 4-in-1 Corporate Gift Box", "quantity": 500}],
        },
    )
    assert q.status_code == 201
    assert q.json()["quote_number"].startswith("EVA-Q-")

    sm = client.get("/shop/sitemap.xml")
    assert sm.status_code == 200
    assert "<urlset" in sm.text
