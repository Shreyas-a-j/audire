from datetime import timedelta
from unittest.mock import patch
from uuid import UUID, uuid4

import pytest
from sqlalchemy import func, select
from test_languages import confirm_samples, sample_draft, sample_review

from app.core.config import Settings, get_settings
from app.db.seed import demo_id
from app.delivery.policy import next_live_window
from app.delivery.worker import run_once
from app.models import (
    Announcement,
    CallEvent,
    DeliveryJob,
    ParentResponse,
)
from app.services.demo_session import utcnow


def approved(client):
    path = sample_draft(client)
    confirm_samples(client, path)
    response = client.post(path + "/approve", json={"revision": 1, "review": sample_review()})
    assert response.status_code == 200, response.text
    return path


def queued(client):
    path = approved(client)
    response = client.post(path + "/dispatch", json={"revision": 1})
    assert response.status_code == 200, response.text
    return path, response.json()["deliveries"]


def advance(session, now, settings=None):
    for _ in range(60):
        if not run_once(session, settings or Settings(), now):
            break
        session.flush()
    else:
        pytest.fail("Worker did not exhaust due jobs")


def ringing(client, session):
    path, rows = queued(client)
    clock = utcnow()
    for job in session.scalars(select(DeliveryJob)):
        job.available_at = clock - timedelta(seconds=10)
    session.flush()
    advance(session, clock - timedelta(seconds=9))
    advance(session, clock - timedelta(seconds=7))
    row = client.get("/api/v1/deliveries/" + rows[0]["id"]).json()
    assert row["call"] == "ringing", row
    return path, row, clock


def event(client, row, action, *, key=None, sequence=None):
    body = {
        "eventId": str(key or uuid4()),
        "attemptId": row["attempt"]["id"],
        "expectedSequence": row["attempt"]["sequence"] if sequence is None else sequence,
        "action": action,
    }
    result = client.post("/api/v1/deliveries/" + row["id"] + "/events", json=body)
    assert result.status_code == 200, result.text
    return result.json()


def test_dispatch_idempotency_and_durable_jobs(client, seeded):
    path, rows = queued(client)
    assert len(rows) == 10 and all(row["call"] == "pending" for row in rows)
    duplicate = client.post(path + "/dispatch", json={"revision": 1}).json()
    assert duplicate["created"] == 0
    assert {row["id"] for row in duplicate["deliveries"]} == {row["id"] for row in rows}
    assert seeded.scalar(select(func.count()).select_from(DeliveryJob)) == 10
    assert client.get(path).json()["status"] == "dispatching"


def test_answer_does_not_acknowledge_and_repeat_is_persisted(client, seeded):
    path, row, _ = ringing(client, seeded)
    assert (
        client.get(
            "/api/v1/deliveries/" + row["id"] + "/audio", params={"attemptId": row["attempt"]["id"]}
        ).status_code
        == 409
    )
    answered = event(client, row, "answer")["delivery"]
    assert answered["call"] == "answered" and answered["response"] == "awaiting"
    media = client.get(answered["audioUrl"].replace("/api/backend", "/api/v1"))
    assert media.status_code == 200 and media.content[:4] == b"RIFF"
    repeated = event(client, answered, "repeat")["delivery"]
    assert repeated["attempt"]["repeatCount"] == 1 and repeated["response"] == "awaiting"
    assert (
        seeded.scalar(
            select(func.count())
            .select_from(ParentResponse)
            .where(ParentResponse.delivery_id == UUID(row["id"]))
        )
        == 0
    )
    summary = client.get(
        "/api/v1/delivery-summary", params={"announcementId": path.rsplit("/", 1)[1]}
    ).json()
    assert summary["answeredUnacknowledged"] == 1 and summary["acknowledged"] == 0


def test_explicit_ack_idempotency_and_delayed_status_do_not_downgrade(client, seeded):
    _, row, _ = ringing(client, seeded)
    answered = event(client, row, "answer")["delivery"]
    key = uuid4()
    acknowledged = event(client, answered, "acknowledge", key=key)
    assert acknowledged["delivery"]["response"] == "acknowledged"
    assert acknowledged["delivery"]["attempt"]["state"] == "completed"
    assert event(client, answered, "acknowledge", key=key)["deduplicated"] is True
    stale = event(client, answered, "fail")
    assert stale["ignored"] is True and stale["delivery"]["response"] == "acknowledged"
    new_id_ack = event(client, acknowledged["delivery"], "acknowledge")
    assert new_id_ack["ignored"] and new_id_ack["reason"] == "already_acknowledged"
    assert (
        seeded.scalar(
            select(func.count())
            .select_from(ParentResponse)
            .where(ParentResponse.delivery_id == UUID(row["id"]))
        )
        == 1
    )


@pytest.mark.parametrize(
    "action,call,response",
    [("end", "answered", "awaiting"), ("callback", "answered", "callback_requested")],
)
def test_end_without_ack_and_callback(client, seeded, action, call, response):
    path, row, _ = ringing(client, seeded)
    answered = event(client, row, "answer")["delivery"]
    final = event(client, answered, action)["delivery"]
    assert final["call"] == call and final["response"] == response
    assert final["audioUrl"] is None
    summary = client.get(
        "/api/v1/delivery-summary", params={"announcementId": path.rsplit("/", 1)[1]}
    ).json()
    assert summary["pendingFollowups"] == 1 and summary["callbackRequests"] == (
        1 if action == "callback" else 0
    )


def test_decline_is_not_ack_and_does_not_automatically_retry(client, seeded):
    _, row, _ = ringing(client, seeded)
    declined = event(client, row, "decline")["delivery"]
    assert declined["call"] == "declined" and declined["response"] == "awaiting"
    assert declined["jobState"] == "done" and declined["nextAttemptAt"] is None


def test_no_answer_bounded_retry_and_stale_attempt(client, seeded, app):
    _, row, clock = ringing(client, seeded)
    no_answer = event(client, row, "no_answer")["delivery"]
    assert no_answer["call"] == "no_answer" and no_answer["jobState"] == "queued"
    advance(seeded, clock + timedelta(seconds=65))
    advance(seeded, clock + timedelta(seconds=67))
    latest = client.get("/api/v1/deliveries/" + row["id"]).json()
    assert latest["attempt"]["number"] == 2
    late = event(client, row, "answer")
    assert late["ignored"] and late["reason"] == "stale_attempt"
    assert late["delivery"]["attempt"]["id"] == latest["attempt"]["id"]


def test_sequence_and_event_key_conflicts_are_not_applied(client, seeded):
    _, row, _ = ringing(client, seeded)
    key = uuid4()
    stale = event(client, row, "answer", key=key, sequence=0)
    assert stale["ignored"] and stale["reason"] == "stale_sequence"
    assert event(client, row, "answer", key=key, sequence=0)["deduplicated"]
    response = client.post(
        "/api/v1/deliveries/" + row["id"] + "/events",
        json={
            "eventId": str(key),
            "attemptId": row["attempt"]["id"],
            "expectedSequence": row["attempt"]["sequence"],
            "action": "decline",
        },
    )
    assert response.status_code == 409
    assert (
        seeded.scalar(
            select(func.count()).select_from(CallEvent).where(CallEvent.event_key == str(key))
        )
        == 1
    )


def test_optout_cancels_active_simulation_and_rejects_response(client, seeded):
    _, row, _ = ringing(client, seeded)
    parent = next(
        item for item in client.get("/api/v1/parents").json() if item["id"] == row["parentId"]
    )
    body = {
        key: parent[key]
        for key in ["name", "studentName", "language", "consent", "consentSource", "classroomIds"]
    }
    result = client.patch("/api/v1/parents/" + row["parentId"], json={**body, "consent": "revoked"})
    assert result.status_code == 200, result.text
    final = event(client, row, "answer")
    assert final["ignored"] and final["delivery"]["call"] == "cancelled"
    assert final["delivery"]["response"] == "awaiting"


def test_creation_excludes_opted_out_and_unenrolled_parents(client, seeded):
    path = approved(client)
    parents = client.get("/api/v1/parents").json()
    selected = [parent for parent in parents if str(demo_id("class-0")) in parent["classroomIds"]][
        :2
    ]
    for index, parent in enumerate(selected):
        body = {
            key: parent[key]
            for key in [
                "name",
                "studentName",
                "language",
                "consent",
                "consentSource",
                "classroomIds",
            ]
        }
        if index == 0:
            body["consent"] = "unknown"
        else:
            body["classroomIds"] = []
        assert client.patch("/api/v1/parents/" + parent["id"], json=body).status_code == 200
    result = client.post(path + "/dispatch", json={"revision": 1})
    assert result.status_code == 200 and result.json()["created"] == 8
    assert not {parent["id"] for parent in selected} & {
        row["parentId"] for row in result.json()["deliveries"]
    }


def test_dispatch_rechecks_approval_revision_translation_and_audio(client, seeded):
    path = sample_draft(client)
    assert client.post(path + "/dispatch", json={"revision": 1}).status_code == 422
    confirm_samples(client, path)
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": sample_review()}).status_code
        == 200
    )
    assert client.post(path + "/dispatch", json={"revision": 2}).status_code == 409
    with patch("app.services.languages.LanguageService.media_path", return_value=None):
        assert (
            client.post(path + "/dispatch", json={"revision": 1}).json()["error"]["code"]
            == "delivery_audio_required"
        )
    assert seeded.scalar(select(func.count()).select_from(DeliveryJob)) == 0
    announcement = seeded.get(Announcement, UUID(path.rsplit("/", 1)[1]))
    announcement.manual_review = {**announcement.manual_review, "revision": 9}
    seeded.flush()
    assert client.post(path + "/dispatch", json={"revision": 1}).status_code == 422


def test_live_demo_contacts_never_dial_even_when_configured(client, seeded, app):
    path = approved(client)
    app.dependency_overrides[get_settings] = lambda: live_settings()
    with patch("app.delivery.twilio.TwilioProvider.place_call") as provider:
        result = client.post(path + "/dispatch", json={"revision": 1, "mode": "live"})
    assert (
        result.status_code == 422 and result.json()["error"]["code"] == "demo_live_call_forbidden"
    )
    provider.assert_not_called()


def live_settings():
    return Settings(
        live_calling_enabled=True,
        live_onboarding_confirmed=True,
        telephony_provider="twilio",
        twilio_account_sid="AC" + "a" * 32,
        twilio_auth_token="test-only",
        twilio_voice_number="+15005550006",
        public_base_url="https://audire.example",
        live_allowed_numbers="+15005550006",
    )


def test_quiet_hours_are_deferred_in_ist():
    settings = live_settings()
    from datetime import datetime

    early = datetime.fromisoformat("2026-11-28T00:00:00+00:00")
    assert next_live_window(early, settings).isoformat() == "2026-11-28T03:30:00+00:00"
    evening = datetime.fromisoformat("2026-11-28T12:30:00+00:00")
    assert next_live_window(evening, settings).isoformat() == "2026-11-29T03:30:00+00:00"


def test_job_timeout_and_manual_retry_never_exceed_attempt_limit(client, seeded, app):
    settings = Settings(delivery_max_attempts=1)
    app.dependency_overrides[get_settings] = lambda: settings
    _, row, clock = ringing(client, seeded)
    advance(seeded, clock + timedelta(seconds=70), settings)
    final = client.get("/api/v1/deliveries/" + row["id"]).json()
    assert final["call"] == "no_answer" and final["jobState"] == "done"
    assert (
        client.post(
            "/api/v1/deliveries/" + row["id"] + "/retry", json={"attemptId": final["attempt"]["id"]}
        ).status_code
        == 409
    )


def test_explicit_retry_reopens_only_transport_without_changing_approval(client, seeded):
    path, row, _ = ringing(client, seeded)
    for other in client.get(
        "/api/v1/deliveries", params={"announcementId": path.rsplit("/", 1)[1]}
    ).json():
        if other["id"] != row["id"]:
            assert client.post("/api/v1/deliveries/" + other["id"] + "/cancel").status_code == 200
    answered = event(client, row, "answer")["delivery"]
    final = event(client, answered, "end")["delivery"]
    announcement = client.get(path).json()
    assert announcement["status"] == "completed"
    result = client.post(
        "/api/v1/deliveries/" + row["id"] + "/retry", json={"attemptId": final["attempt"]["id"]}
    )
    assert result.status_code == 200
    reopened = client.get(path).json()
    assert reopened["status"] == "dispatching" and reopened["revision"] == announcement["revision"]
    assert reopened["review"]["approvedAt"] == announcement["review"]["approvedAt"]


def test_locked_read_refreshes_a_concurrently_recorded_acknowledgement(client, seeded):
    from sqlalchemy import update

    from app.models import Delivery

    _, row, _ = ringing(client, seeded)
    answered = event(client, row, "answer")["delivery"]
    cached = seeded.get(Delivery, UUID(row["id"]))
    assert cached.acknowledgement_status == "pending"
    # Mimic another committed event writer while this ORM identity was cached.
    seeded.connection().execute(
        update(Delivery)
        .where(Delivery.id == cached.id)
        .values(acknowledgement_status="acknowledged", acknowledged_at=utcnow())
    )
    seeded.add(
        ParentResponse(
            delivery_id=cached.id,
            call_attempt_id=UUID(answered["attempt"]["id"]),
            response_reference="concurrent:" + str(uuid4()),
            response_type="acknowledged",
            source="demo",
            raw_value="1",
            received_at=utcnow(),
        )
    )
    seeded.flush()
    result = event(client, answered, "acknowledge")
    assert result["ignored"] and result["reason"] == "already_acknowledged"
    assert result["delivery"]["response"] == "acknowledged"
    assert (
        seeded.scalar(
            select(func.count())
            .select_from(ParentResponse)
            .where(ParentResponse.delivery_id == cached.id)
        )
        == 1
    )
