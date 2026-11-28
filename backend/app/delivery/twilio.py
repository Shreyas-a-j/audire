"""Twilio REST/TwiML adapter. Live destinations are explicitly gated by policy."""

import base64
import hashlib
import hmac
import json
import re
from dataclasses import dataclass
from typing import Protocol
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree.ElementTree import Element, SubElement, tostring

from app.core.config import Settings
from app.core.errors import ServiceError
from app.delivery.policy import live_ready


@dataclass(frozen=True)
class OutboundCall:
    call_sid: str


class CallProvider(Protocol):
    def place_call(self, target: str, attempt_id: str) -> OutboundCall: ...
    def end_call(self, call_sid: str) -> None: ...


def public_url(settings: Settings, path: str) -> str:
    return (settings.public_base_url or "").rstrip("/") + "/api/telephony/twilio/" + path


def validate_signature(
    url: str, parameters: dict[str, list[str]], signature: str, token: str
) -> bool:
    # Twilio's documented default HMAC-SHA1 form signature, including all values.
    material = url + "".join(
        key + value for key in sorted(parameters) for value in sorted(set(parameters[key]))
    )
    expected = base64.b64encode(
        hmac.new(token.encode(), material.encode(), hashlib.sha1).digest()
    ).decode()
    try:
        return bool(signature) and hmac.compare_digest(expected, signature)
    except TypeError:
        return False


class TwilioProvider:
    def __init__(self, settings: Settings):
        self.settings = settings

    def request(self, suffix: str, values: list[tuple[str, str]]) -> dict:
        if not self.settings.twilio_auth_token or not re.fullmatch(
            r"AC[0-9a-fA-F]{32}", self.settings.twilio_account_sid or ""
        ):
            raise ServiceError("live_calling_disabled", "Twilio credentials are unavailable.", 422)
        credentials = f"{self.settings.twilio_account_sid}:{self.settings.twilio_auth_token.get_secret_value()}"
        request = Request(
            f"https://api.twilio.com/2010-04-01/Accounts/{self.settings.twilio_account_sid}/Calls{suffix}.json",
            data=urlencode(values).encode(),
            headers={
                "Authorization": "Basic " + base64.b64encode(credentials.encode()).decode(),
                "Content-Type": "application/x-www-form-urlencoded",
            },
        )
        try:
            with urlopen(request, timeout=8) as response:
                data = response.read(100001)
            if len(data) > 100000:
                raise ValueError
            return json.loads(data)
        except HTTPError as error:
            known_rejection = error.code in {400, 401, 403, 404, 422, 429}
            error.close()
            raise ServiceError(
                "provider_call_rejected" if known_rejection else "provider_submission_unknown",
                "The provider did not confirm the call. No automatic outbound request replay is performed.",
                502,
            ) from None
        except Exception:
            raise ServiceError(
                "provider_submission_unknown",
                "Call submission is uncertain. Reconcile with the provider before redialling.",
                502,
            ) from None

    def place_call(self, target: str, attempt_id: str) -> OutboundCall:
        if (
            not live_ready(self.settings)
            or target
            not in {value.strip() for value in self.settings.live_allowed_numbers.split(",")}
            or not re.fullmatch(r"\+[1-9]\d{7,14}", target)
        ):
            raise ServiceError(
                "live_calling_disabled", "Live calling gates are not satisfied.", 422
            )
        values = [
            ("To", target),
            ("From", self.settings.twilio_voice_number),
            ("Url", public_url(self.settings, f"voice/{attempt_id}/0")),
            ("Method", "POST"),
            ("StatusCallback", public_url(self.settings, f"status/{attempt_id}")),
            ("StatusCallbackMethod", "POST"),
            ("Record", "false"),
            ("Timeout", "30"),
            ("TimeLimit", "600"),
        ]
        values += [
            ("StatusCallbackEvent", event)
            for event in ("initiated", "ringing", "answered", "completed")
        ]
        result = self.request("", values)
        sid = result.get("sid")
        if not isinstance(sid, str) or not re.fullmatch(r"CA[0-9a-fA-F]{32}", sid):
            raise ServiceError(
                "provider_submission_unknown",
                "The provider returned no valid call identifier. Reconcile before redialling.",
                502,
            )
        return OutboundCall(call_sid=sid)

    def end_call(self, call_sid: str) -> None:
        if not re.fullmatch(r"CA[0-9a-fA-F]{32}", call_sid):
            raise ServiceError("invalid_call_id", "Call identifier is invalid.", 422)
        self.request("/" + call_sid, [("Status", "completed")])


def media_token(settings: Settings, attempt_id: str, expiry: int) -> str:
    secret = settings.twilio_auth_token.get_secret_value() if settings.twilio_auth_token else ""
    return hmac.new(
        secret.encode(), f"audio:{attempt_id}:{expiry}".encode(), hashlib.sha256
    ).hexdigest()


def twiml(audio_url: str | None = None, action_url: str | None = None) -> str:
    root = Element("Response")
    if audio_url and action_url:
        gather = SubElement(
            root,
            "Gather",
            input="dtmf",
            numDigits="1",
            timeout="10",
            action=action_url,
            method="POST",
            actionOnEmptyResult="true",
        )
        SubElement(gather, "Play").text = audio_url
        SubElement(
            gather, "Say"
        ).text = "Press 1 to acknowledge, 2 to repeat, or 3 to request a callback."
    SubElement(root, "Hangup")
    return tostring(root, encoding="unicode")
