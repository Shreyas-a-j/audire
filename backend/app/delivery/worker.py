"""PostgreSQL queue worker; simulation transitions are transactional and restart-safe."""

import logging
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ServiceError
from app.db.session import SessionLocal
from app.delivery.policy import next_live_window
from app.delivery.twilio import TwilioProvider
from app.models import (
    Announcement,
    CallAttempt,
    CallEvent,
    Delivery,
    DeliveryJob,
    ParentContact,
    Teacher,
)
from app.services.delivery import TERMINAL, DeliveryService
from app.services.demo_session import utcnow

HEARTBEAT = Path("/tmp/audire-delivery-worker")
logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class LiveWork:
    attempt_id: UUID
    cancel: bool = False


def run_once(
    session: Session, settings: Settings | None = None, now: datetime | None = None
) -> LiveWork | bool:
    settings, now = settings or get_settings(), now or utcnow()
    # Announcement-first row locking matches API operations. SKIP LOCKED permits
    # another worker to advance a different announcement without double claiming.
    announcement = session.scalar(
        select(Announcement)
        .join(Delivery, Delivery.announcement_id == Announcement.id)
        .join(DeliveryJob, DeliveryJob.delivery_id == Delivery.id)
        .where(
            DeliveryJob.status.in_(["queued", "waiting", "submitting", "cancel_requested"]),
            DeliveryJob.available_at <= now,
        )
        .order_by(DeliveryJob.available_at, DeliveryJob.id)
        .with_for_update(of=Announcement, skip_locked=True)
        .limit(1)
    )
    if announcement is None:
        return False
    service = DeliveryService(session, session.get(Teacher, announcement.teacher_id), settings, now)
    job = session.scalar(
        select(DeliveryJob)
        .join(Delivery, Delivery.id == DeliveryJob.delivery_id)
        .where(
            Delivery.announcement_id == announcement.id,
            DeliveryJob.status.in_(["queued", "waiting", "submitting", "cancel_requested"]),
            DeliveryJob.available_at <= now,
        )
        .order_by(DeliveryJob.available_at, DeliveryJob.id)
        .with_for_update(of=DeliveryJob)
        .limit(1)
    )
    delivery = service.repo.delivery(job.delivery_id, lock=True)
    attempt = next(iter(service.repo.attempts(delivery)), None)
    if job.status == "cancel_requested" and attempt and attempt.provider_call_id:
        # No outbound redial. Only an existing provider call may be terminated.
        job.status, job.available_at = "submitting", now + timedelta(seconds=30)
        return LiveWork(attempt.id, cancel=True)
    if error := service.policy_error(delivery):
        service.cancel_delivery(delivery, error)
        service.settle(announcement)
        return True
    if job.status == "submitting":
        job.status, job.last_error = "reconcile", "provider_submission_unknown"
        service.workspace.audit("delivery.reconciliation_required", delivery)
        return True
    if job.status == "queued":
        if delivery.acknowledgement_status == "acknowledged":
            job.status = "done"
            service.settle(announcement)
            return True
        if delivery.delivery_mode == "live":
            available = next_live_window(now, settings)
            if available > now:
                job.available_at = available
                return True
        number = attempt.attempt_number + 1 if attempt else 1
        if number > settings.delivery_max_attempts:
            job.status, job.last_error, delivery.status = "done", "attempt_limit", "failed"
            service.settle(announcement)
            return True
        attempt = CallAttempt(
            id=uuid4(),
            delivery_id=delivery.id,
            attempt_number=number,
            provider="simulator" if delivery.delivery_mode == "simulation" else "twilio",
            status="dialling",
            started_at=now,
            last_sequence=1,
            provider_sequence=-1,
            repeat_count=0,
        )
        session.add(attempt)
        session.flush()
        session.add(
            CallEvent(
                school_id=delivery.school_id,
                delivery_id=delivery.id,
                call_attempt_id=attempt.id,
                provider="worker",
                event_key=f"dialling:{attempt.id}",
                kind="dialling",
                accepted=True,
            )
        )
        delivery.status = "in_progress"
        job.status, job.available_at = (
            ("waiting", now + timedelta(seconds=1))
            if delivery.delivery_mode == "simulation"
            else ("submitting", now + timedelta(seconds=30))
        )
        service.workspace.audit(
            "delivery.dialling", delivery, attempt=number, mode=delivery.delivery_mode
        )
        return LiveWork(attempt.id) if delivery.delivery_mode == "live" else True
    if attempt is None:
        job.status, job.last_error = "reconcile", "missing_attempt"
    elif attempt.status in TERMINAL:
        job.status = "done"
        service.settle(announcement)
    elif delivery.delivery_mode == "simulation":
        action = (
            "ringing"
            if attempt.status == "dialling"
            else "no_answer"
            if attempt.status == "ringing"
            else "end"
        )
        service.apply(delivery, attempt, action, "worker", f"{action}:{attempt.id}")
    else:
        # A lost callback must never cause an unverified second live call.
        job.status, job.last_error = "reconcile", "provider_status_unconfirmed"
        service.workspace.audit("delivery.reconciliation_required", delivery)
    return True


def perform_live(work: LiveWork, settings: Settings) -> None:
    # First transaction rechecks current policy. The submitting marker was already
    # committed. A crash/timeout after this point requires manual reconciliation.
    with SessionLocal.begin() as session:
        attempt = session.get(CallAttempt, work.attempt_id)
        delivery = session.get(Delivery, attempt.delivery_id)
        announcement = session.get(Announcement, delivery.announcement_id)
        service = DeliveryService(session, session.get(Teacher, announcement.teacher_id), settings)
        delivery = service.repo.delivery(delivery.id, lock=True)
        session.refresh(attempt)
        if not work.cancel and (
            delivery.status == "cancelled"
            or attempt.status in TERMINAL
            or service.repo.job(delivery).status != "submitting"
        ):
            return
        if not work.cancel and (error := service.policy_error(delivery)):
            service.cancel_delivery(delivery, error)
            return
        parent = session.get(ParentContact, delivery.parent_contact_id)
        destination, existing_sid = parent.phone_e164, attempt.provider_call_id
    provider = TwilioProvider(settings)
    receipt, error_code = None, None
    try:
        if work.cancel:
            provider.end_call(existing_sid)
        else:
            receipt = provider.place_call(destination, str(work.attempt_id))
    except ServiceError as error:
        error_code = error.code
    with SessionLocal.begin() as session:
        attempt = session.get(CallAttempt, work.attempt_id)
        delivery = session.get(Delivery, attempt.delivery_id)
        announcement = session.get(Announcement, delivery.announcement_id)
        service = DeliveryService(session, session.get(Teacher, announcement.teacher_id), settings)
        delivery = service.repo.delivery(delivery.id, lock=True)
        session.refresh(attempt)
        job = service.repo.job(delivery)
        if error_code:
            job.status, job.last_error = "reconcile", error_code
            if (
                error_code == "provider_call_rejected"
                and not work.cancel
                and not attempt.provider_call_id
            ):
                service.finish(delivery, attempt, job, "failed")
                attempt.error_code = error_code
        elif work.cancel:
            service.finish(delivery, attempt, job, "cancelled")
        elif receipt:
            if attempt.provider_call_id and attempt.provider_call_id != receipt.call_sid:
                job.status, job.last_error = "reconcile", "call_identifier_conflict"
            else:
                attempt.provider_call_id = receipt.call_sid
                if delivery.status == "cancelled" or service.policy_error(delivery):
                    job.status, job.available_at = "cancel_requested", utcnow()
                elif attempt.status not in TERMINAL:
                    job.status, job.available_at = "waiting", utcnow() + timedelta(seconds=90)
                service.workspace.audit(
                    "delivery.live_call_submitted", delivery, attempt=attempt.attempt_number
                )
        service.settle(announcement)


def main() -> None:
    if "--healthcheck" in sys.argv:
        if not HEARTBEAT.exists() or time.time() - HEARTBEAT.stat().st_mtime > 20:
            raise SystemExit(1)
        return
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    settings = get_settings()
    while True:
        work = False
        try:
            with SessionLocal.begin() as session:
                work = run_once(session, settings)
            if isinstance(work, LiveWork):
                perform_live(work, settings)
            HEARTBEAT.touch()
        except Exception:
            logger.error("Delivery worker cycle failed; transaction rolled back")
        time.sleep(0.25 if work else 1)


if __name__ == "__main__":
    main()
