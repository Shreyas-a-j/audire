from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    Announcement,
    CallAttempt,
    Classroom,
    Delivery,
    ParentContact,
    School,
    Teacher,
)


class DemoRepository:
    def __init__(self, session: Session):
        self.session = session

    def school(self) -> School | None:
        return self.session.scalar(
            select(School).where(School.code == "AUDIRE-DEMO", School.is_demo.is_(True))
        )

    def summary(self, school: School) -> dict:
        def count(model: type) -> int:
            return (
                self.session.scalar(
                    select(func.count()).select_from(model).where(model.school_id == school.id)
                )
                or 0
            )

        teacher = self.session.scalar(
            select(Teacher).where(Teacher.school_id == school.id).order_by(Teacher.email)
        )
        languages = self.session.execute(
            select(ParentContact.preferred_language, func.count())
            .where(ParentContact.school_id == school.id)
            .group_by(ParentContact.preferred_language)
        ).all()
        announcements = self.session.execute(
            select(Announcement.title, Classroom.name, Announcement.status)
            .join(Classroom, Announcement.classroom_id == Classroom.id)
            .where(Announcement.school_id == school.id)
            .order_by(Announcement.created_at, Announcement.id)
            .limit(3)
        ).all()
        answered = (
            self.session.scalar(
                select(func.count())
                .select_from(CallAttempt)
                .join(Delivery)
                .where(Delivery.school_id == school.id, CallAttempt.answered_at.is_not(None))
            )
            or 0
        )
        acknowledged = (
            self.session.scalar(
                select(func.count())
                .select_from(Delivery)
                .where(
                    Delivery.school_id == school.id,
                    Delivery.acknowledgement_status == "acknowledged",
                )
            )
            or 0
        )
        return {
            "demo_mode": True,
            "school": {"name": school.name, "timezone": school.timezone},
            "teacher_name": teacher.name if teacher else "No teacher",
            "classrooms": count(Classroom),
            "parent_contacts": count(ParentContact),
            "announcements_count": count(Announcement),
            "deliveries": count(Delivery),
            "answered_calls": answered,
            "acknowledged_deliveries": acknowledged,
            "language_preferences": dict(languages),
            "announcements": [
                {"title": title, "classroom": classroom, "status": status}
                for title, classroom, status in announcements
            ],
        }
