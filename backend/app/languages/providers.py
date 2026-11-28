"""Small provider ports. Only announcement text and language codes leave this module."""

import base64
import json
import time
from typing import Protocol
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from pydantic import BaseModel, ConfigDict, Field

from app.core.config import Settings
from app.core.errors import ServiceError
from app.languages.audio import combine_wavs

CODES = {"en": "en-IN", "hi": "hi-IN", "kn": "kn-IN"}


class TranslationProvider(Protocol):
    def translate(self, text: str, source: str, target: str) -> str | None: ...


class SpeechProvider(Protocol):
    def synthesize(self, text: str, language: str) -> bytes: ...


class TranslationReply(BaseModel):
    model_config = ConfigDict(strict=True, extra="ignore", str_strip_whitespace=True)
    translated_text: str = Field(min_length=1, max_length=5000)


class SpeechReply(BaseModel):
    model_config = ConfigDict(strict=True, extra="ignore")
    audios: list[str] = Field(min_length=1, max_length=8)


class SarvamProvider:
    def __init__(self, settings: Settings):
        self.settings = settings

    def request(self, endpoint: str, payload: dict) -> dict:
        if not self.settings.sarvam_api_key:
            raise ServiceError(
                "provider_unconfigured", "Sarvam credentials are not configured.", 422
            )
        request = Request(
            "https://api.sarvam.ai/" + endpoint,
            data=json.dumps(payload).encode(),
            headers={
                "Content-Type": "application/json",
                "api-subscription-key": self.settings.sarvam_api_key.get_secret_value(),
            },
        )
        for attempt in range(2):
            try:
                with urlopen(request, timeout=self.settings.sarvam_timeout_seconds) as response:
                    raw = response.read(12_000_001)
                if len(raw) > 12_000_000:
                    raise ValueError("Oversized provider response")
                return json.loads(raw)
            except HTTPError as error:
                error.close()
                if attempt == 0 and error.code in {429, 502, 503, 504}:
                    # One bounded retry on an explicit transient rejection. No timeout replay.
                    time.sleep(0.25)
                    continue
                break
            except Exception:
                break
        raise ServiceError(
            "provider_unavailable",
            "Sarvam could not complete this request. Saved text is preserved; you can retry or use manual preparation.",
            502,
        )

    def translate(self, text: str, source: str, target: str) -> str:
        if not 1 <= len(text) <= 2000:
            raise ServiceError(
                "translation_input_limit",
                "Live translation supports 1–2,000 characters per version. Use manual translation for longer notices.",
                422,
            )
        try:
            return TranslationReply.model_validate(
                self.request(
                    "translate",
                    {
                        "input": text,
                        "source_language_code": CODES[source],
                        "target_language_code": CODES[target],
                        "model": "sarvam-translate:v1",
                        "mode": "formal",
                    },
                )
            ).translated_text
        except ServiceError:
            raise
        except Exception:
            raise ServiceError(
                "provider_invalid_response",
                "Sarvam returned an invalid translation; saved text was preserved.",
                502,
            ) from None

    def synthesize(self, text: str, language: str) -> bytes:
        if not 1 <= len(text) <= 2500:
            raise ServiceError(
                "speech_input_limit", "Sarvam speech supports 1–2,500 characters per version.", 422
            )
        try:
            result = SpeechReply.model_validate(
                self.request(
                    "text-to-speech",
                    {
                        "text": text,
                        "language_code": CODES[language],
                        "model": self.settings.sarvam_speech_model,
                        "speaker": self.settings.sarvam_speaker,
                        "pace": 1.0,
                        "speech_sample_rate": 22050,
                        "output_audio_codec": "wav",
                    },
                )
            )
            chunks = [base64.b64decode(item, validate=True) for item in result.audios]
            if not 44 < sum(len(data) for data in chunks) <= 8_000_000:
                raise ValueError("Invalid audio size")
            return combine_wavs(chunks)
        except ServiceError:
            raise
        except Exception:
            raise ServiceError(
                "provider_invalid_audio",
                "Sarvam returned invalid audio; existing audio was preserved.",
                502,
            ) from None
