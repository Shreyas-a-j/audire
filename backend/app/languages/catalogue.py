"""Exact authored sample matching; no dynamic or approximate demo translation."""

import json
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[2] / "assets"
SAMPLE = json.loads((ASSETS / "sample-notice.json").read_text())


NOTICES = [SAMPLE, *json.loads((ASSETS / "seed-notices.json").read_text())]


def sample_notice(text: str, source: str) -> dict | None:
    return next((notice for notice in NOTICES if text.strip() == notice["texts"].get(source)), None)


def sample_text(text: str, source: str, target: str) -> str | None:
    notice = sample_notice(text, source)
    return notice["texts"].get(target) if notice else None


def sample_audio(original: str, source: str, target: str, translated: str | None) -> dict | None:
    notice = sample_notice(original, source)
    if not notice or notice["texts"].get(target) != translated:
        return None
    return json.loads((ASSETS / "demo-audio/manifest.json").read_text())[notice["id"]][target]


class DemoTranslationProvider:
    def translate(self, text: str, source: str, target: str) -> str | None:
        return sample_text(text, source, target)
