"""Ports for later adapters. These interfaces never select or initialize vendors."""

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class ExtractionResult:
    original_text: str
    fields: dict[str, str]
    requires_review: bool = True


@dataclass(frozen=True)
class TranslationResult:
    text: str
    language: str
    is_demo: bool


@dataclass(frozen=True)
class SpeechAsset:
    uri: str
    language: str
    is_demo: bool


@dataclass(frozen=True)
class CallReceipt:
    reference: str
    status: str
    is_demo: bool


class ExtractionProvider(Protocol):
    def extract(self, text: str, language: str) -> ExtractionResult: ...


class TranslationProvider(Protocol):
    def translate(
        self, text: str, source_language: str, target_language: str
    ) -> TranslationResult: ...


class SpeechProvider(Protocol):
    def synthesize(self, text: str, language: str) -> SpeechAsset: ...


class TelephonyProvider(Protocol):
    def place_call(self, target: str, audio_uri: str) -> CallReceipt: ...


@dataclass(frozen=True)
class ProviderBundle:
    extraction: ExtractionProvider
    translation: TranslationProvider
    speech: SpeechProvider
    telephony: TelephonyProvider
