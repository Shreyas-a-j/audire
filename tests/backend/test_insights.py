from datetime import timedelta
from uuid import UUID

from sqlalchemy import select
from test_delivery import event, ringing

from app.core.config import Settings, get_settings
from app.models import Announcement, CallAttempt, Delivery


def test_analytics_auth_source_denominators_and_empty_rates(client, seeded):
    assert client.get("/api/v1/communication-analytics").status_code == 401
    assert client.get("/api/v1/integration-status").status_code == 401
    client.post("/api/v1/demo/session")
    fixture = client.get("/api/v1/communication-analytics?mode=fixture").json()
    assert fixture["summary"]["total"] == 30
    assert fixture["uniqueAcknowledged"] == 10
    assert fixture["uniqueRecipients"] == 30
    assert fixture["unresolvedRecipients"] == 20
    assert fixture["acknowledgementRate"] == 33.3
    assert fixture["startedAttempts"] == 30 and fixture["answeredAttempts"] == 20
    assert fixture["answerRate"] == 66.7
    assert len(fixture["classrooms"]) == 3 and len(fixture["languages"]) == 3
    assert sum(row["deliveries"] for row in fixture["classrooms"]) == 30
    assert sum(row["acknowledged"] for row in fixture["languages"]) == 10
    for mode in ("simulation", "live"):
        empty = client.get("/api/v1/communication-analytics", params={"mode": mode}).json()
        assert empty["summary"]["total"] == 0
        assert empty["acknowledgementRate"] is None and empty["answerRate"] is None
        assert empty["meanAcknowledgementSeconds"] is None
    assert client.get("/api/v1/communication-analytics?mode=all").status_code == 422


def test_scoped_analytics_records_real_ack_time_without_counting_answer_as_ack(client, seeded):
    path, row, _ = ringing(client, seeded)
    answered = event(client, row, "answer")["delivery"]
    params = {"announcementId": path.rsplit("/", 1)[1], "mode": "simulation"}
    before = client.get("/api/v1/communication-analytics", params=params).json()
    assert before["uniqueAcknowledged"] == 0 and before["answeredAttempts"] == 1
    final = event(client, answered, "acknowledge")["delivery"]
    delivery = seeded.get(Delivery, UUID(row["id"]))
    attempts = list(
        seeded.scalars(select(CallAttempt).where(CallAttempt.delivery_id == delivery.id))
    )
    attempts[0].started_at = delivery.acknowledged_at - timedelta(seconds=90)
    seeded.flush()
    result = client.get("/api/v1/communication-analytics", params=params).json()
    assert result["uniqueAcknowledged"] == 1 and result["timedAcknowledgements"] == 1
    assert result["meanAcknowledgementSeconds"] == 90
    assert result["summary"]["total"] == before["summary"]["total"]
    assert result["unresolvedRecipients"] == result["uniqueRecipients"] - 1
    assert final["response"] == "acknowledged"
    live_scope = client.get(
        "/api/v1/communication-analytics", params={**params, "mode": "live"}
    ).json()
    assert live_scope["summary"]["eligibleRecipients"] == 0
    assert live_scope["summary"]["total"] == 0
    assert client.get("/api/v1/delivery-summary", params=params).json()["acknowledged"] == 1


def test_unique_people_are_not_delivery_counts(client, seeded):
    client.post("/api/v1/demo/session")
    rows = list(
        seeded.scalars(select(Delivery).where(Delivery.acknowledgement_status == "acknowledged"))
    )
    other = next(row for row in rows if row.announcement_id != rows[0].announcement_id)
    other.parent_contact_id = rows[0].parent_contact_id
    seeded.flush()
    result = client.get("/api/v1/communication-analytics?mode=fixture").json()
    assert result["summary"]["acknowledged"] == 10
    assert result["uniqueAcknowledged"] == 9 and result["uniqueRecipients"] == 29
    assert result["acknowledgementRate"] == 33.3


def test_analytics_cannot_read_another_school_announcement(client, seeded):
    from uuid import uuid4

    client.post("/api/v1/demo/session")
    assert (
        client.get(
            "/api/v1/communication-analytics", params={"announcementId": str(uuid4())}
        ).status_code
        == 404
    )


def test_guided_demo_is_persisted_idempotent_and_unapproved(client, seeded):
    client.post("/api/v1/demo/session")
    first = client.post("/api/v1/demo/workflow")
    assert first.status_code == 200, first.text
    row = first.json()
    assert row["status"] == "draft" and row["review"] is None
    assert row["audience"] == "selected" and row["recipientCount"] == 3
    assert client.post("/api/v1/demo/workflow").json()["id"] == row["id"]
    assert client.get("/api/v1/announcements/" + row["id"]).json() == row
    assert seeded.get(Announcement, UUID(row["id"])).approved_at is None
    assert (
        client.get("/api/v1/delivery-summary", params={"announcementId": row["id"]}).json()["total"]
        == 0
    )
    # A modified sample belongs to the teacher; a new guide never overwrites it.
    saved = seeded.get(Announcement, UUID(row["id"]))
    saved.original_text = "Teacher's own revised draft."
    seeded.flush()
    assert client.post("/api/v1/demo/workflow").json()["id"] != row["id"]
    assert saved.original_text == "Teacher's own revised draft."


def test_integration_status_contains_no_secrets(client, seeded, app):
    client.post("/api/v1/demo/session")
    app.dependency_overrides[get_settings] = lambda: Settings(
        gemini_api_key="private-gemini",
        extraction_provider="gemini",
        sarvam_api_key="private-sarvam",
    )
    response = client.get("/api/v1/integration-status")
    assert response.status_code == 200 and "private-" not in response.text
    rows = {row["id"]: row for row in response.json()}
    assert rows["translation"]["mode"] == "configured"
    assert rows["extraction"]["mode"] == "configured"
    assert rows["telephony"]["mode"] == "unavailable"
    assert rows["simulation"]["mode"] == "demo"
