import hashlib
import uuid

from app.core.config import Settings
from app.core.errors import ServiceError
from app.providers.interfaces import (
    CallReceipt,
    ExtractionResult,
    ProviderBundle,
    SpeechAsset,
    TranslationResult,
)


class DemoProvider:
    """Deterministic placeholders; no network, audio generation, or outbound calls."""

    def extract(self, text: str, language: str) -> ExtractionResult:
        return ExtractionResult(original_text=text, fields={}, requires_review=True)

    def translate(self, text: str, source_language: str, target_language: str) -> TranslationResult:
        return TranslationResult(
            text=f"[DEMO: untranslated {target_language}] {text}",
            language=target_language,
            is_demo=True,
        )

    def synthesize(self, text: str, language: str) -> SpeechAsset:
        digest = hashlib.sha256(text.encode()).hexdigest()[:16]
        return SpeechAsset(uri=f"demo://audio/{language}/{digest}", language=language, is_demo=True)

    def place_call(self, target: str, audio_uri: str) -> CallReceipt:
        if not target.startswith("demo:parent-") or not audio_uri.startswith("demo://audio/"):
            raise ServiceError(
                "demo_target_required",
                "Demo calls require a non-dialable demo target and demo audio.",
                400,
            )
        return CallReceipt(reference=f"demo:{uuid.uuid4()}", status="queued", is_demo=True)


def get_providers(settings: Settings) -> ProviderBundle:
    if not settings.demo_mode:
        raise ServiceError("provider_unavailable", "Live providers are not implemented in Phase 1.")
    provider = DemoProvider()
    return ProviderBundle(
        extraction=provider, translation=provider, speech=provider, telephony=provider
    )
