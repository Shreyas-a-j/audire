"""Revision-pinned jobs and a monotonic event reducer. Answer never implies consent or acknowledgement."""

from datetime import datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ServiceError
from app.delivery.policy import next_live_window, validate_live
from app.models import (
    Announcement,
    CallAttempt,
    CallEvent,
    Classroom,
    Delivery,
    DeliveryJob,
    Enrollment,
    ParentContact,
    ParentResponse,
    School,
    Teacher,
    Translation,
)
from app.processing.engine import verify
from app.repositories.delivery import DeliveryRepository
from app.services.demo_session import utcnow
from app.services.languages import LanguageService
from app.services.workspace import WorkspaceService, transition

TERMINAL = {"completed", "busy", "no_answer", "declined", "failed", "cancelled"}
ACTIVE_JOBS = {"queued", "waiting", "submitting", "reconcile", "cancel_requested"}


class DeliveryService:
    def __init__(
        self,
        session: Session,
        teacher: Teacher,
        settings: Settings | None = None,
        now: datetime | None = None,
    ):
        self.session, self.teacher = session, teacher
        self.settings, self.now = settings or get_settings(), now or utcnow()
        self.workspace = WorkspaceService(session, teacher)
        self.languages = LanguageService(session, teacher, self.settings)
        self.repo = DeliveryRepository(session, teacher)

    def recipients(self, announcement: Announcement) -> list[ParentContact]:
        rooms = [UUID(value) for value in announcement.classroom_ids] or [announcement.classroom_id]
        query = (
            select(ParentContact)
            .join(Enrollment, Enrollment.parent_contact_id == ParentContact.id)
            .join(Classroom, Classroom.id == Enrollment.classroom_id)
            .where(
                ParentContact.school_id == announcement.school_id,
                Enrollment.school_id == announcement.school_id,
                Classroom.school_id == announcement.school_id,
                Classroom.teacher_id == announcement.teacher_id,
                Classroom.id.in_(rooms),
                Classroom.is_archived.is_(False),
                Enrollment.is_active.is_(True),
                ParentContact.consent_status == "granted",
                ParentContact.consented_at.is_not(None),
                ParentContact.consent_source.is_not(None),
            )
        )
        if announcement.audience == "selected":
            query = query.where(
                ParentContact.id.in_([UUID(value) for value in announcement.recipient_ids])
            )
        return [
            parent
            for parent in self.session.scalars(query.distinct().order_by(ParentContact.id))
            if parent.consent_source
            and parent.consent_source.strip()
            and (not parent.consent_revoked_at or parent.consented_at >= parent.consent_revoked_at)
        ]

    def assert_approved(self, announcement: Announcement) -> None:
        review = announcement.manual_review or {}
        if (
            announcement.status not in {"approved", "dispatching", "completed"}
            or not announcement.approved_at
            or announcement.is_archived
            or announcement.verified_text != announcement.original_text
            or review.get("revision") != announcement.revision
            or not review.get("approvedAt")
            or not all(
                review.get("checks", {}).get(key)
                for key in ("details", "numbers", "audience", "language")
            )
        ):
            raise ServiceError(
                "approval_required",
                "Current revision and explicit teacher approval are required before delivery.",
                422,
            )
        if any(
            check["status"] == "failed"
            for check in verify(announcement.original_text, announcement.created_at, review)
        ):
            raise ServiceError(
                "verification_required",
                "Unresolved source verification errors block delivery.",
                422,
            )

    def translation_for(self, announcement: Announcement, language: str) -> Translation:
        translation = self.languages.repo.version(announcement, language)
        if (
            not translation
            or not translation.reviewed_at
            or not translation.approved_at
            or not translation.translated_text
            or any(
                check["status"] == "failed"
                for check in self.languages.checks(announcement, translation)
            )
        ):
            raise ServiceError(
                "translation_review_required",
                "A reviewed and approved version is required for each recipient language.",
                422,
            )
        if self.languages.media_path(announcement, translation) is None:
            raise ServiceError(
                "delivery_audio_required",
                "Stored audio is required for every recipient language. Use a bundled notice or configure speech generation before delivery.",
                422,
            )
        return translation

    def policy_error(self, delivery: Delivery) -> str | None:
        if delivery.status == "cancelled":
            return "delivery_cancelled"
        announcement = self.session.get(Announcement, delivery.announcement_id)
        if announcement.revision != delivery.revision:
            return "stale_revision"
        try:
            self.assert_approved(announcement)
            parent = next(
                (
                    parent
                    for parent in self.recipients(announcement)
                    if parent.id == delivery.parent_contact_id
                ),
                None,
            )
            if parent is None:
                return "consent_or_enrollment_changed"
            if parent.preferred_language != delivery.language:
                return "recipient_language_changed"
            translation = self.translation_for(announcement, delivery.language)
            if translation.id != delivery.translation_id:
                return "translation_changed"
            if delivery.delivery_mode == "simulation":
                if not parent.is_demo:
                    return "simulation_requires_demo_contact"
            elif delivery.delivery_mode == "live":
                if (
                    self.session.get(School, announcement.school_id).code == "AUDIRE-PILOT"
                    and next_live_window(self.now, self.settings) > self.now
                ):
                    return "pilot_quiet_hours"
                validate_live(
                    parent, self.session.get(School, announcement.school_id), self.settings
                )
            else:
                return "fixture_not_dispatchable"
        except ServiceError as error:
            return error.code
        return None

    def dispatch(self, identifier: UUID, revision: int, mode: str) -> dict:
        announcement = self.workspace.repo.announcement(identifier, lock=True)
        self.workspace.check_revision(announcement, revision)
        self.assert_approved(announcement)
        existing = self.repo.deliveries(identifier)
        if existing:
            if any(row.delivery_mode != mode for row in existing):
                raise ServiceError(
                    "delivery_mode_conflict",
                    "This revision already has delivery records in a different mode.",
                    409,
                )
            return {"created": 0, "deliveries": [self.data(row) for row in existing]}
        if announcement.status != "approved":
            raise ServiceError(
                "invalid_transition", "Only an approved, undispatched revision can be queued.", 409
            )
        recipients = self.recipients(announcement)
        if not recipients:
            raise ServiceError(
                "no_eligible_recipients",
                "No consented, actively enrolled recipients are eligible.",
                422,
            )
        pilot_school = self.session.get(School, announcement.school_id)
        if mode == "live" and pilot_school.code == "AUDIRE-PILOT":
            if len(recipients) != 4:
                raise ServiceError(
                    "pilot_four_recipients",
                    "Pilot dispatch requires exactly four eligible recipients.",
                    422,
                )
            if next_live_window(self.now, self.settings) > self.now:
                raise ServiceError(
                    "pilot_quiet_hours",
                    "Place pilot calls only between 09:00 and 18:00 IST; nothing was queued.",
                    422,
                )
        translations = {}
        for language in {parent.preferred_language for parent in recipients}:
            translations[language] = self.translation_for(announcement, language)
        school = self.session.get(School, announcement.school_id)
        for parent in recipients:
            if mode == "live":
                validate_live(parent, school, self.settings)
            elif not parent.is_demo:
                raise ServiceError(
                    "simulation_requires_demo_contact",
                    "Simulation accepts fictional demonstration contacts only.",
                    422,
                )
        for parent in recipients:
            delivery = Delivery(
                id=uuid4(),
                school_id=announcement.school_id,
                announcement_id=announcement.id,
                parent_contact_id=parent.id,
                translation_id=translations[parent.preferred_language].id,
                revision=revision,
                language=parent.preferred_language,
                channel="phone",
                delivery_mode=mode,
                status="pending",
                acknowledgement_status="pending",
            )
            self.session.add(delivery)
            self.session.flush()
            self.session.add(
                DeliveryJob(
                    school_id=announcement.school_id,
                    delivery_id=delivery.id,
                    status="queued",
                    available_at=self.now
                    if mode == "simulation"
                    else next_live_window(self.now, self.settings),
                )
            )
            self.workspace.audit("delivery.queued", delivery, revision=revision, mode=mode)
        transition(announcement, "dispatching")
        self.workspace.audit("announcement.dispatching", announcement, revision=revision, mode=mode)
        self.workspace.commit()
        return {
            "created": len(recipients),
            "deliveries": [self.data(row) for row in self.repo.deliveries(identifier)],
        }

    def settle(self, announcement: Announcement) -> None:
        self.session.flush()
        active = self.session.scalar(
            select(DeliveryJob.id)
            .join(Delivery, Delivery.id == DeliveryJob.delivery_id)
            .where(
                Delivery.announcement_id == announcement.id,
                Delivery.revision == announcement.revision,
                DeliveryJob.status.in_(ACTIVE_JOBS),
            )
            .limit(1)
        )
        if active is None and announcement.status == "dispatching":
            transition(announcement, "completed")
            self.workspace.audit(
                "announcement.delivery_completed", announcement, revision=announcement.revision
            )

    def finish(
        self,
        delivery: Delivery,
        attempt: CallAttempt,
        job: DeliveryJob,
        state: str,
        *,
        retryable: bool = False,
    ) -> None:
        attempt.status, attempt.ended_at = state, self.now
        attempt.duration_seconds = (
            max(0, int((self.now - attempt.started_at).total_seconds()))
            if attempt.started_at
            else 0
        )
        delivery.status = (
            "failed" if state == "failed" else "cancelled" if state == "cancelled" else "completed"
        )
        delivery.completed_at, job.status = (
            self.now,
            "cancelled" if state == "cancelled" else "done",
        )
        if (
            retryable
            and delivery.acknowledgement_status == "pending"
            and not delivery.callback_requested_at
            and attempt.attempt_number < self.settings.delivery_max_attempts
        ):
            job.status, delivery.status, delivery.completed_at = "queued", "queued", None
            job.available_at = self.now + timedelta(
                seconds=self.settings.delivery_retry_seconds * 2 ** (attempt.attempt_number - 1)
            )

    def apply(
        self,
        delivery: Delivery,
        attempt: CallAttempt,
        kind: str,
        provider: str,
        key: str,
        *,
        expected_sequence: int | None = None,
        provider_sequence: int | None = None,
        commit: bool = False,
    ) -> dict:
        previous = self.repo.event(provider, key)
        if previous:
            if (
                previous.delivery_id != delivery.id
                or previous.call_attempt_id != attempt.id
                or previous.kind != kind
            ):
                raise ServiceError(
                    "event_key_conflict",
                    "An event identifier was reused for different call data.",
                    409,
                )
            return {
                "delivery": self.data(delivery),
                "deduplicated": True,
                "ignored": not previous.accepted,
                "reason": previous.reason,
            }
        event = CallEvent(
            school_id=delivery.school_id,
            delivery_id=delivery.id,
            call_attempt_id=attempt.id,
            provider=provider,
            event_key=key,
            kind=kind,
            expected_sequence=expected_sequence
            if expected_sequence is not None
            else provider_sequence,
            accepted=False,
        )
        self.session.add(event)
        job = self.repo.job(delivery)
        announcement = self.session.get(Announcement, delivery.announcement_id)
        latest = self.repo.attempts(delivery)[0]
        reason = None
        if attempt.id != latest.id:
            reason = "stale_attempt"
        elif expected_sequence is not None and expected_sequence != attempt.last_sequence:
            reason = "stale_sequence"
        elif provider_sequence is not None and provider_sequence <= attempt.provider_sequence:
            reason = "stale_provider_sequence"
        elif delivery.acknowledgement_status == "acknowledged" and kind in {
            "acknowledge",
            "callback",
        }:
            reason = "already_acknowledged"
        elif (error := self.policy_error(delivery)) is not None:
            reason = error
            self.cancel_delivery(delivery, error)
        else:
            late_response = (
                provider == "twilio_digits"
                and kind in {"acknowledge", "callback"}
                and attempt.answered_at
                and attempt.status == "completed"
            )
            if attempt.status in TERMINAL and not late_response:
                reason = "call_already_ended"
            elif kind == "dialling" and attempt.status == "dialling":
                pass
            elif kind == "ringing" and attempt.status == "dialling":
                attempt.status = "ringing"
                job.status, job.available_at = (
                    "waiting",
                    self.now
                    + timedelta(
                        seconds=self.settings.simulation_ring_seconds
                        if delivery.delivery_mode == "simulation"
                        else 90
                    ),
                )
            elif kind == "answer" and (
                attempt.status == "ringing"
                or provider.startswith("twilio")
                and attempt.status == "dialling"
            ):
                attempt.status, attempt.answered_at = "answered", attempt.answered_at or self.now
                job.status, job.available_at = "waiting", self.now + timedelta(seconds=600)
            elif kind in {"acknowledge", "callback", "repeat", "end"} and (
                attempt.status == "answered" or late_response
            ):
                if kind in {"acknowledge", "callback"}:
                    response = "acknowledged" if kind == "acknowledge" else "needs_help"
                    self.session.add(
                        ParentResponse(
                            delivery_id=delivery.id,
                            call_attempt_id=attempt.id,
                            response_reference=f"{provider}:{key}",
                            response_type=response,
                            source="demo" if delivery.delivery_mode == "simulation" else "dtmf",
                            raw_value="1" if kind == "acknowledge" else "3",
                            received_at=self.now,
                        )
                    )
                    if kind == "acknowledge":
                        delivery.acknowledgement_status, delivery.acknowledged_at = (
                            "acknowledged",
                            delivery.acknowledged_at or self.now,
                        )
                    else:
                        if delivery.acknowledgement_status != "acknowledged":
                            delivery.acknowledgement_status = "needs_help"
                        delivery.callback_requested_at = delivery.callback_requested_at or self.now
                    if not late_response:
                        self.finish(delivery, attempt, job, "completed")
                    else:
                        job.status = "done"
                elif kind == "repeat":
                    if attempt.repeat_count >= 10:
                        reason = "repeat_limit"
                    else:
                        attempt.repeat_count += 1
                else:
                    self.finish(delivery, attempt, job, "completed")
            elif kind in {"decline", "no_answer", "fail"} and (
                attempt.status in {"dialling", "ringing"}
                or kind == "fail"
                and attempt.status == "answered"
            ):
                self.finish(
                    delivery,
                    attempt,
                    job,
                    {"decline": "declined", "no_answer": "no_answer", "fail": "failed"}[kind],
                    retryable=kind == "no_answer",
                )
            elif kind == "completed":
                self.finish(
                    delivery,
                    attempt,
                    job,
                    "completed" if attempt.answered_at else "no_answer",
                    retryable=not bool(attempt.answered_at),
                )
            elif kind == "cancel":
                self.finish(delivery, attempt, job, "cancelled")
            else:
                reason = "invalid_call_transition"
        if reason is None:
            attempt.last_sequence += 1
            if provider_sequence is not None:
                attempt.provider_sequence = provider_sequence
            event.accepted = True
            self.workspace.audit(
                "delivery." + kind,
                delivery,
                attempt=attempt.attempt_number,
                mode=delivery.delivery_mode,
            )
        else:
            event.reason = reason
        self.settle(announcement)
        if commit:
            self.workspace.commit()
        else:
            self.session.flush()
        return {
            "delivery": self.data(delivery),
            "deduplicated": False,
            "ignored": not event.accepted,
            "reason": event.reason,
        }

    def simulation_event(
        self, identifier: UUID, attempt_id: UUID, sequence: int, kind: str, event_id: UUID
    ) -> dict:
        delivery = self.repo.delivery(identifier, lock=True)
        if delivery.delivery_mode != "simulation":
            raise ServiceError(
                "simulation_only", "Interactive judge events apply only to simulation jobs.", 422
            )
        attempt = self.session.get(CallAttempt, attempt_id)
        if attempt is None or attempt.delivery_id != delivery.id:
            raise ServiceError("not_found", "Call attempt was not found.", 404)
        return self.apply(
            delivery,
            attempt,
            kind,
            "simulator",
            str(event_id),
            expected_sequence=sequence,
            commit=True,
        )

    def cancel_delivery(self, delivery: Delivery, reason: str) -> None:
        job = self.repo.job(delivery)
        if job is None:
            if delivery.status in {"pending", "queued", "in_progress"}:
                delivery.status = "cancelled"
                for attempt in self.repo.attempts(delivery):
                    if attempt.status not in TERMINAL:
                        attempt.status, attempt.ended_at = "cancelled", self.now
            return
        if job.status in {"done", "cancelled"}:
            return
        attempt = next(iter(self.repo.attempts(delivery)), None)
        job.last_error = reason
        if (
            delivery.delivery_mode == "live"
            and attempt
            and attempt.provider_call_id
            and attempt.status not in TERMINAL
        ):
            job.status, job.available_at = "cancel_requested", self.now
            delivery.status = "cancelled"
        else:
            job.status, delivery.status, delivery.completed_at = "cancelled", "cancelled", self.now
            if attempt and attempt.status not in TERMINAL:
                attempt.status, attempt.ended_at = "cancelled", self.now
        self.workspace.audit(
            "delivery.cancelled", delivery, reason=reason, mode=delivery.delivery_mode
        )

    def cancel_ineligible_parent(self, parent: ParentContact) -> None:
        rows = self.repo.deliveries()
        for delivery in sorted(
            (
                row
                for row in rows
                if row.parent_contact_id == parent.id
                and row.status in {"pending", "queued", "in_progress"}
            ),
            key=lambda row: str(row.announcement_id),
        ):
            delivery = self.repo.delivery(delivery.id, lock=True)
            if delivery.delivery_mode == "fixture":
                if parent.consent_status != "granted":
                    self.cancel_delivery(delivery, "consent_revoked")
            elif self.policy_error(delivery):
                self.cancel_delivery(delivery, "recipient_policy_changed")
            self.settle(self.session.get(Announcement, delivery.announcement_id))

    def cancel_announcement(self, announcement: Announcement) -> None:
        for delivery in self.repo.deliveries(announcement.id):
            self.cancel_delivery(delivery, "announcement_cancelled")

    def retry(self, identifier: UUID, attempt_id: UUID) -> dict:
        delivery = self.repo.delivery(identifier, lock=True)
        attempt = next(iter(self.repo.attempts(delivery)), None)
        job = self.repo.job(delivery)
        if not job or not attempt or attempt.id != attempt_id:
            raise ServiceError("stale_attempt", "Reload the current attempt before retrying.", 409)
        if job.status == "queued":
            return self.data(delivery)
        if (
            delivery.acknowledgement_status == "acknowledged"
            or attempt.status not in TERMINAL
            or attempt.status == "cancelled"
            or job.status == "reconcile"
            or attempt.attempt_number >= self.settings.delivery_max_attempts
        ):
            raise ServiceError(
                "retry_not_allowed",
                "This delivery cannot be retried automatically. Acknowledgements, cancellation and the three-attempt limit are preserved.",
                409,
            )
        if error := self.policy_error(delivery):
            raise ServiceError(
                "recipient_ineligible", "Current delivery eligibility failed: " + error, 422
            )
        job.status, job.available_at, delivery.status = (
            "queued",
            self.now + timedelta(seconds=self.settings.delivery_retry_seconds),
            "queued",
        )
        announcement = self.session.get(Announcement, delivery.announcement_id)
        if announcement.status == "completed":
            transition(announcement, "dispatching")
        self.workspace.audit("delivery.retry_queued", delivery, attempt=attempt.attempt_number)
        self.workspace.commit()
        return self.data(delivery)

    def attempt_data(self, attempt: CallAttempt) -> dict:
        return {
            "id": str(attempt.id),
            "number": attempt.attempt_number,
            "state": attempt.status,
            "sequence": attempt.last_sequence,
            "repeatCount": attempt.repeat_count,
            "answeredAt": attempt.answered_at.isoformat() if attempt.answered_at else None,
            "endedAt": attempt.ended_at.isoformat() if attempt.ended_at else None,
        }

    def data(self, delivery: Delivery, *, details: bool = False) -> dict:
        announcement = self.session.get(Announcement, delivery.announcement_id)
        parent = self.session.get(ParentContact, delivery.parent_contact_id)
        attempts = self.repo.attempts(delivery)
        attempt = attempts[0] if attempts else None
        job = self.repo.job(delivery)
        call = "pending"
        if delivery.status == "cancelled":
            call = "cancelled"
        elif attempt:
            if attempt.status == "failed":
                call = "failed"
            elif attempt.answered_at:
                call = "answered"
            else:
                call = {"queued": "pending", "busy": "no_answer", "completed": "no_answer"}.get(
                    attempt.status, attempt.status
                )
        response = {"acknowledged": "acknowledged", "needs_help": "callback_requested"}.get(
            delivery.acknowledgement_status, "awaiting"
        )
        translation = (
            self.session.get(Translation, delivery.translation_id)
            if delivery.translation_id
            else None
        )
        audio = bool(translation and self.languages.media_path(announcement, translation))
        active_audio = (
            delivery.delivery_mode == "simulation"
            and attempt
            and attempt.status == "answered"
            and not attempt.ended_at
            and audio
        )
        result = {
            "id": str(delivery.id),
            "announcementId": str(announcement.id),
            "revision": delivery.revision,
            "parentId": str(parent.id),
            "parentName": parent.name,
            "language": delivery.language,
            "mode": delivery.delivery_mode,
            "call": call,
            "response": response,
            "status": response if response != "awaiting" else call,
            "callbackRequested": bool(
                delivery.callback_requested_at or delivery.acknowledgement_status == "needs_help"
            ),
            "answeredBefore": any(row.answered_at for row in attempts),
            "attemptedAt": attempt.started_at.isoformat()
            if attempt and attempt.started_at
            else None,
            "detail": "Simulation · no telephone network is used."
            if delivery.delivery_mode == "simulation"
            else "Live telephony · provider state requires signed callbacks."
            if delivery.delivery_mode == "live"
            else "Historical fictional fixture.",
            "announcementTitle": announcement.title,
            "attempt": self.attempt_data(attempt) if attempt else None,
            "jobState": job.status if job else None,
            "nextAttemptAt": job.available_at.isoformat()
            if job and job.status == "queued"
            else None,
            "error": job.last_error if job else None,
            "text": translation.translated_text if translation else None,
            "audioUrl": f"/api/backend/deliveries/{delivery.id}/audio?attemptId={attempt.id}"
            if active_audio
            else None,
            "audioProvider": (translation.audio_provider or "bundled_espeak_ng") if audio else None,
            "canRetry": bool(
                job
                and attempt
                and job.status in {"done", "failed"}
                and attempt.status in TERMINAL - {"cancelled"}
                and delivery.acknowledgement_status != "acknowledged"
                and attempt.attempt_number < self.settings.delivery_max_attempts
            ),
        }
        if details:
            result["attempts"] = [self.attempt_data(row) for row in attempts]
            result["events"] = [
                {
                    "id": str(row.id),
                    "action": row.kind,
                    "accepted": row.accepted,
                    "reason": row.reason,
                    "createdAt": row.created_at.isoformat(),
                }
                for row in self.session.scalars(
                    select(CallEvent)
                    .where(CallEvent.delivery_id == delivery.id)
                    .order_by(CallEvent.created_at.desc())
                    .limit(50)
                )
            ]
        return result

    def list(self, announcement_id: UUID | None = None) -> list[dict]:
        return [self.data(row) for row in self.repo.deliveries(announcement_id)]

    def summary(self, announcement_id: UUID | None = None, mode: str | None = None) -> dict:
        records = [row for row in self.list(announcement_id) if mode is None or row["mode"] == mode]

        def eligible_for_mode(announcement: Announcement) -> list[ParentContact]:
            parents = self.recipients(announcement)
            if mode == "simulation":
                return [parent for parent in parents if parent.is_demo]
            if mode == "live":
                school = self.session.get(School, announcement.school_id)
                allowed = []
                for parent in parents:
                    try:
                        validate_live(parent, school, self.settings)
                        allowed.append(parent)
                    except ServiceError:
                        continue
                return allowed
            return parents

        if announcement_id:
            announcement = self.workspace.repo.announcement(announcement_id)
            eligible = len(eligible_for_mode(announcement))
        else:
            notice_ids = {row["announcementId"] for row in records}
            eligible = len(
                {
                    parent.id
                    for announcement in self.session.scalars(
                        select(Announcement).where(
                            Announcement.school_id == self.teacher.school_id,
                            Announcement.teacher_id == self.teacher.id,
                        )
                    )
                    if mode is None or str(announcement.id) in notice_ids
                    for parent in eligible_for_mode(announcement)
                }
            )
        return {
            "eligibleRecipients": eligible,
            "total": len(records),
            "answered": sum(row["answeredBefore"] for row in records),
            "acknowledged": sum(row["response"] == "acknowledged" for row in records),
            "answeredUnacknowledged": sum(
                row["answeredBefore"] and row["response"] != "acknowledged" for row in records
            ),
            "unanswered": sum(row["call"] in {"no_answer", "declined"} for row in records),
            "failed": sum(row["call"] == "failed" for row in records),
            "callbackRequests": sum(row["callbackRequested"] for row in records),
            "pending": sum(
                row["jobState"] in {"queued", "waiting", "submitting"} for row in records
            ),
            "pendingFollowups": sum(
                row["callbackRequested"]
                or row["jobState"] == "reconcile"
                or row["call"] != "cancelled"
                and row["response"] != "acknowledged"
                and row["jobState"] in {"done", None}
                and row["call"] != "pending"
                for row in records
            ),
        }

    def simulation_audio(self, identifier: UUID, attempt_id: UUID) -> Path:
        delivery = self.repo.delivery(identifier, lock=True)
        attempt = next(iter(self.repo.attempts(delivery)), None)
        if (
            delivery.delivery_mode != "simulation"
            or not attempt
            or attempt.id != attempt_id
            or attempt.status != "answered"
            or attempt.ended_at
            or self.policy_error(delivery)
        ):
            raise ServiceError(
                "audio_unavailable",
                "Audio is available only for an eligible, answered simulation call.",
                409,
            )
        translation = self.translation_for(
            self.session.get(Announcement, delivery.announcement_id), delivery.language
        )
        return self.languages.media_path(
            self.session.get(Announcement, delivery.announcement_id), translation
        )
