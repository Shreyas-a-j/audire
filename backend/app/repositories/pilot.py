"""Tenant-scoped queries for the controlled operator workspace."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.errors import ServiceError
from app.models import Classroom, DemoSession, ParentContact, School, Teacher

PILOT_CODE = "AUDIRE-PILOT"


class PilotRepository:
    def __init__(self, session: Session):
        self.session = session

    def session_teacher(self, token_hash: str, now: datetime) -> Teacher | None:
        return self.session.scalar(
            select(Teacher)
            .join(DemoSession, DemoSession.teacher_id == Teacher.id)
            .join(School, School.id == Teacher.school_id)
            .where(
                DemoSession.token_hash == token_hash,
                DemoSession.expires_at > now,
                DemoSession.school_id == School.id,
                Teacher.is_active.is_(True),
                School.code == PILOT_CODE,
                School.is_demo.is_(False),
            )
        )

    def setup_school(self) -> School | None:
        self.session.execute(text("SELECT pg_advisory_xact_lock(81729304)"))
        return self.session.scalar(select(School).where(School.code == PILOT_CODE))

    def teacher(self, school_id: UUID) -> Teacher | None:
        return self.session.scalar(select(Teacher).where(Teacher.school_id == school_id))

    def lock_teacher(self, teacher: Teacher) -> None:
        self.session.scalar(select(Teacher).where(Teacher.id == teacher.id).with_for_update())

    def contacts(self, school_id: UUID) -> list[ParentContact]:
        return list(
            self.session.scalars(
                select(ParentContact)
                .where(ParentContact.school_id == school_id)
                .order_by(ParentContact.contact_reference)
            )
        )

    def classroom(self, teacher: Teacher) -> Classroom:
        row = self.session.scalar(
            select(Classroom).where(
                Classroom.school_id == teacher.school_id,
                Classroom.teacher_id == teacher.id,
                Classroom.is_archived.is_(False),
            )
        )
        if row is None:
            raise ServiceError(
                "pilot_classroom_unavailable", "The active pilot classroom is unavailable.", 422
            )
        return row
