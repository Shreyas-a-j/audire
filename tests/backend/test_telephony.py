import base64
import hashlib
import hmac
import io
import json
from datetime import timedelta
from unittest.mock import patch
from urllib.error import URLError
from urllib.parse import parse_qs, urlencode
from uuid import UUID

import pytest
from sqlalchemy import select
from test_delivery import live_settings, ringing

from app.core.config import get_settings
from app.core.errors import ServiceError
from app.delivery.twilio import TwilioProvider, public_url, validate_signature
from app.models import CallAttempt, Delivery, ParentContact, School


def live_call(client, session, app):
    _, row, _ = ringing(client, session)
    delivery = session.get(Delivery, UUID(row["id"]))
    parent = session.get(ParentContact, delivery.parent_contact_id)
    school = session.get(School, delivery.school_id)
    # Isolated rollback-only test profile; this number is Twilio's documented
    # test-only magic number. Every network operation below is mocked.
    school.is_demo = False
    parent.is_demo, parent.phone_e164, parent.contact_reference = (
        False,
        "+15005550006",
        "test:twilio",
    )
    delivery.delivery_mode = "live"
    attempt = session.get(CallAttempt, UUID(row["attempt"]["id"]))
    attempt.provider, attempt.provider_call_id = "twilio", "CA" + "b" * 32
    session.flush()
    settings = live_settings()
    app.dependency_overrides[get_settings] = lambda: settings
    return delivery, attempt, settings


def post_callback(client, settings, path, data, valid=True):
    material = public_url(settings, path) + "".join(key + data[key] for key in sorted(data))
    signature = base64.b64encode(
        hmac.new(
            settings.twilio_auth_token.get_secret_value().encode(), material.encode(), hashlib.sha1
        ).digest()
    ).decode()
    return client.post(
        "/api/v1/telephony/twilio/" + path,
        content=urlencode(data).encode(),
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "X-Twilio-Signature": signature if valid else "invalid",
        },
    )


def test_signed_answer_keypad_repeat_ack_and_late_status(client, seeded, app):
    delivery, attempt, settings = live_call(client, seeded, app)
    data = {"AccountSid": settings.twilio_account_sid, "CallSid": attempt.provider_call_id}
    invalid = post_callback(client, settings, f"voice/{attempt.id}/0", data, valid=False)
    assert invalid.status_code == 403
    voice = post_callback(client, settings, f"voice/{attempt.id}/0", data)
    assert voice.status_code == 200 and "<Gather" in voice.text and "<Play>" in voice.text
    assert delivery.acknowledgement_status == "pending" and attempt.answered_at is not None
    repeat = post_callback(client, settings, f"digits/{attempt.id}/0", {**data, "Digits": "2"})
    assert repeat.status_code == 200 and "/1" in repeat.text
    assert attempt.repeat_count == 1 and delivery.acknowledgement_status == "pending"
    replay = post_callback(client, settings, f"digits/{attempt.id}/0", {**data, "Digits": "2"})
    assert replay.status_code == 200 and attempt.repeat_count == 1
    ack = post_callback(client, settings, f"digits/{attempt.id}/1", {**data, "Digits": "1"})
    assert ack.status_code == 200 and "Hangup" in ack.text
    assert delivery.acknowledgement_status == "acknowledged"
    late = post_callback(
        client,
        settings,
        f"status/{attempt.id}",
        {**data, "SequenceNumber": "0", "CallStatus": "ringing"},
    )
    assert late.status_code == 200 and late.json()["ignored"]
    assert delivery.acknowledgement_status == "acknowledged" and attempt.status == "completed"


def test_completed_callback_then_delayed_explicit_ack(client, seeded, app):
    delivery, attempt, settings = live_call(client, seeded, app)
    data = {"AccountSid": settings.twilio_account_sid, "CallSid": attempt.provider_call_id}
    post_callback(client, settings, f"voice/{attempt.id}/0", data)
    status = post_callback(
        client,
        settings,
        f"status/{attempt.id}",
        {**data, "SequenceNumber": "3", "CallStatus": "completed"},
    )
    assert status.status_code == 200 and delivery.acknowledgement_status == "pending"
    ended = attempt.ended_at
    late = post_callback(client, settings, f"digits/{attempt.id}/0", {**data, "Digits": "1"})
    assert late.status_code == 200 and delivery.acknowledgement_status == "acknowledged"
    assert attempt.ended_at == ended


def test_foreign_call_binding_and_unsigned_media_are_rejected(client, seeded, app):
    delivery, attempt, settings = live_call(client, seeded, app)
    wrong = {"AccountSid": settings.twilio_account_sid, "CallSid": "CA" + "c" * 32}
    assert post_callback(client, settings, f"voice/{attempt.id}/0", wrong).status_code == 403
    assert (
        client.get(
            f"/api/v1/telephony/twilio/media/{attempt.id}",
            params={"expires": 9999999999, "token": "bad"},
        ).status_code
        == 403
    )


def test_twilio_call_request_has_real_shape_no_recording_and_no_request_replay():
    settings = live_settings()
    provider = TwilioProvider(settings)
    with patch(
        "app.delivery.twilio.urlopen",
        return_value=io.BytesIO(json.dumps({"sid": "CA" + "b" * 32}).encode()),
    ) as network:
        result = provider.place_call("+15005550006", "attempt-id")
        assert result.call_sid == "CA" + "b" * 32
    request = network.call_args.args[0]
    body = parse_qs(request.data.decode())
    assert (
        request.full_url
        == f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Calls.json"
    )
    assert body["Record"] == ["false"]
    assert body["StatusCallbackEvent"] == ["initiated", "ringing", "answered", "completed"]
    assert body["Url"] == [public_url(settings, "voice/attempt-id/0")]
    with patch(
        "app.delivery.twilio.urlopen", side_effect=URLError("private provider detail")
    ) as network:
        with pytest.raises(ServiceError) as error:
            provider.place_call("+15005550006", "attempt-id")
        assert error.value.code == "provider_submission_unknown"
        assert "private" not in error.value.message and network.call_count == 1


def test_form_signature_accounts_for_all_parameters():
    parameters = {
        "CallSid": ["CA1234567890ABCDE"],
        "Caller": ["+14158675310"],
        "Digits": ["1234"],
        "From": ["+14158675310"],
        "To": ["+18005551212"],
    }
    assert validate_signature(
        "https://example.com/myapp.php?foo=1&bar=2",
        parameters,
        "L/OH5YylLD5NRKLltdqwSvS0BnU=",
        "12345",
    )
    assert not validate_signature(
        "https://attacker.example", parameters, "L/OH5YylLD5NRKLltdqwSvS0BnU=", "12345"
    )


def test_crashed_live_submission_is_reconciled_not_redialled(client, seeded, app):
    from app.delivery.worker import run_once
    from app.models import DeliveryJob
    from app.services.demo_session import utcnow

    delivery, attempt, settings = live_call(client, seeded, app)
    attempt.status, attempt.provider_call_id = "dialling", None
    job = seeded.scalar(select(DeliveryJob).where(DeliveryJob.delivery_id == delivery.id))
    job.status, job.available_at = "submitting", utcnow() - timedelta(seconds=1)
    seeded.flush()
    with patch("app.delivery.twilio.TwilioProvider.place_call") as network:
        assert run_once(seeded, settings)
    assert job.status == "reconcile" and job.last_error == "provider_submission_unknown"
    network.assert_not_called()


@pytest.mark.parametrize(
    "base",
    [
        None,
        "http://audire.example",
        "https://localhost",
        "https://[invalid",
        "https://user:secret@audire.example",
        "https://audire.example:444",
    ],
)
def test_live_callbacks_fail_closed_for_missing_or_invalid_public_origin(base):
    from app.delivery.policy import live_ready

    settings = live_settings()
    settings.public_base_url = base
    assert not live_ready(settings)


def test_malformed_signature_does_not_raise():
    assert not validate_signature("https://audire.example", {}, "\u00ff", "test-only")


def test_callback_refreshes_cached_call_binding_under_lock(client, seeded, app):
    from sqlalchemy import update

    from app.api.telephony_routes import bound_service

    delivery, attempt, settings = live_call(client, seeded, app)
    old_sid, new_sid = attempt.provider_call_id, "CA" + "c" * 32
    # Simulate a different event writer binding the call while this request has
    # the old identity-map object, before it acquires the announcement lock.
    seeded.connection().execute(
        update(CallAttempt).where(CallAttempt.id == attempt.id).values(provider_call_id=new_sid)
    )
    assert attempt.provider_call_id == old_sid
    with pytest.raises(ServiceError) as error:
        bound_service(seeded, settings, attempt.id, {"CallSid": old_sid})
    assert error.value.code == "webhook_call_invalid"
    assert attempt.provider_call_id == new_sid
