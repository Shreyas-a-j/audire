"""School-scoped persistence queries shared by CRUD and consent eligibility."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ServiceError
from app.models import Announcement, Classroom, Enrollment, ParentContact, School, Teacher


class WorkspaceRepository:
    def __init__(self, session: Session, teacher: Teacher):
        self.session, self.teacher = session, teacher
        self.school_id = teacher.school_id

    def classroom(self, identifier: UUID, *, lock: bool = False) -> Classroom:
        query = select(Classroom).where(
            Classroom.id == identifier,
            Classroom.school_id == self.school_id,
            Classroom.teacher_id == self.teacher.id,
        )
        row = self.session.scalar(
            query.with_for_update().execution_options(populate_existing=True) if lock else query
        )
        if row is None:
            raise ServiceError("not_found", "Classroom was not found.", 404)
        return row

    def parent(self, identifier: UUID, *, lock: bool = False) -> ParentContact:
        query = select(ParentContact).where(
            ParentContact.id == identifier,
            ParentContact.school_id == self.school_id,
            ParentContact.is_demo.is_(self.session.get(School, self.school_id).is_demo),
        )
        row = self.session.scalar(
            query.with_for_update().execution_options(populate_existing=True) if lock else query
        )
        if row is None:
            raise ServiceError("not_found", "Parent was not found.", 404)
        return row

    def announcement(self, identifier: UUID, *, lock: bool = False) -> Announcement:
        query = select(Announcement).where(
            Announcement.id == identifier,
            Announcement.school_id == self.school_id,
            Announcement.teacher_id == self.teacher.id,
        )
        row = self.session.scalar(
            query.with_for_update().execution_options(populate_existing=True) if lock else query
        )
        if row is None:
            raise ServiceError("not_found", "Announcement was not found.", 404)
        return row

    def enrolled_classrooms(self, parent_id: UUID) -> list[UUID]:
        return list(
            self.session.scalars(
                select(Enrollment.classroom_id).where(
                    Enrollment.school_id == self.school_id,
                    Enrollment.parent_contact_id == parent_id,
                    Enrollment.is_active.is_(True),
                )
            )
        )

    def eligible_recipients(
        self, classroom_ids: list[UUID], recipient_ids: list[UUID] | None = None
    ) -> list[ParentContact]:
        query = (
            select(ParentContact)
            .join(Enrollment, Enrollment.parent_contact_id == ParentContact.id)
            .join(Classroom, Classroom.id == Enrollment.classroom_id)
            .where(
                ParentContact.school_id == self.school_id,
                ParentContact.is_demo.is_(self.session.get(School, self.school_id).is_demo),
                ParentContact.consent_status == "granted",
                Enrollment.school_id == self.school_id,
                Enrollment.is_active.is_(True),
                Classroom.teacher_id == self.teacher.id,
                Classroom.is_archived.is_(False),
                Classroom.id.in_(classroom_ids),
            )
        )
        if recipient_ids is not None:
            query = query.where(ParentContact.id.in_(recipient_ids))
        return list(self.session.scalars(query.distinct().order_by(ParentContact.id)))
