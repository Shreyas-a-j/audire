"""Persistent demo workflows. Writes commit atomically; no provider is invoked here."""

import re
from datetime import date, time
from uuid import UUID, uuid4

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.workspace_schemas import ClassroomInput, DraftInput, ParentInput, Review
from app.core.errors import ServiceError
from app.models import (
    Announcement,
    AnnouncementRevision,
    AnnouncementVerification,
    AuditEvent,
    CallAttempt,
    Classroom,
    Delivery,
    Enrollment,
    ParentContact,
    Teacher,
)
from app.processing.engine import extract_notice, verify
from app.repositories.workspace import WorkspaceRepository
from app.services.demo_session import utcnow

TRANSITIONS: dict[str, set[str]] = {
    "draft": {"processing", "cancelled"},
    "processing": {"review_required", "failed", "cancelled"},
    "review_required": {"approved", "draft", "failed", "cancelled"},
    "approved": {"draft", "dispatching", "cancelled"},
    "dispatching": {"completed", "failed", "cancelled"},
    "failed": {"draft", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def transition(row: Announcement, target: str) -> None:
    if target not in TRANSITIONS.get(row.status, set()):
        raise ServiceError(
            "invalid_transition", f"Cannot transition from {row.status} to {target}.", 409
        )
    row.status = target


class WorkspaceService:
    def __init__(self, session: Session, teacher: Teacher):
        self.session, self.teacher = session, teacher
        self.repo = WorkspaceRepository(session, teacher)

    def commit(self) -> None:
        try:
            self.session.commit()
        except IntegrityError:
            self.session.rollback()
            raise ServiceError(
                "conflict",
                "A record with these details already exists or references invalid data.",
                409,
            ) from None

    def audit(self, action: str, row, **data) -> None:
        self.session.add(
            AuditEvent(
                school_id=self.teacher.school_id,
                actor_teacher_id=self.teacher.id,
                action=action,
                entity_type=row.__tablename__,
                entity_id=row.id,
                event_data=data,
            )
        )

    def classroom_data(self, row: Classroom) -> dict:
        return {
            "id": row.id,
            "name": row.name,
            "academicYear": row.academic_year,
            "room": row.room,
            "isArchived": row.is_archived,
        }

    def classrooms(self, search: str = "", archived: bool | None = None) -> list[dict]:
        query = select(Classroom).where(
            Classroom.school_id == self.teacher.school_id, Classroom.teacher_id == self.teacher.id
        )
        if search:
            query = query.where(Classroom.name.ilike(f"%{search}%"))
        if archived is not None:
            query = query.where(Classroom.is_archived == archived)
        return [
            self.classroom_data(row)
            for row in self.session.scalars(query.order_by(Classroom.name, Classroom.id))
        ]

    def save_classroom(self, body: ClassroomInput, identifier: UUID | None = None) -> dict:
        row = (
            self.repo.classroom(identifier, lock=True)
            if identifier
            else Classroom(id=uuid4(), school_id=self.teacher.school_id, teacher_id=self.teacher.id)
        )
        if identifier and row.is_archived:
            raise ServiceError("classroom_archived", "Archived classrooms cannot be edited.", 409)
        row.name, row.academic_year, row.room = body.name, body.academic_year, body.room
        self.session.add(row)
        self.audit("classroom.updated" if identifier else "classroom.created", row)
        self.commit()
        return self.classroom_data(row)

    def archive_classroom(self, identifier: UUID) -> dict:
        row = self.repo.classroom(identifier, lock=True)
        if not row.is_archived:
            row.is_archived = True
            self.audit("classroom.archived", row)
            self.commit()
        return self.classroom_data(row)

    def parent_data(self, row: ParentContact) -> dict:
        return {
            "id": row.id,
            "name": row.name,
            "studentName": row.student_name,
            "language": row.preferred_language,
            "consent": row.consent_status,
            "consentSource": row.consent_source or "",
            "classroomIds": self.repo.enrolled_classrooms(row.id),
            "phone": None,
            "contactReference": row.contact_reference,
        }

    def parents(
        self,
        search: str = "",
        classroom_id: UUID | None = None,
        language: str | None = None,
        consent: str | None = None,
    ) -> list[dict]:
        query = select(ParentContact).where(
            ParentContact.school_id == self.teacher.school_id, ParentContact.is_demo.is_(True)
        )
        if search:
            query = query.where(
                ParentContact.name.ilike(f"%{search}%")
                | ParentContact.student_name.ilike(f"%{search}%")
            )
        if language:
            query = query.where(ParentContact.preferred_language == language)
        if consent:
            query = query.where(ParentContact.consent_status == consent)
        if classroom_id:
            self.repo.classroom(classroom_id)
            query = query.join(Enrollment, Enrollment.parent_contact_id == ParentContact.id).where(
                Enrollment.classroom_id == classroom_id, Enrollment.is_active.is_(True)
            )
        return [
            self.parent_data(row)
            for row in self.session.scalars(
                query.distinct().order_by(ParentContact.name, ParentContact.id)
            )
        ]

    def save_parent(self, body: ParentInput, identifier: UUID | None = None) -> dict:
        row = (
            self.repo.parent(identifier, lock=True)
            if identifier
            else ParentContact(
                id=uuid4(),
                school_id=self.teacher.school_id,
                is_demo=True,
                phone_e164=None,
                contact_reference=f"demo:parent-{uuid4()}",
            )
        )
        previous = self.repo.enrolled_classrooms(row.id) if identifier else []
        class_ids = list(dict.fromkeys(body.classroom_ids))
        for classroom_id in class_ids:
            classroom = self.repo.classroom(classroom_id)
            if classroom.is_archived and classroom_id not in previous:
                raise ServiceError(
                    "classroom_archived", "New enrollments require an active classroom.", 422
                )
        if body.consent == "granted" and not body.consent_source.strip():
            raise ServiceError(
                "consent_source_required", "Record the source of granted consent.", 422
            )
        old_consent = row.consent_status
        row.name, row.student_name, row.preferred_language = (
            body.name,
            body.student_name,
            body.language,
        )
        row.consent_status, row.consent_source = (
            body.consent,
            body.consent_source or row.consent_source,
        )
        if body.consent == "granted" and (old_consent != "granted" or not row.consented_at):
            row.consented_at = utcnow()
        if body.consent == "revoked" and (old_consent != "revoked" or not row.consent_revoked_at):
            row.consent_revoked_at = utcnow()
        self.session.add(row)
        self.session.flush()
        enrollments = list(
            self.session.scalars(
                select(Enrollment).where(
                    Enrollment.parent_contact_id == row.id,
                    Enrollment.school_id == self.teacher.school_id,
                )
            )
        )
        for enrollment in enrollments:
            enrollment.is_active = enrollment.classroom_id in class_ids
            enrollment.student_name = body.student_name
        known = {enrollment.classroom_id for enrollment in enrollments}
        for classroom_id in class_ids:
            if classroom_id not in known:
                self.session.add(
                    Enrollment(
                        school_id=self.teacher.school_id,
                        classroom_id=classroom_id,
                        parent_contact_id=row.id,
                        student_reference=f"demo:student-{row.id}",
                        student_name=body.student_name,
                    )
                )
        if body.consent != "granted":
            queued_deliveries = select(Delivery.id).where(
                Delivery.parent_contact_id == row.id,
                Delivery.school_id == self.teacher.school_id,
                Delivery.status.in_(["pending", "queued"]),
            )
            self.session.execute(
                update(CallAttempt)
                .where(
                    CallAttempt.delivery_id.in_(queued_deliveries),
                    CallAttempt.status == "queued",
                )
                .values(status="cancelled")
            )
            self.session.execute(
                update(Delivery)
                .where(
                    Delivery.parent_contact_id == row.id,
                    Delivery.school_id == self.teacher.school_id,
                    Delivery.status.in_(["pending", "queued"]),
                )
                .values(status="cancelled")
            )
        self.audit(
            "parent.updated" if identifier else "parent.created",
            row,
            consent=body.consent,
            previousConsent=old_consent,
        )
        self.commit()
        return self.parent_data(row)

    def selections(self, body: DraftInput) -> tuple[list[str], list[str]]:
        classes = list(dict.fromkeys(body.classroom_ids))
        for identifier in classes:
            if self.repo.classroom(identifier).is_archived:
                raise ServiceError(
                    "classroom_archived", "Choose active classrooms for this announcement.", 422
                )
        parents = list(dict.fromkeys(body.recipient_ids)) if body.audience == "selected" else []
        for identifier in parents:
            self.repo.parent(identifier)
        if parents:
            eligible = {row.id for row in self.repo.eligible_recipients(classes, parents)}
            if eligible != set(parents):
                raise ServiceError(
                    "ineligible_recipient",
                    "Selected recipients must have granted consent and active enrollment in the chosen classrooms.",
                    422,
                )
        return [str(identifier) for identifier in classes], [
            str(identifier) for identifier in parents
        ]

    def eligible(self, row: Announcement) -> list[ParentContact]:
        classrooms = [UUID(value) for value in (row.classroom_ids or [str(row.classroom_id)])]
        selected = (
            [UUID(value) for value in row.recipient_ids] if row.audience == "selected" else None
        )
        return self.repo.eligible_recipients(classrooms, selected)

    def announcement_data(self, row: Announcement) -> dict:
        return {
            "id": row.id,
            "title": row.title,
            "text": row.original_text,
            "classroomIds": row.classroom_ids or [str(row.classroom_id)],
            "audience": row.audience,
            "recipientIds": row.recipient_ids,
            "priority": row.priority,
            "language": row.source_language,
            "revision": row.revision,
            "savedAt": row.updated_at.isoformat(),
            "status": row.status,
            "isArchived": row.is_archived,
            "recipientCount": len(self.eligible(row)),
            "review": row.manual_review,
            "processingData": row.processing_data,
        }

    def announcements(self, search: str = "", archived: bool | None = None) -> list[dict]:
        query = select(Announcement).where(
            Announcement.school_id == self.teacher.school_id,
            Announcement.teacher_id == self.teacher.id,
        )
        if search:
            query = query.where(Announcement.title.ilike(f"%{search}%"))
        if archived is not None:
            query = query.where(Announcement.is_archived == archived)
        return [
            self.announcement_data(row)
            for row in self.session.scalars(
                query.order_by(Announcement.updated_at.desc(), Announcement.id)
            )
        ]

    def check_revision(self, row: Announcement, revision: int) -> None:
        if row.revision != revision:
            raise ServiceError(
                "revision_conflict",
                "This announcement changed. Reload it before saving or approving.",
                409,
            )

    def snapshot(self, row: Announcement) -> None:
        existing = self.session.scalar(
            select(AnnouncementRevision).where(
                AnnouncementRevision.announcement_id == row.id,
                AnnouncementRevision.revision == row.revision,
            )
        )
        if existing is None:
            self.session.add(
                AnnouncementRevision(
                    school_id=row.school_id,
                    announcement_id=row.id,
                    revision=row.revision,
                    snapshot={
                        **self.announcement_data(row),
                        "id": str(row.id),
                        "eligibleRecipientIds": [str(parent.id) for parent in self.eligible(row)],
                    },
                )
            )

    def save_announcement(
        self, body: DraftInput, identifier: UUID | None = None, revision: int | None = None
    ) -> dict:
        row = (
            self.repo.announcement(identifier, lock=True)
            if identifier
            else Announcement(
                id=uuid4(),
                school_id=self.teacher.school_id,
                teacher_id=self.teacher.id,
                revision=1,
                status="draft",
            )
        )
        classes, parents = self.selections(body)
        if identifier:
            self.check_revision(row, revision)
            if row.is_archived or row.status not in {
                "draft",
                "review_required",
                "approved",
                "failed",
            }:
                raise ServiceError(
                    "invalid_transition",
                    "Only active drafts or reviewed announcements can be edited. Duplicate completed records instead.",
                    409,
                )
            changed = (
                row.title,
                row.original_text,
                row.classroom_ids,
                row.audience,
                row.recipient_ids,
                row.priority,
                row.source_language,
            ) != (
                body.title,
                body.text,
                classes,
                body.audience,
                parents,
                body.priority,
                body.language,
            )
            if not changed:
                return self.announcement_data(row)
            self.snapshot(row)
            row.revision += 1
        row.title, row.original_text = body.title, body.text
        row.classroom_ids, row.classroom_id, row.recipient_ids = classes, UUID(classes[0]), parents
        row.audience, row.priority, row.source_language = (
            body.audience,
            body.priority,
            body.language,
        )
        row.processing_data = None
        row.status, row.manual_review, row.approved_at, row.verified_text = (
            "draft",
            None,
            None,
            None,
        )
        self.session.add(row)
        self.audit(
            "announcement.updated" if identifier else "announcement.created",
            row,
            revision=row.revision,
        )
        self.commit()
        return self.announcement_data(row)

    def process(self, identifier: UUID, revision: int) -> dict:
        row = self.repo.announcement(identifier, lock=True)
        self.check_revision(row, revision)
        if row.is_archived:
            raise ServiceError(
                "announcement_archived", "Archived announcements cannot be processed.", 409
            )
        if not self.eligible(row):
            raise ServiceError(
                "no_eligible_recipients",
                "Choose at least one actively enrolled parent with granted consent.",
                422,
            )
        transition(row, "processing")
        self.audit("announcement.processing", row, revision=row.revision)
        extracted, provider, fallback = extract_notice(row.original_text, row.created_at)
        review = Review(
            revision=row.revision,
            event=extracted.eventType or "",
            date=extracted.eventDate or "",
            time=extracted.eventTime or "",
            location=extracted.venue or "",
            numbers=" · ".join(extracted.numbers),
            extracted_title=extracted.title or "",
            event_type=extracted.eventType or "",
            target_classroom=extracted.targetClassroom or "",
            deadline=extracted.deadline or "",
            amounts=" · ".join(extracted.amounts),
            parent_action=extracted.parentAction or "",
            priority=extracted.priority,
        )
        row.manual_review = review.model_dump(by_alias=True)
        row.processing_data = {
            "revision": row.revision,
            "provider": provider,
            "fallbackReason": fallback,
            "reference": row.created_at.isoformat(),
            "timezone": "Asia/Kolkata",
            "extracted": extracted.model_dump(),
            "checks": verify(row.original_text, row.created_at, row.manual_review),
            "aiAssessments": [],
        }
        transition(row, "review_required")
        from app.services.languages import LanguageService

        LanguageService(self.session, self.teacher).initialize(row)
        self.audit("announcement.review_required", row, revision=row.revision, mode="manual")
        self.commit()
        return self.announcement_data(row)

    def save_review(
        self, identifier: UUID, revision: int, review: Review, *, approve: bool = False
    ) -> dict:
        row = self.repo.announcement(identifier, lock=True)
        self.check_revision(row, revision)
        if review.revision != row.revision:
            raise ServiceError(
                "revision_conflict", "Review must refer to the current announcement revision.", 409
            )
        if row.status != "review_required" or row.is_archived:
            raise ServiceError(
                "invalid_transition",
                "Process this draft before entering or approving a manual review.",
                409,
            )
        data = review.model_dump(by_alias=True)
        data["approvedAt"] = None
        if row.processing_data:
            results = verify(row.original_text, row.created_at, data)
            row.processing_data = {**row.processing_data, "checks": results}
            if approve and any(check["status"] == "failed" for check in results):
                raise ServiceError(
                    "critical_verification_failed",
                    "Unresolved critical source conflicts block approval. Save corrections or edit the original announcement and process again.",
                    422,
                )
        if approve:
            try:
                if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", review.date):
                    raise ValueError
                date.fromisoformat(review.date)
                if not re.fullmatch(r"\d{2}:\d{2}", review.time):
                    raise ValueError
                time.fromisoformat(review.time)
            except ValueError:
                raise ServiceError(
                    "approval_requirements", "Confirm a valid absolute date and time in IST.", 422
                ) from None
            if not all([review.event, review.location, review.numbers]) or not all(
                review.checks.model_dump().values()
            ):
                raise ServiceError(
                    "approval_requirements",
                    "Complete event details and all four teacher checks before approval.",
                    422,
                )
            if not self.eligible(row):
                raise ServiceError(
                    "no_eligible_recipients",
                    "No selected parents currently have granted consent and active enrollment.",
                    422,
                )
            from app.services.languages import LanguageService

            approved_versions = LanguageService(self.session, self.teacher).approval_versions(row)
            row.approved_at = utcnow()
            for translation in approved_versions:
                translation.approved_at = row.approved_at
            data["approvedAt"] = row.approved_at.isoformat()
            row.verified_text = row.original_text
            for name in ("event", "date", "time", "location", "numbers", "source_text"):
                verification = self.session.scalar(
                    select(AnnouncementVerification).where(
                        AnnouncementVerification.announcement_id == row.id,
                        AnnouncementVerification.revision == row.revision,
                        AnnouncementVerification.field_name == name,
                    )
                )
                value = row.original_text if name == "source_text" else data[name]
                if verification is None:
                    verification = AnnouncementVerification(
                        school_id=row.school_id,
                        announcement_id=row.id,
                        revision=row.revision,
                        field_name=name,
                    )
                    self.session.add(verification)
                verification.extracted_value, verification.confirmed_value = value, value
                verification.status, verification.verified_by_id, verification.verified_at = (
                    "confirmed",
                    self.teacher.id,
                    row.approved_at,
                )
            transition(row, "approved")
        row.manual_review = data
        self.audit(
            "announcement.approved" if approve else "announcement.review_saved",
            row,
            revision=row.revision,
        )
        self.commit()
        return self.announcement_data(row)

    def duplicate(self, identifier: UUID) -> dict:
        row = self.repo.announcement(identifier)
        active_classes = [
            UUID(value)
            for value in row.classroom_ids or [str(row.classroom_id)]
            if not self.repo.classroom(UUID(value)).is_archived
        ]
        if not active_classes:
            raise ServiceError(
                "classroom_archived",
                "Choose an active classroom before duplicating this announcement.",
                422,
            )
        eligible_ids = {parent.id for parent in self.repo.eligible_recipients(active_classes)}
        body = DraftInput(
            title=f"Copy of {row.title}"[:120],
            text=row.original_text,
            classroom_ids=active_classes,
            audience=row.audience,
            recipient_ids=[
                UUID(value) for value in row.recipient_ids if UUID(value) in eligible_ids
            ],
            priority=row.priority,
            language=row.source_language,
        )
        return self.save_announcement(body)

    def archive_announcement(self, identifier: UUID) -> dict:
        row = self.repo.announcement(identifier, lock=True)
        if row.status != "completed":
            raise ServiceError(
                "invalid_transition", "Only completed announcements can be archived.", 409
            )
        if not row.is_archived:
            row.is_archived = True
            self.audit("announcement.archived", row, revision=row.revision)
            self.commit()
        return self.announcement_data(row)

    def cancel(self, identifier: UUID, revision: int) -> dict:
        row = self.repo.announcement(identifier, lock=True)
        self.check_revision(row, revision)
        transition(row, "cancelled")
        self.audit("announcement.cancelled", row, revision=row.revision)
        self.commit()
        return self.announcement_data(row)

    def deliveries(self) -> list[dict]:
        rows = self.session.execute(
            select(Delivery, ParentContact, Announcement)
            .join(ParentContact, ParentContact.id == Delivery.parent_contact_id)
            .join(Announcement, Announcement.id == Delivery.announcement_id)
            .where(
                Delivery.school_id == self.teacher.school_id,
                Announcement.teacher_id == self.teacher.id,
            )
            .order_by(Delivery.created_at.desc(), Delivery.id)
        ).all()
        result = []
        for delivery, parent, announcement in rows:
            attempts = list(
                self.session.scalars(
                    select(CallAttempt)
                    .where(CallAttempt.delivery_id == delivery.id)
                    .order_by(CallAttempt.attempt_number.desc())
                )
            )
            attempt = attempts[0] if attempts else None
            call = "pending"
            if attempt:
                if attempt.answered_at is not None:
                    call = "answered"
                elif attempt.status in {"ringing", "queued"}:
                    call = "dialling" if attempt.status == "ringing" else "pending"
                elif attempt.status in {"busy", "no_answer"}:
                    call = "unanswered"
                else:
                    call = "failed"
            response = {"acknowledged": "acknowledged", "needs_help": "callback_requested"}.get(
                delivery.acknowledgement_status, "awaiting"
            )
            result.append(
                {
                    "id": delivery.id,
                    "parentId": parent.id,
                    "parentName": parent.name,
                    "language": delivery.language,
                    "call": call,
                    "response": response,
                    "attemptedAt": attempt.started_at.isoformat()
                    if attempt and attempt.started_at
                    else None,
                    "detail": "Stored demonstration delivery. No live call is running.",
                    "announcementTitle": announcement.title,
                }
            )
        return result
