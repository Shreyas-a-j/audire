"""Call safety gates. Quiet hours are a product policy, not telecom certification."""

import re
from datetime import datetime, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from app.core.config import Settings
from app.core.errors import ServiceError
from app.models import ParentContact, School

IST = ZoneInfo("Asia/Kolkata")


def live_ready(settings: Settings) -> bool:
    try:
        base = urlsplit(settings.public_base_url or "")
        if base.port not in {None, 443}:
            return False
    except ValueError:
        return False
    return bool(
        settings.live_calling_enabled
        and settings.live_onboarding_confirmed
        and settings.telephony_provider == "twilio"
        and settings.twilio_auth_token
        and re.fullmatch(r"AC[0-9a-fA-F]{32}", settings.twilio_account_sid or "")
        and re.fullmatch(r"\+[1-9]\d{7,14}", settings.twilio_voice_number or "")
        and base.scheme == "https"
        and base.netloc
        and base.username is None
        and base.password is None
        and not base.query
        and not base.fragment
        and not base.path.strip("/")
        and base.hostname not in {"localhost", "127.0.0.1", "::1"}
        and settings.live_start_hour < settings.live_end_hour
    )


def validate_live(parent: ParentContact, school: School, settings: Settings) -> None:
    if parent.is_demo or school.is_demo or parent.contact_reference.startswith("demo:"):
        raise ServiceError(
            "demo_live_call_forbidden", "Demonstration contacts can never receive a live call.", 422
        )
    if school.code == "AUDIRE-PILOT" and (
        not settings.pilot_enabled
        or settings.delivery_max_attempts != 1
        or len({n.strip() for n in settings.live_allowed_numbers.split(",") if n.strip()}) != 4
    ):
        raise ServiceError(
            "pilot_policy_required",
            "Pilot requires activation, exactly four allowlisted phones and one attempt.",
            422,
        )
    if (
        parent.phone_e164
        and parent.phone_e164.startswith("+91")
        and (settings.twilio_voice_number or "").startswith("+91")
    ):
        raise ServiceError(
            "india_caller_id_invalid", "Twilio calls to India require a non-Indian caller ID.", 422
        )
    if not live_ready(settings):
        raise ServiceError(
            "live_calling_disabled",
            "Live calling requires explicit activation, onboarding confirmation, Twilio credentials and an HTTPS callback origin.",
            422,
        )
    allowed = {
        number.strip() for number in settings.live_allowed_numbers.split(",") if number.strip()
    }
    if not parent.phone_e164 or parent.phone_e164 not in allowed:
        raise ServiceError(
            "live_number_not_allowed",
            "The live destination is not in the server's explicit allowlist.",
            422,
        )


def next_live_window(now: datetime, settings: Settings) -> datetime:
    local = now.astimezone(IST)
    if settings.live_start_hour <= local.hour < settings.live_end_hour:
        return now
    day = local + timedelta(days=1) if local.hour >= settings.live_end_hour else local
    return day.replace(hour=settings.live_start_hour, minute=0, second=0, microsecond=0).astimezone(
        now.tzinfo
    )
