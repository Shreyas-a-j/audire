import pytest

from app.core.config import Settings
from app.core.errors import ServiceError
from app.providers.demo import get_providers


def test_demo_is_default_and_keys_are_optional(monkeypatch, tmp_path):
    for key in (
        "DEMO_MODE",
        "SEED_DEMO",
        "AI_API_KEY",
        "TRANSLATION_API_KEY",
        "SPEECH_API_KEY",
        "TELEPHONY_ACCOUNT_ID",
        "TELEPHONY_AUTH_TOKEN",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.chdir(tmp_path)
    (tmp_path / ".env").write_text("DEMO_MODE=false")
    settings = Settings()
    assert settings.demo_mode and settings.seed_demo
    assert settings.ai_api_key is None
    assert settings.telephony_auth_token is None


def test_demo_providers_are_explicit_placeholders():
    providers = get_providers(Settings(demo_mode=True))
    extraction = providers.extraction.extract("Meeting tomorrow", "en")
    assert extraction.requires_review and extraction.fields == {}
    translation = providers.translation.translate("Meeting tomorrow", "en", "hi")
    assert translation.is_demo and "untranslated" in translation.text
    asset = providers.speech.synthesize(translation.text, "hi")
    assert asset.uri.startswith("demo://audio/") and asset.is_demo
    receipt = providers.telephony.place_call("demo:parent-001", asset.uri)
    assert receipt.is_demo and receipt.status == "queued"


def test_demo_telephony_rejects_dialable_targets():
    provider = get_providers(Settings(demo_mode=True)).telephony
    with pytest.raises(ServiceError, match="non-dialable"):
        provider.place_call("+00000000000", "demo://audio/hi/sample")


def test_credentials_cannot_enable_live_providers():
    with pytest.raises(ServiceError, match="not implemented"):
        get_providers(Settings(demo_mode=False, ai_api_key="unused", telephony_auth_token="unused"))
