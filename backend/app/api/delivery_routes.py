from typing import Literal
from uuid import UUID

from fastapi import APIRouter
from fastapi.responses import FileResponse

from app.api.workspace_routes import Actor, Configuration, Database
from app.api.workspace_schemas import DispatchInput, RetryDeliveryInput, SimulationEventInput
from app.core.errors import ServiceError
from app.models import Announcement
from app.services.delivery import DeliveryService

router = APIRouter(prefix="/api/v1", tags=["delivery"])


@router.post("/announcements/{identifier}/dispatch")
def dispatch(
    identifier: UUID,
    body: DispatchInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return DeliveryService(session, teacher, settings).dispatch(
        identifier, body.revision, body.mode
    )


@router.get("/delivery-summary")
def summary(
    session: Database,
    teacher: Actor,
    settings: Configuration,
    announcementId: UUID | None = None,
    mode: Literal["simulation", "live", "fixture"] | None = None,
) -> dict:
    return DeliveryService(session, teacher, settings).summary(announcementId, mode)


@router.get("/deliveries/{identifier}")
def detail(identifier: UUID, session: Database, teacher: Actor, settings: Configuration) -> dict:
    service = DeliveryService(session, teacher, settings)
    return service.data(service.repo.delivery(identifier), details=True)


@router.post("/deliveries/{identifier}/events")
def simulate_event(
    identifier: UUID,
    body: SimulationEventInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return DeliveryService(session, teacher, settings).simulation_event(
        identifier, body.attempt_id, body.expected_sequence, body.action, body.event_id
    )


@router.post("/deliveries/{identifier}/retry")
def retry(
    identifier: UUID,
    body: RetryDeliveryInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return DeliveryService(session, teacher, settings).retry(identifier, body.attempt_id)


@router.post("/deliveries/{identifier}/cancel")
def cancel(identifier: UUID, session: Database, teacher: Actor, settings: Configuration) -> dict:
    service = DeliveryService(session, teacher, settings)
    row = service.repo.delivery(identifier, lock=True)
    if row.delivery_mode == "fixture":
        raise ServiceError("historical_record", "Historical fixtures cannot be cancelled.", 409)
    service.cancel_delivery(row, "teacher_cancelled")
    service.settle(service.session.get(Announcement, row.announcement_id))
    service.workspace.commit()
    return service.data(row)


@router.get("/deliveries/{identifier}/audio")
def audio(
    identifier: UUID, attemptId: UUID, session: Database, teacher: Actor, settings: Configuration
) -> FileResponse:
    path = DeliveryService(session, teacher, settings).simulation_audio(identifier, attemptId)
    return FileResponse(
        path, media_type="audio/wav", headers={"Cache-Control": "private, no-store"}
    )
