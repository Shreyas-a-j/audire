from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ServiceError
from app.models import Announcement, CallAttempt, CallEvent, Delivery, DeliveryJob, Teacher


class DeliveryRepository:
    def __init__(self, session: Session, teacher: Teacher):
        self.session, self.teacher = session, teacher

    def deliveries(self, announcement_id: UUID | None = None) -> list[Delivery]:
        query = (
            select(Delivery)
            .join(Announcement, Announcement.id == Delivery.announcement_id)
            .where(
                Delivery.school_id == self.teacher.school_id,
                Announcement.teacher_id == self.teacher.id,
            )
        )
        if announcement_id:
            query = query.where(Delivery.announcement_id == announcement_id)
        return list(self.session.scalars(query.order_by(Delivery.created_at.desc(), Delivery.id)))

    def delivery(self, identifier: UUID, *, lock: bool = False) -> Delivery:
        query = (
            select(Delivery)
            .join(Announcement, Announcement.id == Delivery.announcement_id)
            .where(
                Delivery.id == identifier,
                Delivery.school_id == self.teacher.school_id,
                Announcement.teacher_id == self.teacher.id,
            )
        )
        # Lock the announcement first throughout orchestration/event handling.
        row = self.session.scalar(query)
        if row is None:
            raise ServiceError("not_found", "Delivery was not found.", 404)
        if lock:
            self.session.scalar(
                select(Announcement)
                .where(Announcement.id == row.announcement_id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
            row = self.session.scalar(
                select(Delivery)
                .where(Delivery.id == identifier)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        return row

    def attempts(self, delivery: Delivery) -> list[CallAttempt]:
        return list(
            self.session.scalars(
                select(CallAttempt)
                .where(CallAttempt.delivery_id == delivery.id)
                .order_by(CallAttempt.attempt_number.desc())
                .execution_options(populate_existing=True)
            )
        )

    def job(self, delivery: Delivery) -> DeliveryJob | None:
        return self.session.scalar(
            select(DeliveryJob).where(DeliveryJob.delivery_id == delivery.id)
        )

    def event(self, provider: str, key: str) -> CallEvent | None:
        return self.session.scalar(
            select(CallEvent).where(CallEvent.provider == provider, CallEvent.event_key == key)
        )
