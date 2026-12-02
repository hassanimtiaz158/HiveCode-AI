from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# This file lives at backend/app/core/config.py
_BACKEND_DIR = Path(__file__).resolve().parents[2]
_REPO_ROOT = _BACKEND_DIR.parent


class Settings(BaseSettings):
    # Absolute paths, so .env is found no matter which folder you run from.
    # If both files exist, backend/.env overrides the repo-root .env.
    model_config = SettingsConfigDict(
        env_file=(_REPO_ROOT / ".env", _BACKEND_DIR / ".env"),
        extra="ignore",
    )

    # Application
    env: str = "dev"  # dev | staging | production | test

    # Database
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres"
    test_database_url: str = ""

    # JWT & sessions
    jwt_secret: str = ""
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 7
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    cookie_secure: bool = False
    cors_origins: list[str] = ["http://localhost:5173"]

    # Brevo email
    brevo_api_key: str = ""
    brevo_sender_email: str = ""
    brevo_sender_name: str = "Hivecode Ai"

    # OTP
    otp_ttl_seconds: int = 60
    otp_max_attempts: int = 5

    # ElevenLabs Speech-to-Text
    elevenlabs_api_key: str = ""
    elevenlabs_stt_model_id: str = "scribe_v1"

    # LLM Configuration (Zero-code switch: Qwen in Dev <-> Claude in Prod)
    llm_api_key: str = ""
    anthropic_api_key: str = ""
    qwen_api_key: str = ""
    llm_model: str = ""
    llm_base_url: str = "https://openrouter.ai/api/v1"
    groq_api_key: str = ""

    # E2B Sandbox Execution (Phase 6)
    sandbox_provider: str = "e2b"  # e2b | mock
    e2b_api_key: str = ""
    e2b_template: str = ""
    sandbox_timeout_seconds: int = 300
    
    @model_validator(mode="after")
    def _validate_production(self):
        if self.env in ("staging", "production"):
            if len(self.jwt_secret) < 32:
                raise ValueError("JWT_SECRET must be a random value of 32+ chars in staging/production")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be True in staging/production")
            if not self.brevo_api_key or not self.brevo_sender_email:
                raise ValueError("BREVO_API_KEY and BREVO_SENDER_EMAIL are required in staging/production")
        return self


settings = Settings()