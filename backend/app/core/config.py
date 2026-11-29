from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore")

    app_name: str = "AUDIRE"
    database_url: str = "postgresql+psycopg://audire:audire_local@db:5432/audire"
    demo_mode: bool = True
    seed_demo: bool = True
    db_wait_seconds: int = Field(default=60, ge=1, le=300)
    # Extraction requires explicit Gemini selection; other adapters remain placeholders.
    extraction_provider: str = "local"
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-2.5-flash"
    sarvam_api_key: SecretStr | None = None
    sarvam_timeout_seconds: int = Field(default=6, ge=1, le=8)
    sarvam_speech_model: str = "bulbul:v3"
    sarvam_speaker: str = "shubh"
    audio_storage_path: str = "/var/lib/audire/audio"
    ai_api_key: SecretStr | None = None
    translation_api_key: SecretStr | None = None
    speech_api_key: SecretStr | None = None
    pilot_enabled: bool = False
    pilot_access_token: SecretStr | None = None
    live_calling_enabled: bool = False
    live_onboarding_confirmed: bool = False
    telephony_provider: str = "simulation"
    twilio_account_sid: str | None = None
    twilio_auth_token: SecretStr | None = None
    twilio_voice_number: str | None = None
    public_base_url: str | None = None
    live_allowed_numbers: str = ""
    live_start_hour: int = Field(default=9, ge=0, le=23)
    live_end_hour: int = Field(default=18, ge=1, le=24)
    delivery_max_attempts: int = Field(default=3, ge=1, le=3)
    delivery_retry_seconds: int = Field(default=60, ge=30, le=3600)
    simulation_ring_seconds: int = Field(default=60, ge=30, le=300)
    telephony_account_id: str | None = None
    telephony_auth_token: SecretStr | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
