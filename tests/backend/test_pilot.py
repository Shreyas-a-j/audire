from datetime import datetime, timezone
from unittest.mock import patch
from uuid import UUID

from sqlalchemy import func, select
from test_languages import confirm_samples, sample_review
from test_telephony import post_callback

from app.core.config import Settings, get_settings
from app.core.errors import ServiceError
from app.delivery.policy import validate_live
from app.languages.catalogue import SAMPLE
from app.models import CallAttempt, DeliveryJob, ParentContact, School, Teacher
from app.services.delivery import DeliveryService

TOKEN = "operator-test-token-" + "x" * 32
PHONES = [f"+1202555010{i}" for i in range(1, 5)]  # Reserved fictional test range; never dialled.


def settings(**patches):
    return Settings(
        pilot_enabled=True,
        pilot_access_token=TOKEN,
        live_allowed_numbers=",".join(PHONES),
        delivery_max_attempts=1,
        **patches,
    )


def enter(client, app, config=None):
    config = config or settings()
    app.dependency_overrides[get_settings] = lambda: config
    result = client.post("/api/v1/pilot/session", json={"accessToken": TOKEN})
    assert result.status_code == 200, result.text
    return config


def enroll(client):
    return client.put(
        "/api/v1/pilot/contacts",
        json={
            "contacts": [
                {"phone": phone, "language": ["en", "hi", "kn", "en"][i]}
                for i, phone in enumerate(PHONES)
            ],
            "consentConfirmed": True,
            "twilioVerifiedConfirmed": True,
            "consentSource": "Four consenting adult testers, operator verified",
        },
    )


def test_pilot_disabled_and_wrong_token_do_not_create_workspace(client, seeded, app):
    assert client.post("/api/v1/pilot/session", json={"accessToken": TOKEN}).status_code == 404
    app.dependency_overrides[get_settings] = lambda: settings()
    assert client.post("/api/v1/pilot/session", json={"accessToken": "wrong"}).status_code == 401
    assert not seeded.scalar(select(School).where(School.code == "AUDIRE-PILOT"))


def test_pilot_scoped_contacts_masked_and_demo_unchanged(client, seeded, app):
    enter(client, app)
    assert enroll(client).status_code == 200
    state = client.get("/api/v1/pilot/session")
    assert len(state.json()["contacts"]) == 4 and state.json()["liveReady"] is False
    assert not any(phone in state.text for phone in PHONES)
    assert len(client.get("/api/v1/parents").json()) == 4
    assert all(row["phone"] is None for row in client.get("/api/v1/parents").json())
    assert (
        seeded.scalar(select(func.count()).select_from(ParentContact).where(ParentContact.is_demo))
        == 30
    )
    assert client.get("/api/v1/demo/session").status_code == 401
    assert client.post("/api/v1/demo/session").status_code == 200
    assert client.get("/api/v1/pilot/session").status_code == 401
    assert len(client.get("/api/v1/parents").json()) == 30


def test_four_distinct_allowlisted_consented_verified_contacts_required(client, seeded, app):
    enter(client, app, settings())
    body = {
        "contacts": [{"phone": PHONES[0], "language": "en"}] * 4,
        "consentConfirmed": True,
        "twilioVerifiedConfirmed": True,
        "consentSource": "test consent",
    }
    assert client.put("/api/v1/pilot/contacts", json=body).status_code == 422
    body["contacts"] = [{"phone": phone, "language": "en"} for phone in PHONES]
    body["consentConfirmed"] = False
    assert client.put("/api/v1/pilot/contacts", json=body).status_code == 422
    assert client.get("/api/v1/pilot/session").json()["contacts"] == []
    assert enroll(client).status_code == 200
    assert enroll(client).status_code == 200
    assert len(client.get("/api/v1/parents").json()) == 4


def test_pilot_approval_queue_and_signed_phone_response(client, seeded, app):
    config = settings(
        live_calling_enabled=True,
        live_onboarding_confirmed=True,
        telephony_provider="twilio",
        twilio_account_sid="AC" + "a" * 32,
        twilio_auth_token="fake-test-token",
        twilio_voice_number="+15005550006",
        public_base_url="https://callbacks.example.invalid",
    )
    enter(client, app, config)
    assert enroll(client).status_code == 200
    room = client.get("/api/v1/pilot/session").json()["classroomId"]
    draft = client.post(
        "/api/v1/announcements",
        json={"title": "Live pilot test", "text": SAMPLE["texts"]["en"], "classroomIds": [room]},
    ).json()
    path = "/api/v1/announcements/" + draft["id"]
    assert draft["recipientCount"] == 4
    assert client.post(path + "/dispatch", json={"revision": 1, "mode": "live"}).status_code == 422
    assert client.post(path + "/process", json={"revision": 1}).status_code == 200
    confirm_samples(client, path)
    result = client.post(path + "/approve", json={"revision": 1, "review": sample_review()})
    assert result.status_code == 200, result.text
    teacher = seeded.scalar(select(Teacher).join(School).where(School.code == "AUDIRE-PILOT"))
    clock = datetime(2026, 11, 29, 5, 0, tzinfo=timezone.utc)
    service = DeliveryService(seeded, teacher, config, clock)
    queued = service.dispatch(UUID(draft["id"]), 1, "live")
    assert queued["created"] == 4
    assert service.dispatch(UUID(draft["id"]), 1, "live")["created"] == 0
    from app.delivery.worker import run_once

    work = run_once(seeded, config, clock)
    assert work.attempt_id
    attempt = seeded.get(CallAttempt, work.attempt_id)
    attempt.provider_call_id = "CA" + "b" * 32
    seeded.flush()
    body = {"AccountSid": config.twilio_account_sid, "CallSid": attempt.provider_call_id}
    # Callbacks exercise actual reducer and saved responses; no outbound HTTP occurs.
    with patch("app.services.delivery.utcnow", return_value=clock):
        voice = post_callback(client, config, f"voice/{attempt.id}/0", body)
        assert voice.status_code == 200 and "Gather" in voice.text
        rows = client.get("/api/v1/deliveries").json()
        assert rows[0]["response"] == "awaiting"
        ack = post_callback(client, config, f"digits/{attempt.id}/0", {**body, "Digits": "1"})
        assert ack.status_code == 200
    assert any(row["response"] == "acknowledged" for row in client.get("/api/v1/deliveries").json())
    assert seeded.scalar(select(func.count()).select_from(DeliveryJob)) == 4


def test_pilot_policy_blocks_multiple_attempts_and_indian_caller(client, seeded, app):
    config = enter(client, app)
    assert enroll(client).status_code == 200
    school = seeded.scalar(select(School).where(School.code == "AUDIRE-PILOT"))
    parent = seeded.scalar(select(ParentContact).where(ParentContact.school_id == school.id))
    import pytest

    with pytest.raises(ServiceError, match="Pilot requires"):
        validate_live(parent, school, config.model_copy(update={"delivery_max_attempts": 3}))
    parent.phone_e164 = "+919000000000"  # Rollback-only fixture, never submitted to a provider.
    with pytest.raises(ServiceError, match="non-Indian"):
        validate_live(
            parent, school, config.model_copy(update={"twilio_voice_number": "+919000000001"})
        )
