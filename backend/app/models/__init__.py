"""Domain schema. Public state values are strings with database CHECK constraints."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, Entity


def states(column: str, values: str) -> CheckConstraint:
    options = ", ".join(repr(value) for value in values.split())
    return CheckConstraint(f"{column} IN ({options})", name=f"{column}_values")


class School(Entity, Base):
    __tablename__ = "schools"
    __table_args__ = (states("default_language", "en hi kn"),)
    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    timezone: Mapped[str] = mapped_column(String(50), default="Asia/Kolkata")
    default_language: Mapped[str] = mapped_column(String(10), default="en")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    teachers: Mapped[list["Teacher"]] = relationship(back_populates="school")
    classrooms: Mapped[list["Classroom"]] = relationship(back_populates="school")
    parents: Mapped[list["ParentContact"]] = relationship(back_populates="school")


class Teacher(Entity, Base):
    __tablename__ = "teachers"
    __table_args__ = (
        UniqueConstraint("id", "school_id"),
        UniqueConstraint("school_id", "email"),
        states("preferred_language", "en hi kn"),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    preferred_language: Mapped[str] = mapped_column(String(10), default="en")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    school: Mapped[School] = relationship(back_populates="teachers")
    classrooms: Mapped[list["Classroom"]] = relationship(
        back_populates="teacher", foreign_keys="Classroom.teacher_id"
    )
    announcements: Mapped[list["Announcement"]] = relationship(
        back_populates="teacher", foreign_keys="Announcement.teacher_id"
    )


class Classroom(Entity, Base):
    __tablename__ = "classrooms"
    __table_args__ = (
        UniqueConstraint("id", "school_id"),
        UniqueConstraint("school_id", "name", "academic_year"),
        ForeignKeyConstraint(["teacher_id", "school_id"], ["teachers.id", "teachers.school_id"]),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    teacher_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    name: Mapped[str] = mapped_column(String(80))
    academic_year: Mapped[str] = mapped_column(String(20))
    room: Mapped[str] = mapped_column(String(80), default="", server_default="")
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    school: Mapped[School] = relationship(back_populates="classrooms")
    teacher: Mapped[Teacher] = relationship(back_populates="classrooms", foreign_keys=[teacher_id])
    enrollments: Mapped[list["Enrollment"]] = relationship(
        back_populates="classroom", foreign_keys="Enrollment.classroom_id"
    )
    announcements: Mapped[list["Announcement"]] = relationship(
        back_populates="classroom", foreign_keys="Announcement.classroom_id"
    )


class ParentContact(Entity, Base):
    __tablename__ = "parent_contacts"
    __table_args__ = (
        UniqueConstraint("id", "school_id"),
        UniqueConstraint("school_id", "contact_reference"),
        UniqueConstraint("school_id", "phone_e164"),
        states("preferred_language", "en hi kn"),
        states("consent_status", "unknown granted revoked"),
        CheckConstraint(
            "consent_status != 'granted' OR (consented_at IS NOT NULL AND consent_source IS NOT NULL)",
            name="consent_evidence",
        ),
        CheckConstraint(
            "consent_status != 'revoked' OR consent_revoked_at IS NOT NULL",
            name="revocation_evidence",
        ),
        CheckConstraint(
            "(is_demo AND phone_e164 IS NULL) OR (NOT is_demo AND phone_e164 IS NOT NULL)",
            name="demo_is_not_dialable",
        ),
        CheckConstraint(
            "phone_e164 IS NULL OR phone_e164 ~ '^\\+[1-9][0-9]{6,14}$'",
            name="phone_shape",
        ),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    contact_reference: Mapped[str] = mapped_column(String(80))
    student_name: Mapped[str] = mapped_column(String(120), default="", server_default="")
    phone_e164: Mapped[str | None] = mapped_column(String(16))
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    preferred_language: Mapped[str] = mapped_column(String(10), default="en")
    consent_status: Mapped[str] = mapped_column(String(20), default="unknown")
    consented_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    consent_source: Mapped[str | None] = mapped_column(String(200))
    consent_revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    school: Mapped[School] = relationship(back_populates="parents")
    enrollments: Mapped[list["Enrollment"]] = relationship(
        back_populates="parent", foreign_keys="Enrollment.parent_contact_id"
    )
    deliveries: Mapped[list["Delivery"]] = relationship(
        back_populates="parent", foreign_keys="Delivery.parent_contact_id"
    )


class Enrollment(Entity, Base):
    __tablename__ = "enrollments"
    __table_args__ = (
        UniqueConstraint("classroom_id", "parent_contact_id", "student_reference"),
        ForeignKeyConstraint(
            ["classroom_id", "school_id"], ["classrooms.id", "classrooms.school_id"]
        ),
        ForeignKeyConstraint(
            ["parent_contact_id", "school_id"], ["parent_contacts.id", "parent_contacts.school_id"]
        ),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    classroom_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    parent_contact_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    student_reference: Mapped[str] = mapped_column(String(80))
    student_name: Mapped[str] = mapped_column(String(120))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    classroom: Mapped[Classroom] = relationship(
        back_populates="enrollments", foreign_keys=[classroom_id]
    )
    parent: Mapped[ParentContact] = relationship(
        back_populates="enrollments", foreign_keys=[parent_contact_id]
    )


class Announcement(Entity, Base):
    __tablename__ = "announcements"
    __table_args__ = (
        UniqueConstraint("id", "school_id"),
        ForeignKeyConstraint(["teacher_id", "school_id"], ["teachers.id", "teachers.school_id"]),
        ForeignKeyConstraint(
            ["classroom_id", "school_id"], ["classrooms.id", "classrooms.school_id"]
        ),
        states(
            "status",
            "draft processing review_required approved dispatching completed failed cancelled",
        ),
        states("source_language", "en hi kn"),
        states("priority", "standard important urgent"),
        states("audience", "all selected"),
        CheckConstraint("revision >= 1", name="positive_revision"),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    teacher_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    classroom_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    title: Mapped[str] = mapped_column(String(200))
    original_text: Mapped[str] = mapped_column(Text)
    processing_data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    verified_text: Mapped[str | None] = mapped_column(Text)
    source_language: Mapped[str] = mapped_column(String(10), default="en")
    status: Mapped[str] = mapped_column(String(30), default="draft", index=True)
    revision: Mapped[int] = mapped_column(Integer, default=1)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    priority: Mapped[str] = mapped_column(String(20), default="standard", server_default="standard")
    audience: Mapped[str] = mapped_column(String(20), default="all", server_default="all")
    classroom_ids: Mapped[list[str]] = mapped_column(
        JSON, default=list, server_default=text("'[]'")
    )
    recipient_ids: Mapped[list[str]] = mapped_column(
        JSON, default=list, server_default=text("'[]'")
    )
    manual_review: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    teacher: Mapped[Teacher] = relationship(
        back_populates="announcements", foreign_keys=[teacher_id]
    )
    classroom: Mapped[Classroom] = relationship(
        back_populates="announcements", foreign_keys=[classroom_id]
    )
    verifications: Mapped[list["AnnouncementVerification"]] = relationship(
        back_populates="announcement", foreign_keys="AnnouncementVerification.announcement_id"
    )
    translations: Mapped[list["Translation"]] = relationship(
        back_populates="announcement", foreign_keys="Translation.announcement_id"
    )
    deliveries: Mapped[list["Delivery"]] = relationship(
        back_populates="announcement", foreign_keys="Delivery.announcement_id"
    )


class AnnouncementVerification(Entity, Base):
    __tablename__ = "announcement_verifications"
    __table_args__ = (
        UniqueConstraint("announcement_id", "revision", "field_name"),
        ForeignKeyConstraint(
            ["announcement_id", "school_id"], ["announcements.id", "announcements.school_id"]
        ),
        ForeignKeyConstraint(
            ["verified_by_id", "school_id"], ["teachers.id", "teachers.school_id"]
        ),
        states("status", "pending confirmed corrected rejected"),
        CheckConstraint("revision >= 1", name="positive_revision"),
        CheckConstraint(
            "status = 'pending' OR (verified_by_id IS NOT NULL AND verified_at IS NOT NULL)",
            name="verification_evidence",
        ),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    announcement_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    revision: Mapped[int] = mapped_column(Integer)
    field_name: Mapped[str] = mapped_column(String(80))
    extracted_value: Mapped[str] = mapped_column(Text)
    confirmed_value: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    verified_by_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    announcement: Mapped[Announcement] = relationship(
        back_populates="verifications", foreign_keys=[announcement_id]
    )
    verified_by: Mapped[Teacher | None] = relationship(foreign_keys=[verified_by_id])


class Translation(Entity, Base):
    __tablename__ = "translations"
    __table_args__ = (
        UniqueConstraint("announcement_id", "revision", "language"),
        UniqueConstraint("id", "announcement_id", "school_id", "revision", "language"),
        ForeignKeyConstraint(
            ["announcement_id", "school_id"], ["announcements.id", "announcements.school_id"]
        ),
        ForeignKeyConstraint(
            ["reviewed_by_id", "school_id"],
            ["teachers.id", "teachers.school_id"],
            name="fk_translation_reviewer_school",
        ),
        CheckConstraint("content_version >= 1", name="translation_content_version"),
        CheckConstraint(
            "reviewed_at IS NULL OR reviewed_by_id IS NOT NULL", name="translation_review_evidence"
        ),
        CheckConstraint(
            "approved_at IS NULL OR reviewed_at IS NOT NULL", name="translation_approval_evidence"
        ),
        CheckConstraint(
            "audio_duration IS NULL OR audio_duration > 0", name="translation_audio_duration"
        ),
        states("language", "en hi kn"),
        states("status", "pending ready failed"),
        CheckConstraint("revision >= 1", name="positive_revision"),
        CheckConstraint("status != 'ready' OR translated_text IS NOT NULL", name="ready_has_text"),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    announcement_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    revision: Mapped[int] = mapped_column(Integer)
    language: Mapped[str] = mapped_column(String(10))
    translated_text: Mapped[str | None] = mapped_column(Text)
    audio_uri: Mapped[str | None] = mapped_column(Text)
    provider: Mapped[str] = mapped_column(String(80), default="demo")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    content_version: Mapped[int] = mapped_column(Integer, default=1, server_default="1")
    back_translated_text: Mapped[str | None] = mapped_column(Text)
    back_translation_provider: Mapped[str | None] = mapped_column(String(80))
    verification_data: Mapped[list[dict] | None] = mapped_column(JSON)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    audio_provider: Mapped[str | None] = mapped_column(String(80))
    audio_cache_key: Mapped[str | None] = mapped_column(String(64))
    audio_settings: Mapped[dict | None] = mapped_column(JSON)
    audio_duration: Mapped[float | None] = mapped_column(Float)
    preparation_error: Mapped[str | None] = mapped_column(Text)
    announcement: Mapped[Announcement] = relationship(
        back_populates="translations", foreign_keys=[announcement_id]
    )
    deliveries: Mapped[list["Delivery"]] = relationship(
        back_populates="translation", foreign_keys="Delivery.translation_id"
    )


class Delivery(Entity, Base):
    __tablename__ = "deliveries"
    __table_args__ = (
        UniqueConstraint("id", "school_id"),
        UniqueConstraint("announcement_id", "revision", "parent_contact_id", "channel"),
        ForeignKeyConstraint(
            ["announcement_id", "school_id"], ["announcements.id", "announcements.school_id"]
        ),
        ForeignKeyConstraint(
            ["parent_contact_id", "school_id"], ["parent_contacts.id", "parent_contacts.school_id"]
        ),
        ForeignKeyConstraint(
            ["translation_id", "announcement_id", "school_id", "revision", "language"],
            [
                "translations.id",
                "translations.announcement_id",
                "translations.school_id",
                "translations.revision",
                "translations.language",
            ],
        ),
        states("delivery_mode", "fixture simulation live"),
        states("language", "en hi kn"),
        states("channel", "phone"),
        states("status", "pending queued in_progress completed failed cancelled"),
        states("acknowledgement_status", "pending acknowledged declined needs_help"),
        CheckConstraint("revision >= 1", name="positive_revision"),
        CheckConstraint(
            "acknowledgement_status != 'acknowledged' OR acknowledged_at IS NOT NULL",
            name="acknowledgement_evidence",
        ),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    announcement_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    parent_contact_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    translation_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, index=True)
    revision: Mapped[int] = mapped_column(Integer)
    language: Mapped[str] = mapped_column(String(10))
    delivery_mode: Mapped[str] = mapped_column(
        String(20), default="fixture", server_default="fixture"
    )
    callback_requested_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    channel: Mapped[str] = mapped_column(String(20), default="phone")
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    acknowledgement_status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    announcement: Mapped[Announcement] = relationship(
        back_populates="deliveries", foreign_keys=[announcement_id]
    )
    parent: Mapped[ParentContact] = relationship(
        back_populates="deliveries", foreign_keys=[parent_contact_id]
    )
    translation: Mapped[Translation | None] = relationship(
        back_populates="deliveries", foreign_keys=[translation_id]
    )
    attempts: Mapped[list["CallAttempt"]] = relationship(
        back_populates="delivery", foreign_keys="CallAttempt.delivery_id"
    )
    responses: Mapped[list["ParentResponse"]] = relationship(
        back_populates="delivery", foreign_keys="ParentResponse.delivery_id"
    )


class CallAttempt(Entity, Base):
    __tablename__ = "call_attempts"
    __table_args__ = (
        UniqueConstraint("delivery_id", "attempt_number"),
        UniqueConstraint("id", "delivery_id"),
        UniqueConstraint("provider", "provider_call_id"),
        states(
            "status",
            "queued dialling ringing answered completed busy no_answer declined failed cancelled",
        ),
        CheckConstraint("attempt_number >= 1", name="positive_attempt"),
        CheckConstraint(
            "duration_seconds IS NULL OR duration_seconds >= 0", name="nonnegative_duration"
        ),
        CheckConstraint(
            "status != 'answered' OR answered_at IS NOT NULL", name="answered_evidence"
        ),
        CheckConstraint(
            "ended_at IS NULL OR started_at IS NULL OR ended_at >= started_at", name="time_order"
        ),
    )
    delivery_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("deliveries.id"), index=True)
    attempt_number: Mapped[int] = mapped_column(Integer)
    provider: Mapped[str] = mapped_column(String(80), default="demo")
    provider_call_id: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(20), default="queued", index=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    last_sequence: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    provider_sequence: Mapped[int] = mapped_column(Integer, default=-1, server_default="-1")
    repeat_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    error_code: Mapped[str | None] = mapped_column(String(80))
    delivery: Mapped[Delivery] = relationship(back_populates="attempts", foreign_keys=[delivery_id])
    responses: Mapped[list["ParentResponse"]] = relationship(
        back_populates="call_attempt", foreign_keys="ParentResponse.call_attempt_id"
    )


class ParentResponse(Entity, Base):
    __tablename__ = "parent_responses"
    __table_args__ = (
        ForeignKeyConstraint(
            ["call_attempt_id", "delivery_id"], ["call_attempts.id", "call_attempts.delivery_id"]
        ),
        states("response_type", "acknowledged declined needs_help"),
        states("source", "dtmf speech teacher demo"),
    )
    delivery_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("deliveries.id"), index=True)
    call_attempt_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, index=True)
    response_reference: Mapped[str] = mapped_column(String(200), unique=True)
    response_type: Mapped[str] = mapped_column(String(20))
    source: Mapped[str] = mapped_column(String(20))
    raw_value: Mapped[str | None] = mapped_column(Text)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    delivery: Mapped[Delivery] = relationship(
        back_populates="responses", foreign_keys=[delivery_id]
    )
    call_attempt: Mapped[CallAttempt | None] = relationship(
        back_populates="responses", foreign_keys=[call_attempt_id]
    )


class AuditEvent(Entity, Base):
    __tablename__ = "audit_events"
    __table_args__ = (
        ForeignKeyConstraint(
            ["actor_teacher_id", "school_id"], ["teachers.id", "teachers.school_id"]
        ),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    actor_teacher_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    action: Mapped[str] = mapped_column(String(100), index=True)
    entity_type: Mapped[str] = mapped_column(String(80))
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    event_data: Mapped[dict[str, Any]] = mapped_column(
        JSON, default=dict, server_default=text("'{}'")
    )
    actor: Mapped[Teacher | None] = relationship(foreign_keys=[actor_teacher_id])


class DemoSession(Entity, Base):
    __tablename__ = "demo_sessions"
    __table_args__ = (
        ForeignKeyConstraint(["teacher_id", "school_id"], ["teachers.id", "teachers.school_id"]),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    teacher_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class AnnouncementRevision(Entity, Base):
    __tablename__ = "announcement_revisions"
    __table_args__ = (
        UniqueConstraint("announcement_id", "revision"),
        ForeignKeyConstraint(
            ["announcement_id", "school_id"], ["announcements.id", "announcements.school_id"]
        ),
        CheckConstraint("revision >= 1", name="positive_revision"),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    announcement_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    revision: Mapped[int] = mapped_column(Integer)
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSON)


class DeliveryJob(Entity, Base):
    __tablename__ = "delivery_jobs"
    __table_args__ = (
        UniqueConstraint("delivery_id"),
        ForeignKeyConstraint(
            ["delivery_id", "school_id"], ["deliveries.id", "deliveries.school_id"]
        ),
        states("status", "queued waiting submitting done cancelled reconcile cancel_requested"),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    delivery_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    status: Mapped[str] = mapped_column(
        String(20), default="queued", server_default="queued", index=True
    )
    available_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    last_error: Mapped[str | None] = mapped_column(String(80))


class CallEvent(Entity, Base):
    __tablename__ = "call_events"
    __table_args__ = (
        UniqueConstraint("provider", "event_key"),
        ForeignKeyConstraint(
            ["delivery_id", "school_id"], ["deliveries.id", "deliveries.school_id"]
        ),
        ForeignKeyConstraint(
            ["call_attempt_id", "delivery_id"], ["call_attempts.id", "call_attempts.delivery_id"]
        ),
    )
    school_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("schools.id"), index=True)
    delivery_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    call_attempt_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    provider: Mapped[str] = mapped_column(String(40))
    event_key: Mapped[str] = mapped_column(String(200))
    kind: Mapped[str] = mapped_column(String(32))
    expected_sequence: Mapped[int | None] = mapped_column(Integer)
    accepted: Mapped[bool] = mapped_column(Boolean, default=False)
    reason: Mapped[str | None] = mapped_column(String(80))
