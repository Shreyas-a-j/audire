"""Provider-authenticated callbacks. No demonstration cookie is accepted here."""

import hmac
import re
from urllib.parse import parse_qs
from uuid import UUID

from fastapi import APIRouter, Request, Response
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.workspace_routes import Configuration, Database
from app.core.config import Settings
from app.core.errors import ServiceError
from app.delivery.policy import live_ready
from app.delivery.twilio import media_token, public_url, twiml, validate_signature
from app.models import Announcement, CallAttempt, Delivery, Teacher
from app.services.delivery import DeliveryService
from app.services.demo_session import utcnow

router = APIRouter(prefix="/api/v1/telephony/twilio", tags=["signed-telephony"])


async def authenticated(request: Request, settings: Settings, path: str) -> dict[str, str]:
    if not live_ready(settings):
        raise ServiceError("live_calling_disabled", "Live webhook handling is disabled.", 403)
    raw = await request.body()
    if len(raw) > 64000 or not request.headers.get("content-type", "").startswith(
        "application/x-www-form-urlencoded"
    ):
        raise ServiceError("invalid_webhook", "Use a bounded form-encoded webhook.", 400)
    try:
        values = parse_qs(
            raw.decode(), keep_blank_values=True, strict_parsing=True, max_num_fields=100
        )
    except (ValueError, UnicodeDecodeError):
        raise ServiceError("invalid_webhook", "Webhook form is invalid.", 400) from None
    url = public_url(settings, path) + ("?" + request.url.query if request.url.query else "")
    if not validate_signature(
        url,
        values,
        request.headers.get("x-twilio-signature", ""),
        settings.twilio_auth_token.get_secret_value(),
    ):
        raise ServiceError("webhook_signature_invalid", "Webhook authentication failed.", 403)
    if any(
        len(items) != 1
        for key, items in values.items()
        if key in {"AccountSid", "CallSid", "SequenceNumber", "CallStatus", "Digits"}
    ):
        raise ServiceError("invalid_webhook", "Ambiguous webhook fields.", 400)
    data = {key: items[0] for key, items in values.items()}
    if data.get("AccountSid") != settings.twilio_account_sid or not re.fullmatch(
        r"CA[0-9a-fA-F]{32}", data.get("CallSid", "")
    ):
        raise ServiceError("webhook_account_invalid", "Webhook call/account binding failed.", 403)
    return data


def bound_service(
    session: Session, settings: Settings, attempt_id: UUID, data: dict
) -> tuple[DeliveryService, Delivery, CallAttempt]:
    attempt = session.get(CallAttempt, attempt_id)
    if not attempt or attempt.provider != "twilio":
        raise ServiceError("not_found", "Provider call was not found.", 404)
    delivery = session.get(Delivery, attempt.delivery_id)
    announcement = session.get(Announcement, delivery.announcement_id)
    service = DeliveryService(session, session.get(Teacher, announcement.teacher_id), settings)
    delivery = service.repo.delivery(delivery.id, lock=True)
    session.refresh(attempt)
    if (
        delivery.delivery_mode != "live"
        or attempt.provider_call_id
        and attempt.provider_call_id != data["CallSid"]
    ):
        raise ServiceError("webhook_call_invalid", "Webhook call binding failed.", 403)
    attempt.provider_call_id = data["CallSid"]
    return service, delivery, attempt


def voice_response(
    service: DeliveryService, delivery: Delivery, attempt: CallAttempt, round_number: int
) -> str:
    if attempt.status != "answered" or service.policy_error(delivery) or round_number > 10:
        return twiml()
    expiry = int(attempt.started_at.timestamp()) + 900
    token = media_token(service.settings, str(attempt.id), expiry)
    media = public_url(service.settings, f"media/{attempt.id}") + f"?expires={expiry}&token={token}"
    return twiml(media, public_url(service.settings, f"digits/{attempt.id}/{round_number}"))


@router.post("/status/{attempt_id}")
async def status(
    attempt_id: UUID, request: Request, session: Database, settings: Configuration
) -> dict:
    data = await authenticated(request, settings, f"status/{attempt_id}")
    service, delivery, attempt = bound_service(session, settings, attempt_id, data)
    try:
        sequence = int(data["SequenceNumber"])
        if sequence < 0:
            raise ValueError
    except (KeyError, ValueError):
        raise ServiceError(
            "invalid_webhook", "A nonnegative provider sequence is required.", 400
        ) from None
    mapping = {
        "queued": "dialling",
        "initiated": "dialling",
        "ringing": "ringing",
        "in-progress": "answer",
        "completed": "completed",
        "busy": "no_answer",
        "no-answer": "no_answer",
        "failed": "fail",
        "canceled": "cancel",
    }
    if data.get("CallStatus") not in mapping:
        raise ServiceError("invalid_webhook", "Unsupported provider call status.", 400)
    return service.apply(
        delivery,
        attempt,
        mapping[data["CallStatus"]],
        "twilio_status",
        f"status:{data['CallSid']}:{sequence}",
        provider_sequence=sequence,
        commit=True,
    )


@router.post("/voice/{attempt_id}/{round_number}")
async def voice(
    attempt_id: UUID,
    round_number: int,
    request: Request,
    session: Database,
    settings: Configuration,
) -> Response:
    data = await authenticated(request, settings, f"voice/{attempt_id}/{round_number}")
    service, delivery, attempt = bound_service(session, settings, attempt_id, data)
    service.apply(delivery, attempt, "answer", "twilio_voice", f"voice:{data['CallSid']}")
    xml = voice_response(service, delivery, attempt, round_number)
    service.workspace.commit()
    return Response(xml, media_type="application/xml")


@router.post("/digits/{attempt_id}/{round_number}")
async def digits(
    attempt_id: UUID,
    round_number: int,
    request: Request,
    session: Database,
    settings: Configuration,
) -> Response:
    data = await authenticated(request, settings, f"digits/{attempt_id}/{round_number}")
    service, delivery, attempt = bound_service(session, settings, attempt_id, data)
    action = {"1": "acknowledge", "2": "repeat", "3": "callback"}.get(data.get("Digits"), "end")
    result = service.apply(
        delivery, attempt, action, "twilio_digits", f"digits:{data['CallSid']}:{round_number}"
    )
    xml = (
        voice_response(service, delivery, attempt, round_number + 1)
        if action == "repeat" and not result["ignored"]
        else twiml()
    )
    service.workspace.commit()
    return Response(xml, media_type="application/xml")


@router.get("/media/{attempt_id}")
def media(
    attempt_id: UUID, expires: int, token: str, session: Database, settings: Configuration
) -> FileResponse:
    if (
        not live_ready(settings)
        or expires < int(utcnow().timestamp())
        or not re.fullmatch(r"[a-f0-9]{64}", token)
        or not hmac.compare_digest(media_token(settings, str(attempt_id), expires), token)
    ):
        raise ServiceError(
            "media_authorization_failed", "Audio authorization expired or is invalid.", 403
        )
    attempt = session.get(CallAttempt, attempt_id)
    if (
        not attempt
        or attempt.provider != "twilio"
        or expires != int(attempt.started_at.timestamp()) + 900
    ):
        raise ServiceError("media_authorization_failed", "Audio is not bound to this call.", 403)
    delivery = session.get(Delivery, attempt.delivery_id)
    announcement = session.get(Announcement, delivery.announcement_id)
    service = DeliveryService(session, session.get(Teacher, announcement.teacher_id), settings)
    if (
        delivery.delivery_mode != "live"
        or attempt.status != "answered"
        or service.policy_error(delivery)
    ):
        raise ServiceError("audio_unavailable", "Audio is no longer available for this call.", 403)
    translation = service.translation_for(announcement, delivery.language)
    return FileResponse(
        service.languages.media_path(announcement, translation),
        media_type="audio/wav",
        headers={"Cache-Control": "private, no-store"},
    )
