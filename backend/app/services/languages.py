"""Transactions for one reviewed language version per announcement revision."""

import re
from pathlib import Path
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ServiceError
from app.languages.audio import cache_key, duration, store
from app.languages.catalogue import (
    ASSETS,
    DemoTranslationProvider,
    sample_audio,
    sample_notice,
    sample_text,
)
from app.languages.providers import CODES, SarvamProvider
from app.languages.verification import compare
from app.models import Announcement, Teacher, Translation
from app.repositories.languages import LanguageRepository
from app.services.demo_session import utcnow
from app.services.workspace import WorkspaceService


class LanguageService:
    def __init__(self, session: Session, teacher: Teacher, settings: Settings | None = None):
        self.session, self.teacher = session, teacher
        self.settings = settings or get_settings()
        self.workspace = WorkspaceService(session, teacher)
        self.repo = LanguageRepository(session)

    def required(self, row: Announcement) -> list[str]:
        return sorted(
            {
                row.source_language,
                *(parent.preferred_language for parent in self.workspace.eligible(row)),
            }
        )

    def check_editable(self, row: Announcement, revision: int) -> None:
        self.workspace.check_revision(row, revision)
        if row.is_archived or row.status != "review_required":
            raise ServiceError(
                "language_revision_locked",
                "Process an editable draft first. Approved versions are locked; edit the source in the studio to create a new revision.",
                409,
            )

    def checked_version(self, row: Announcement, language: str, version: int) -> Translation:
        if language not in CODES:
            raise ServiceError(
                "unsupported_language", "Supported languages are en, hi and kn.", 422
            )
        translation = self.repo.version(row, language)
        if translation is None:
            raise ServiceError("translation_missing", "Prepare language versions first.", 409)
        if translation.content_version != version:
            raise ServiceError(
                "translation_version_conflict",
                "This language version changed. Reload before retrying.",
                409,
            )
        return translation

    def checks(self, row: Announcement, translation: Translation) -> list[dict]:
        return compare(
            row.original_text,
            translation.translated_text,
            translation.back_translated_text,
            source_copy=translation.language == row.source_language,
        )

    def clear_audio(self, translation: Translation) -> None:
        translation.audio_uri = translation.audio_provider = translation.audio_cache_key = None
        translation.audio_settings = translation.audio_duration = None

    def attach_sample(self, row: Announcement, translation: Translation) -> None:
        if (
            sample_text(row.original_text, row.source_language, translation.language)
            != translation.translated_text
            or not translation.translated_text
        ):
            return
        asset = sample_audio(
            row.original_text,
            row.source_language,
            translation.language,
            translation.translated_text,
        )
        translation.audio_uri = asset["file"]
        translation.audio_provider = "bundled_espeak_ng"
        translation.audio_settings = {
            "voice": translation.language,
            "speed": 145,
            "license": "CC0-1.0",
        }
        translation.audio_duration = asset["durationSeconds"]
        translation.audio_cache_key = cache_key(
            row.original_text,
            translation.language,
            translation.translated_text,
            "bundled_espeak_ng",
            translation.audio_settings,
        )

    def initialize(self, row: Announcement) -> None:
        # Keyless initialization never invokes a provider or replaces an existing version.
        for language in CODES:
            if self.repo.version(row, language) is not None:
                continue
            source = language == row.source_language
            text = (
                row.original_text
                if source
                else DemoTranslationProvider().translate(
                    row.original_text, row.source_language, language
                )
            )
            translation = Translation(
                school_id=row.school_id,
                announcement_id=row.id,
                revision=row.revision,
                language=language,
                content_version=1,
                translated_text=text,
                provider="source" if source else "authored_sample" if text else "manual_required",
                status="ready" if text else "pending",
            )
            if text and not source:
                translation.back_translated_text = sample_notice(
                    row.original_text, row.source_language
                )["texts"][row.source_language]
                translation.back_translation_provider = "authored_sample_reference"
            translation.verification_data = self.checks(row, translation)
            self.attach_sample(row, translation)
            self.session.add(translation)
            self.session.flush()

    def media_path(self, row: Announcement, translation: Translation) -> Path | None:
        asset = sample_audio(
            row.original_text,
            row.source_language,
            translation.language,
            translation.translated_text,
        )
        uri = translation.audio_uri or (asset["file"] if asset else "")
        if (
            (
                translation.audio_provider == "bundled_espeak_ng"
                or translation.audio_provider is None
            )
            and asset
            and uri == asset["file"]
        ):
            if (
                sample_text(row.original_text, row.source_language, translation.language)
                != translation.translated_text
            ):
                return None
            path = ASSETS / "demo-audio" / uri
        elif (
            translation.audio_provider == "sarvam"
            and re.fullmatch(r"[a-f0-9]{64}\.wav", uri)
            and uri == (translation.audio_cache_key or "") + ".wav"
        ):
            expected = self.audio_key(row, translation, translation.audio_settings or {})
            if expected != translation.audio_cache_key:
                return None
            path = Path(self.settings.audio_storage_path) / uri
        else:
            return None
        return path if path.is_file() else None

    def data(self, row: Announcement) -> dict:
        versions = []
        for translation in self.repo.versions(row):
            media = self.media_path(row, translation)
            asset = sample_audio(
                row.original_text,
                row.source_language,
                translation.language,
                translation.translated_text,
            )
            versions.append(
                {
                    "language": translation.language,
                    "version": translation.content_version,
                    "text": translation.translated_text,
                    "provider": translation.provider,
                    "status": translation.status,
                    "backTranslation": translation.back_translated_text,
                    "backTranslationProvider": translation.back_translation_provider,
                    "checks": self.checks(row, translation),
                    "reviewedAt": translation.reviewed_at.isoformat()
                    if translation.reviewed_at
                    else None,
                    "approvedAt": translation.approved_at.isoformat()
                    if translation.approved_at
                    else None,
                    "audioUrl": f"/api/backend/announcements/{row.id}/translations/{translation.language}/audio?revision={row.revision}&version={translation.content_version}&cache={translation.audio_cache_key}"
                    if media
                    else None,
                    "audioProvider": (translation.audio_provider or "bundled_espeak_ng")
                    if media
                    else None,
                    "audioDuration": (
                        translation.audio_duration or (asset["durationSeconds"] if asset else None)
                    )
                    if media
                    else None,
                    "audioSettings": (
                        translation.audio_settings
                        or {"license": "CC0-1.0", "voice": translation.language, "speed": 145}
                    )
                    if media
                    else None,
                    "error": translation.preparation_error,
                }
            )
        return {
            "revision": row.revision,
            "sourceLanguage": row.source_language,
            "original": row.original_text,
            "requiredLanguages": self.required(row),
            "liveTranslationConfigured": bool(self.settings.sarvam_api_key),
            "liveSpeechConfigured": bool(self.settings.sarvam_api_key),
            "speechModel": self.settings.sarvam_speech_model,
            "versions": versions,
        }

    def read(self, identifier: UUID) -> dict:
        return self.data(self.workspace.repo.announcement(identifier))

    def prepare(self, identifier: UUID, revision: int) -> dict:
        row = self.workspace.repo.announcement(identifier, lock=True)
        self.check_editable(row, revision)
        self.initialize(row)
        self.workspace.audit("announcement.languages_prepared", row, revision=revision)
        self.workspace.commit()
        return self.data(row)

    def save(
        self,
        identifier: UUID,
        language: str,
        revision: int,
        version: int,
        text: str,
        reviewed: bool,
    ) -> dict:
        row = self.workspace.repo.announcement(identifier, lock=True)
        self.check_editable(row, revision)
        translation = self.checked_version(row, language, version)
        if language == row.source_language and text != row.original_text:
            raise ServiceError(
                "source_copy_locked",
                "Edit the original text in the studio, then process the new revision.",
                422,
            )
        if text != (translation.translated_text or ""):
            translation.content_version += 1
            translation.translated_text, translation.provider = text or None, "manual"
            translation.back_translated_text = translation.back_translation_provider = None
            translation.reviewed_at = translation.reviewed_by_id = translation.approved_at = None
            translation.status = "ready" if text else "pending"
            self.clear_audio(translation)
            self.attach_sample(row, translation)
        translation.verification_data = self.checks(row, translation)
        if reviewed:
            if not text or any(
                check["status"] == "failed" for check in translation.verification_data
            ):
                raise ServiceError(
                    "translation_critical_mismatch",
                    "Resolve missing text and critical mismatches before confirming this language.",
                    422,
                )
            translation.reviewed_at, translation.reviewed_by_id = utcnow(), self.teacher.id
        translation.preparation_error = None
        self.workspace.audit(
            "announcement.language_reviewed" if reviewed else "announcement.translation_saved",
            row,
            revision=revision,
            language=language,
        )
        self.workspace.commit()
        return self.data(row)

    def generate(self, identifier: UUID, language: str, revision: int, version: int) -> dict:
        row = self.workspace.repo.announcement(identifier, lock=True)
        self.check_editable(row, revision)
        translation = self.checked_version(row, language, version)
        if language == row.source_language:
            return self.data(row)
        if not self.settings.sarvam_api_key:
            raise ServiceError(
                "manual_translation_required",
                "No live provider is configured. Use the exact demonstration sample or enter a manual translation.",
                422,
            )
        provider = SarvamProvider(self.settings)
        # Only the notice and language codes are sent. No roster or contact payload.
        translated = provider.translate(row.original_text, row.source_language, language)
        back, error = None, None
        try:
            back = provider.translate(translated, language, row.source_language)
        except ServiceError:
            error = "Translation is saved; live back-translation was unavailable. Retry verification or review manually."
        translation.content_version += 1
        translation.translated_text, translation.provider = translated, "sarvam"
        translation.back_translated_text = back
        translation.back_translation_provider = "sarvam" if back else None
        translation.preparation_error, translation.status = error, "ready"
        translation.reviewed_at = translation.reviewed_by_id = translation.approved_at = None
        self.clear_audio(translation)
        translation.verification_data = self.checks(row, translation)
        self.workspace.audit(
            "announcement.translation_generated",
            row,
            revision=revision,
            language=language,
            provider="sarvam",
        )
        self.workspace.commit()
        return self.data(row)

    def back_translate(self, identifier: UUID, language: str, revision: int, version: int) -> dict:
        row = self.workspace.repo.announcement(identifier, lock=True)
        self.check_editable(row, revision)
        translation = self.checked_version(row, language, version)
        if language == row.source_language or not translation.translated_text:
            raise ServiceError(
                "back_translation_not_applicable", "Enter a translated version first.", 422
            )
        back = SarvamProvider(self.settings).translate(
            translation.translated_text, language, row.source_language
        )
        translation.back_translated_text, translation.back_translation_provider = back, "sarvam"
        translation.verification_data = self.checks(row, translation)
        translation.reviewed_at = translation.reviewed_by_id = None
        translation.preparation_error = None
        self.workspace.audit(
            "announcement.back_translation_prepared",
            row,
            revision=revision,
            language=language,
            provider="sarvam",
        )
        self.workspace.commit()
        return self.data(row)

    def audio_key(self, row: Announcement, translation: Translation, settings: dict) -> str:
        return cache_key(
            str(row.id),
            row.revision,
            row.original_text,
            translation.language,
            translation.content_version,
            translation.translated_text,
            settings,
        )

    def generate_audio(self, identifier: UUID, language: str, revision: int, version: int) -> dict:
        row = self.workspace.repo.announcement(identifier, lock=True)
        self.check_editable(row, revision)
        translation = self.checked_version(row, language, version)
        if not translation.translated_text:
            raise ServiceError(
                "translation_missing", "Enter a translation before preparing audio.", 422
            )
        if any(check["status"] == "failed" for check in self.checks(row, translation)):
            raise ServiceError(
                "translation_critical_mismatch",
                "Correct critical translation mismatches before generating audio.",
                422,
            )
        if not self.settings.sarvam_api_key:
            self.attach_sample(row, translation)
            if self.media_path(row, translation) is None:
                raise ServiceError(
                    "speech_provider_required",
                    "Server speech needs Sarvam credentials. Try an available compatible browser voice for this text.",
                    422,
                )
        else:
            settings = {
                "provider": "sarvam",
                "model": self.settings.sarvam_speech_model,
                "speaker": self.settings.sarvam_speaker,
                "rate": 22050,
                "pace": 1.0,
                "codec": "wav",
            }
            key = self.audio_key(row, translation, settings)
            target = Path(self.settings.audio_storage_path) / (key + ".wav")
            if target.is_file():
                seconds = duration(target.read_bytes())
            else:
                audio = SarvamProvider(self.settings).synthesize(
                    translation.translated_text, language
                )
                seconds = store(target.parent, key, audio)
            translation.audio_uri, translation.audio_cache_key = target.name, key
            translation.audio_provider, translation.audio_settings, translation.audio_duration = (
                "sarvam",
                settings,
                seconds,
            )
        # A newly chosen voice/audio needs explicit teacher language review again.
        translation.reviewed_at = translation.reviewed_by_id = None
        self.workspace.audit(
            "announcement.audio_prepared",
            row,
            revision=revision,
            language=language,
            provider=translation.audio_provider,
        )
        self.workspace.commit()
        return self.data(row)

    def audio(self, identifier: UUID, language: str, revision: int, version: int) -> Path:
        row = self.workspace.repo.announcement(identifier)
        translation = self.checked_version(row, language, version)
        self.workspace.check_revision(row, revision)
        path = self.media_path(row, translation)
        if path is None:
            raise ServiceError(
                "audio_unavailable", "No stored audio is available for this version.", 404
            )
        return path

    def approval_versions(self, row: Announcement) -> list[Translation]:
        versions = []
        for language in self.required(row):
            translation = self.repo.version(row, language)
            if (
                translation is None
                or not translation.translated_text
                or not translation.reviewed_at
            ):
                raise ServiceError(
                    "translation_review_required",
                    "Prepare and explicitly review every required recipient language before final approval.",
                    422,
                )
            if any(check["status"] == "failed" for check in self.checks(row, translation)):
                raise ServiceError(
                    "translation_critical_mismatch",
                    "Critical translation mismatches block final approval.",
                    422,
                )
            versions.append(translation)
        return versions
