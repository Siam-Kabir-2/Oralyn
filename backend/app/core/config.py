"""Server-only configuration. No secret is embedded in the mobile client here."""

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv


BACKEND_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_WEB_ORIGIN = "http://127.0.0.1:8081"


@dataclass(frozen=True)
class Settings:
    model_dir: Path
    clerk_issuer: str = ""
    clerk_authorized_parties: tuple[str, ...] = ()
    clerk_audience: str | None = None
    clerk_secret_key: str = ""
    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_secret_key: str = ""
    supabase_storage_bucket: str = "screening-images"
    supabase_timeout_seconds: float = 15.0
    max_image_bytes: int = 10 * 1024 * 1024
    # Flutter's picker caps each side at 1600 px; allow larger API clients
    # while bounding the original-size Grad-CAM overlay allocations.
    max_image_pixels: int = 4_000_000
    max_request_overhead: int = 64 * 1024
    web_origins: tuple[str, ...] = (DEFAULT_WEB_ORIGIN,)
    sandbox_store_id: str = ""
    sandbox_store_secret: str = ""
    sandbox_callback_origin: str = ""
    sandbox_patient_origin: str = ""
    admin_totp_key: str = field(default="", repr=False)
    api_root_path: str = ""
    lazy_screening: bool = False
    model_storage_bucket: str = ""
    upload_ticket_key: str = field(default="", repr=False)
    screening_metrics: bool = False

    def __post_init__(self) -> None:
        if "*" in self.web_origins:
            raise ValueError("ORALYN_WEB_ORIGINS must contain explicit browser origins")
        if self.api_root_path not in ("", "/api"):
            raise ValueError("ORALYN_API_ROOT_PATH must be empty or /api")
        if self.upload_ticket_key and len(self.upload_ticket_key.encode("utf-8")) < 32:
            raise ValueError("ORALYN_UPLOAD_TICKET_KEY requires at least 32 bytes")

    @property
    def max_request_bytes(self) -> int:
        return self.max_image_bytes + self.max_request_overhead

    @classmethod
    def from_environment(cls) -> "Settings":
        env_file = os.getenv("ORALYN_ENV_FILE")
        load_dotenv(env_file if env_file else BACKEND_ROOT / ".env")
        model_dir = Path(os.getenv("ORALYN_MODEL_DIR") or BACKEND_ROOT / "models")
        web_origins = os.getenv("ORALYN_WEB_ORIGINS", DEFAULT_WEB_ORIGIN)
        return cls(
            model_dir=model_dir.resolve(),
            clerk_issuer=os.getenv("CLERK_ISSUER", "").rstrip("/"),
            clerk_authorized_parties=tuple(
                party.strip()
                for party in os.getenv("CLERK_AUTHORIZED_PARTIES", "").split(",")
                if party.strip()
            ),
            clerk_audience=os.getenv("CLERK_AUDIENCE") or None,
            clerk_secret_key=os.getenv("CLERK_SECRET_KEY", ""),
            supabase_url=os.getenv("SUPABASE_URL", "").rstrip("/"),
            supabase_publishable_key=os.getenv(
                "SUPABASE_PUBLISHABLE_KEY", ""
            ),
            supabase_secret_key=os.getenv("SUPABASE_SECRET_KEY", ""),
            supabase_storage_bucket=os.getenv(
                "SUPABASE_STORAGE_BUCKET", "screening-images"
            ),
            web_origins=tuple(
                origin.strip().rstrip("/")
                for origin in web_origins.split(",")
                if origin.strip()
            ),
            sandbox_store_id=os.getenv("ORALYN_SSLCOMMERZ_SANDBOX_STORE_ID", ""),
            sandbox_store_secret=os.getenv("ORALYN_SSLCOMMERZ_SANDBOX_STORE_PASSWORD", ""),
            sandbox_callback_origin=os.getenv("ORALYN_PAYMENT_CALLBACK_ORIGIN", ""),
            sandbox_patient_origin=os.getenv("ORALYN_PAYMENT_PATIENT_ORIGIN", ""),
            admin_totp_key=os.getenv("ORALYN_ADMIN_TOTP_KEY", ""),
            api_root_path=os.getenv("ORALYN_API_ROOT_PATH", ""),
            lazy_screening=os.getenv("ORALYN_LAZY_SCREENING") == "1",
            model_storage_bucket=os.getenv("ORALYN_MODEL_STORAGE_BUCKET", ""),
            upload_ticket_key=os.getenv("ORALYN_UPLOAD_TICKET_KEY", ""),
            screening_metrics=os.getenv("ORALYN_SCREENING_METRICS") == "1",
        )

    @property
    def persistence_configured(self) -> bool:
        return bool(
            self.supabase_url
            and self.supabase_publishable_key
            and self.supabase_secret_key
        )
