from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parent.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "EVA Signage E-Commerce API"
    BASE_URL: str = "http://localhost:8000"
    FRONTEND_URL: str = "http://localhost:5173"
    SHOP_PUBLIC_URL: str = "https://evasignage.ae/shop"

    SECRET_KEY: str = "eva-signage-dev-secret-key-change-in-production-2026"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,https://evasignage.ae"

    DATABASE_URL: str = f"sqlite:///{(Path(__file__).resolve().parent.parent / 'eva_ecommerce.db').as_posix()}"

    CURRENCY: str = "AED"
    UAE_VAT_RATE: float = 0.05

    PAYMENT_PROVIDER: str = "stripe"
    PAYMENT_MODE: str = "sandbox"
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = "whsec_test_local_eva_secret"
    TELR_STORE_ID: str = ""
    TELR_AUTH_KEY: str = ""
    TELR_WEBHOOK_SECRET: str = "telr_test_local_eva_secret"
    PAYTABS_PROFILE_ID: str = ""
    PAYTABS_SERVER_KEY: str = ""
    PAYTABS_REGION: str = "ARE"

    EVA_WHATSAPP_NUMBER: str = "+971508456400"
    EVA_SUPPORT_EMAIL: str = "info@evasignage.ae"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_CUSTOMER: str = "orders@evasignage.ae"
    SMTP_FROM_INTERNAL: str = "production@evasignage.ae"
    ADMIN_ALERT_EMAIL: str = "info@evasignage.ae"

    UPLOAD_DIR: str = str((Path(__file__).resolve().parent.parent / "uploads").resolve())
    MAX_UPLOAD_MB: int = 25

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
