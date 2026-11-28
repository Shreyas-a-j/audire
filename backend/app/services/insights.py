"""Read-only communication measurements and a repeatable, unapproved demo draft."""

from collections import defaultdict
from statistics import mean
from uuid import UUID

from sqlalchemy.orm import Session

from app.api.workspace_schemas import DraftInput
from app.core.config import Settings
from app.core.errors import ServiceError
from app.delivery.policy import live_ready
from app.languages.catalogue import SAMPLE
from app.models import Announcement, Classroom, Delivery, Teacher
from app.repositories.insights import InsightRepository
from app.services.delivery import DeliveryService
from app.services.workspace import WorkspaceService


class InsightService:
    def __init__(self, session: Session, teacher: Teacher, settings: Settings):
        self.session, self.teacher, self.settings = session, teacher, settings
        self.repo = InsightRepository(session, teacher)
        self.delivery = DeliveryService(session, teacher, settings)

    def analytics(self, mode: str, announcement_id: UUID | None = None) -> dict:
        if announcement_id:
            self.delivery.workspace.repo.announcement(announcement_id)
        rows = [
            row
            for row in self.delivery.repo.deliveries(announcement_id)
            if row.delivery_mode == mode
        ]
        ids = [row.id for row in rows]
        attempts = self.repo.attempts(ids)
        started = [row for row in attempts if row.started_at]
        first_start = {}
        for row in started:
            first_start[row.delivery_id] = min(
                first_start.get(row.delivery_id, row.started_at), row.started_at
            )
        durations = [
            (row.acknowledged_at - first_start[row.id]).total_seconds()
            for row in rows
            if row.acknowledgement_status == "acknowledged"
            and row.acknowledged_at
            and row.id in first_start
            and row.acknowledged_at >= first_start[row.id]
        ]
        acknowledged = [row for row in rows if row.acknowledgement_status == "acknowledged"]
        classes, langs = defaultdict(list), defaultdict(list)
        for row in rows:
            announcement = self.session.get(Announcement, row.announcement_id)
            classes[announcement.classroom_id].append(row)
            langs[row.language].append(row)

        def group(key: str, name: str, deliveries: list[Delivery]) -> dict:
            confirmed = sum(row.acknowledgement_status == "acknowledged" for row in deliveries)
            return {
                "id": key,
                "name": name,
                "deliveries": len(deliveries),
                "acknowledged": confirmed,
                "rate": round(100 * confirmed / len(deliveries), 1),
            }

        return {
            "mode": mode,
            "summary": self.delivery.summary(announcement_id, mode),
            "uniqueRecipients": len({row.parent_contact_id for row in rows}),
            "uniqueAcknowledged": len({row.parent_contact_id for row in acknowledged}),
            "unresolvedRecipients": len(
                {
                    row.parent_contact_id
                    for row in rows
                    if row.acknowledgement_status != "acknowledged"
                }
            ),
            "acknowledgementRate": round(100 * len(acknowledged) / len(rows), 1) if rows else None,
            "answeredAttempts": sum(row.answered_at is not None for row in started),
            "startedAttempts": len(started),
            "answerRate": round(
                100 * sum(row.answered_at is not None for row in started) / len(started), 1
            )
            if started
            else None,
            "meanAcknowledgementSeconds": round(mean(durations), 1) if durations else None,
            "timedAcknowledgements": len(durations),
            "classrooms": sorted(
                [
                    group(str(key), self.session.get(Classroom, key).name, items)
                    for key, items in classes.items()
                ],
                key=lambda row: row["name"],
            ),
            "languages": [
                group(key, {"en": "English", "hi": "Hindi", "kn": "Kannada"}[key], items)
                for key, items in sorted(langs.items())
            ],
        }

    def demo_workflow(self) -> dict:
        # Serializes double clicks without a new table, fixture mutation or automatic approval.
        self.repo.lock_teacher()
        workspace = WorkspaceService(self.session, self.teacher)
        previous = self.repo.sample(SAMPLE["texts"]["en"])
        if previous:
            return workspace.announcement_data(previous)
        rooms = self.repo.active_classrooms()
        best = max(
            rooms,
            key=lambda room: len(
                {
                    parent.preferred_language
                    for parent in workspace.repo.eligible_recipients([room.id])
                    if parent.is_demo
                }
            ),
            default=None,
        )
        contacts = workspace.repo.eligible_recipients([best.id]) if best else []
        chosen = []
        for language in ("en", "hi", "kn"):
            parent = next(
                (row for row in contacts if row.is_demo and row.preferred_language == language),
                None,
            )
            if parent:
                chosen.append(parent.id)
        if not chosen:
            raise ServiceError(
                "no_demo_recipients",
                "Add a consented fictional parent to an active classroom before starting a sample.",
                422,
            )
        return workspace.save_announcement(
            DraftInput(
                title="Demo · Parent–teacher meeting",
                text=SAMPLE["texts"]["en"],
                classroom_ids=[best.id],
                audience="selected",
                recipient_ids=chosen,
                priority="standard",
                language="en",
            )
        )


def integration_status(settings: Settings) -> list[dict]:
    def entry(identifier: str, label: str, mode: str, detail: str) -> dict:
        return {"id": identifier, "label": label, "mode": mode, "detail": detail}

    return [
        entry(
            "extraction",
            "Announcement extraction",
            "configured"
            if settings.extraction_provider == "gemini" and settings.gemini_api_key
            else "demo",
            "Gemini selected; live requests unverified, local fallback retained."
            if settings.extraction_provider == "gemini" and settings.gemini_api_key
            else "Local deterministic parser. Limited supported notice formats.",
        ),
        entry(
            "translation",
            "Translation & back-translation",
            "configured" if settings.sarvam_api_key else "demo",
            "Sarvam credentials configured, connectivity unverified."
            if settings.sarvam_api_key
            else "Predefined samples and manual editing; no dynamic keyless translation.",
        ),
        entry(
            "speech",
            "Stored announcement audio",
            "configured" if settings.sarvam_api_key else "demo",
            "Sarvam configured, connectivity unverified; bundled audio remains available."
            if settings.sarvam_api_key
            else "Bundled sample WAVs; arbitrary audio needs a speech provider.",
        ),
        entry(
            "simulation",
            "Parent phone simulator",
            "demo",
            "Persistent worker and explicit keypad responses. No telephone network.",
        ),
        entry(
            "telephony",
            "Live Twilio calling",
            "configured" if live_ready(settings) else "unavailable",
            "Server gates configured; real calling unverified. Demo contacts always blocked."
            if live_ready(settings)
            else "Disabled. Requires explicit server gates and non-demo onboarding.",
        ),
    ]
