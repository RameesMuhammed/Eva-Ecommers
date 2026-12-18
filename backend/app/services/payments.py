import hashlib
import hmac
import json
import uuid
from abc import ABC, abstractmethod
from decimal import Decimal
from typing import Optional

from app.config import get_settings

settings = get_settings()


class PaymentGateway(ABC):
    provider_name: str

    @abstractmethod
    def create_checkout_session(
        self,
        order_number: str,
        amount: Decimal,
        currency: str,
        customer_email: str,
        return_url: str,
        cancel_url: str,
    ) -> dict:
        raise NotImplementedError

    @abstractmethod
    def verify_webhook_signature(self, payload_bytes: bytes, signature_header: Optional[str]) -> bool:
        raise NotImplementedError


class StripeGateway(PaymentGateway):
    provider_name = "stripe"

    def create_checkout_session(
        self,
        order_number: str,
        amount: Decimal,
        currency: str,
        customer_email: str,
        return_url: str,
        cancel_url: str,
    ) -> dict:
        ref = f"cs_test_eva_{uuid.uuid4().hex[:18]}"
        # In sandbox mode without live Stripe key, route to our local sandbox gateway simulator page
        # that requires a signed server-side webhook callback to confirm payment.
        checkout_url = (
            f"/shop/payment-sandbox"
            f"?provider=stripe&ref={ref}&order={order_number}&amount={amount}&currency={currency}"
        )
        return {
            "provider": self.provider_name,
            "provider_reference": ref,
            "checkout_url": checkout_url,
            "mode": settings.PAYMENT_MODE,
        }

    def verify_webhook_signature(self, payload_bytes: bytes, signature_header: Optional[str]) -> bool:
        if not signature_header:
            return False
        secret = settings.STRIPE_WEBHOOK_SECRET.encode("utf-8")
        expected = hmac.new(secret, payload_bytes, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature_header.strip())


class TelrGateway(PaymentGateway):
    provider_name = "telr"

    def create_checkout_session(
        self,
        order_number: str,
        amount: Decimal,
        currency: str,
        customer_email: str,
        return_url: str,
        cancel_url: str,
    ) -> dict:
        ref = f"telr_eva_{uuid.uuid4().hex[:16]}"
        checkout_url = (
            f"/shop/payment-sandbox"
            f"?provider=telr&ref={ref}&order={order_number}&amount={amount}&currency={currency}"
        )
        return {
            "provider": self.provider_name,
            "provider_reference": ref,
            "checkout_url": checkout_url,
            "mode": settings.PAYMENT_MODE,
        }

    def verify_webhook_signature(self, payload_bytes: bytes, signature_header: Optional[str]) -> bool:
        if not signature_header:
            return False
        secret = settings.TELR_WEBHOOK_SECRET.encode("utf-8")
        expected = hmac.new(secret, payload_bytes, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature_header.strip())


class PayTabsGateway(PaymentGateway):
    provider_name = "paytabs"

    def create_checkout_session(
        self,
        order_number: str,
        amount: Decimal,
        currency: str,
        customer_email: str,
        return_url: str,
        cancel_url: str,
    ) -> dict:
        ref = f"pt_are_eva_{uuid.uuid4().hex[:16]}"
        checkout_url = (
            f"/shop/payment-sandbox"
            f"?provider=paytabs&ref={ref}&order={order_number}&amount={amount}&currency={currency}"
        )
        return {
            "provider": self.provider_name,
            "provider_reference": ref,
            "checkout_url": checkout_url,
            "mode": settings.PAYMENT_MODE,
        }

    def verify_webhook_signature(self, payload_bytes: bytes, signature_header: Optional[str]) -> bool:
        if not signature_header:
            return False
        secret = (settings.PAYTABS_SERVER_KEY or "paytabs_test_local_eva_secret").encode("utf-8")
        expected = hmac.new(secret, payload_bytes, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature_header.strip())


def get_payment_gateway(provider: Optional[str] = None) -> PaymentGateway:
    selected = (provider or settings.PAYMENT_PROVIDER or "stripe").lower()
    if selected == "telr":
        return TelrGateway()
    if selected == "paytabs":
        return PayTabsGateway()
    return StripeGateway()


def sign_sandbox_webhook_payload(provider: str, payload: dict) -> tuple[bytes, str]:
    """Utility used exclusively by sandbox test harness & sandbox UI endpoint."""
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    p = provider.lower()
    if p == "telr":
        secret = settings.TELR_WEBHOOK_SECRET
    elif p == "paytabs":
        secret = settings.PAYTABS_SERVER_KEY or "paytabs_test_local_eva_secret"
    else:
        secret = settings.STRIPE_WEBHOOK_SECRET
    sig = hmac.new(secret.encode("utf-8"), raw, hashlib.sha256).hexdigest()
    return raw, sig
