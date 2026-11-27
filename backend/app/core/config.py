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
    ai_api_key: SecretStr | None = None
    translation_api_key: SecretStr | None = None
    speech_api_key: SecretStr | None = None
    telephony_account_id: str | None = None
    telephony_auth_token: SecretStr | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
