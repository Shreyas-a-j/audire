"""Teacher-scoped reads for presentation analytics and sample resumption."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Announcement, CallAttempt, Classroom, Teacher


class InsightRepository:
    def __init__(self, session: Session, teacher: Teacher):
        self.session, self.teacher = session, teacher

    def attempts(self, delivery_ids: list[UUID]) -> list[CallAttempt]:
        return (
            list(
                self.session.scalars(
                    select(CallAttempt).where(CallAttempt.delivery_id.in_(delivery_ids))
                )
            )
            if delivery_ids
            else []
        )

    def lock_teacher(self) -> None:
        self.session.scalar(select(Teacher).where(Teacher.id == self.teacher.id).with_for_update())

    def sample(self, original: str) -> Announcement | None:
        return self.session.scalar(
            select(Announcement)
            .where(
                Announcement.teacher_id == self.teacher.id,
                Announcement.school_id == self.teacher.school_id,
                Announcement.title == "Demo · Parent–teacher meeting",
                Announcement.original_text == original,
                Announcement.is_archived.is_(False),
                Announcement.status.in_(["draft", "review_required", "approved", "dispatching"]),
            )
            .order_by(Announcement.created_at.desc())
            .limit(1)
        )

    def active_classrooms(self) -> list[Classroom]:
        return list(
            self.session.scalars(
                select(Classroom)
                .where(
                    Classroom.school_id == self.teacher.school_id,
                    Classroom.teacher_id == self.teacher.id,
                    Classroom.is_archived.is_(False),
                )
                .order_by(Classroom.name, Classroom.id)
            )
        )
