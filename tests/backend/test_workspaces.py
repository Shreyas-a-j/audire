from datetime import timedelta
from uuid import UUID

import pytest
from sqlalchemy import func, select

from app.core.config import Settings, get_settings
from app.db.seed import demo_id, seed_demo
from app.models import (
    Announcement,
    AnnouncementRevision,
    AnnouncementVerification,
    CallAttempt,
    Classroom,
    Delivery,
    DemoSession,
    Enrollment,
    ParentContact,
    School,
    Teacher,
)
from app.services.demo_session import SESSION_SECONDS, digest, utcnow
from app.services.workspace import TRANSITIONS, WorkspaceService, transition


def enter(client):
    response = client.post("/api/v1/demo/session")
    assert response.status_code == 200, response.text
    return response


def draft_body():
    return {
        "title": "Notebook reminder",
        "text": "Bring a notebook on 30 November 2026 at 10 AM in Room 101.",
        "classroomIds": [str(demo_id("class-0"))],
        "audience": "all",
        "recipientIds": [],
        "priority": "important",
        "language": "en",
    }


def review_body(revision=1):
    return {
        "revision": revision,
        "mode": "manual",
        "event": "Notebook activity",
        "date": "2026-11-30",
        "time": "10:00",
        "location": "Room 101",
        "numbers": "30 November 2026 · 10 AM · 101",
        "checks": {"details": True, "numbers": True, "audience": True, "language": True},
        "approvedAt": None,
    }


def create_draft(client):
    response = client.post("/api/v1/announcements", json=draft_body())
    assert response.status_code == 201, response.text
    return response.json()


def test_demo_session_persists_hashed_token_and_expires(client, seeded):
    response = enter(client)
    assert response.json()["demo"] is True
    assert response.json()["teacher"]["id"] == str(demo_id("teacher"))
    assert "HttpOnly" in response.headers["set-cookie"]
    assert f"Max-Age={SESSION_SECONDS}" in response.headers["set-cookie"]
    token = client.cookies.get("audire_demo")
    row = seeded.scalar(select(DemoSession))
    assert row.token_hash == digest(token) and row.token_hash != token
    seeded.expire_all()
    assert client.get("/api/v1/demo/session").status_code == 200
    row.expires_at = utcnow() - timedelta(seconds=1)
    seeded.flush()
    assert client.get("/api/v1/classrooms").status_code == 401


def test_demo_session_missing_disabled_logout(client, app, seeded):
    assert client.get("/api/v1/classrooms").status_code == 401
    enter(client)
    assert client.delete("/api/v1/demo/session").status_code == 204
    assert client.get("/api/v1/parents").status_code == 401
    app.dependency_overrides[get_settings] = lambda: Settings(demo_mode=False)
    assert client.post("/api/v1/demo/session").status_code == 404


def test_classroom_create_edit_search_archive_and_roster(client, seeded):
    enter(client)
    payload = {"name": "Grade 4 · B", "academicYear": "2026-27", "room": "204"}
    response = client.post("/api/v1/classrooms", json=payload)
    assert response.status_code == 201, response.text
    identifier = response.json()["id"]
    payload["name"] = "Grade 4 · C"
    assert (
        client.patch(f"/api/v1/classrooms/{identifier}", json=payload).json()["name"]
        == payload["name"]
    )
    assert len(client.get("/api/v1/classrooms", params={"search": "Grade 4"}).json()) == 1
    assert client.post(f"/api/v1/classrooms/{identifier}/archive").json()["isArchived"] is True
    assert len(client.get("/api/v1/classrooms", params={"archived": "true"}).json()) == 1
    roster = client.get("/api/v1/parents", params={"classroomId": str(demo_id("class-0"))}).json()
    assert len(roster) == 10
    assert len(client.get("/api/v1/classrooms").json()) == 4


def test_classroom_duplicate_and_validation(client, seeded):
    enter(client)
    payload = {"name": "New class", "academicYear": "2026-27", "room": ""}
    assert client.post("/api/v1/classrooms", json=payload).status_code == 201
    assert client.post("/api/v1/classrooms", json=payload).status_code == 409
    assert client.post("/api/v1/classrooms", json={**payload, "name": "   "}).status_code == 422


def parent_body():
    return {
        "name": "Fictional Added Parent",
        "studentName": "Fictional Added Student",
        "language": "kn",
        "consent": "granted",
        "consentSource": "Fictional teacher-entered demonstration consent",
        "classroomIds": [str(demo_id("class-0"))],
    }


def test_parent_create_enroll_edit_and_filter(client, seeded):
    enter(client)
    payload = parent_body()
    response = client.post("/api/v1/parents", json=payload)
    assert response.status_code == 201, response.text
    parent = response.json()
    assert parent["phone"] is None
    assert parent["contactReference"].startswith("demo:")
    assert parent["classroomIds"] == payload["classroomIds"]
    payload.update(language="hi", classroomIds=[str(demo_id("class-1"))])
    response = client.patch(f"/api/v1/parents/{parent['id']}", json=payload)
    assert response.status_code == 200, response.text
    assert response.json()["classroomIds"] == payload["classroomIds"]
    assert (
        len(client.get("/api/v1/parents", params={"search": "Added", "language": "hi"}).json()) == 1
    )
    saved = seeded.get(ParentContact, UUID(parent["id"]))
    assert saved.consented_at is not None
    assert (
        len(
            seeded.scalars(
                select(Enrollment).where(
                    Enrollment.parent_contact_id == saved.id, Enrollment.is_active.is_(True)
                )
            ).all()
        )
        == 1
    )


def test_consent_revocation_filters_and_cancels_pending_jobs(client, seeded):
    enter(client)
    payload = parent_body()
    response = client.post("/api/v1/parents", json=payload)
    identifier = response.json()["id"]
    draft = create_draft(client)
    service = WorkspaceService(seeded, seeded.get(Teacher, demo_id("teacher")))
    assert UUID(identifier) in {
        p.id for p in service.eligible(seeded.get(Announcement, UUID(draft["id"])))
    }
    pending = Delivery(
        school_id=demo_id("school"),
        announcement_id=UUID(draft["id"]),
        parent_contact_id=UUID(identifier),
        revision=1,
        language="kn",
        status="queued",
    )
    seeded.add(pending)
    seeded.flush()
    queued_attempt = CallAttempt(delivery_id=pending.id, attempt_number=1, status="queued")
    seeded.add(queued_attempt)
    seeded.flush()
    payload["consent"] = "revoked"
    assert client.patch(f"/api/v1/parents/{identifier}", json=payload).status_code == 200
    seeded.refresh(pending)
    assert pending.status == "cancelled"
    seeded.refresh(queued_attempt)
    assert queued_attempt.status == "cancelled"
    assert seeded.get(ParentContact, UUID(identifier)).consent_revoked_at is not None
    assert UUID(identifier) not in {
        p.id for p in service.eligible(seeded.get(Announcement, UUID(draft["id"])))
    }


def test_consent_evidence_and_new_archived_membership_rejected(client, seeded):
    enter(client)
    payload = parent_body()
    assert client.post("/api/v1/parents", json={**payload, "consentSource": ""}).status_code == 422
    identifier = client.post("/api/v1/parents", json=payload).json()["id"]
    class_id = str(demo_id("class-0"))
    assert client.post(f"/api/v1/classrooms/{class_id}/archive").status_code == 200
    # Existing archived memberships survive profile editing.
    assert client.patch(f"/api/v1/parents/{identifier}", json=payload).status_code == 200
    assert client.post("/api/v1/parents", json=payload).status_code == 422


def test_cross_school_access_and_selections_are_rejected(client, seeded):
    other_school = School(code="OTHER-SCHOOL", name="Other fictional school")
    seeded.add(other_school)
    seeded.flush()
    other_teacher = Teacher(school_id=other_school.id, name="Other", email="other@example.test")
    seeded.add(other_teacher)
    seeded.flush()
    classroom = Classroom(
        school_id=other_school.id,
        teacher_id=other_teacher.id,
        name="Other",
        academic_year="2026-27",
    )
    seeded.add(classroom)
    seeded.flush()
    enter(client)
    assert (
        client.patch(
            f"/api/v1/classrooms/{classroom.id}",
            json={"name": "Changed", "academicYear": "2026-27"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/announcements", json={**draft_body(), "classroomIds": [str(classroom.id)]}
        ).status_code
        == 404
    )
    assert len(client.get("/api/v1/classrooms").json()) == 3


def test_draft_persists_commit_and_can_be_reopened(client, seeded):
    enter(client)
    draft = create_draft(client)
    seeded.expire_all()
    reopened = client.get(f"/api/v1/announcements/{draft['id']}").json()
    assert reopened["text"] == draft_body()["text"]
    assert reopened["priority"] == "important"
    assert reopened["status"] == "draft"
    assert reopened["recipientCount"] == 10
    assert draft["id"] in {row["id"] for row in client.get("/api/v1/announcements").json()}


@pytest.mark.parametrize(
    "patch",
    [
        {"title": " "},
        {"text": ""},
        {"text": "x" * 5001},
        {"classroomIds": []},
        {"priority": "invalid"},
        {"language": "invalid"},
    ],
)
def test_announcement_required_field_validation(client, seeded, patch):
    enter(client)
    assert client.post("/api/v1/announcements", json={**draft_body(), **patch}).status_code == 422


def test_unknown_and_revoked_parents_are_not_eligible(client, seeded):
    enter(client)
    parent = seeded.get(ParentContact, demo_id("parent-001"))
    parent.consent_status = "unknown"
    seeded.flush()
    draft = create_draft(client)
    assert draft["recipientCount"] == 9
    invalid = {**draft_body(), "audience": "selected", "recipientIds": [str(parent.id)]}
    assert client.post("/api/v1/announcements", json=invalid).status_code == 422
    for parent in seeded.scalars(
        select(ParentContact).join(Enrollment).where(Enrollment.classroom_id == demo_id("class-0"))
    ):
        parent.consent_status = "unknown"
    seeded.flush()
    assert (
        client.post(
            f"/api/v1/announcements/{draft['id']}/process", json={"revision": 1}
        ).status_code
        == 422
    )


def test_processing_manual_review_approval_and_edit_invalidation(client, seeded):
    enter(client)
    draft = create_draft(client)
    url = f"/api/v1/announcements/{draft['id']}"
    assert (
        client.post(url + "/approve", json={"revision": 1, "review": review_body()}).status_code
        == 409
    )
    processed = client.post(url + "/process", json={"revision": 1})
    assert processed.status_code == 200, processed.text
    assert processed.json()["status"] == "review_required"
    assert processed.json()["review"]["event"] == ""
    assert (
        client.put(url + "/review", json={"revision": 1, "review": {"revision": 1}}).status_code
        == 200
    )
    from language_helpers import confirm_notebook_languages

    confirm_notebook_languages(client, url)
    approved = client.post(url + "/approve", json={"revision": 1, "review": review_body()})
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    assert approved.json()["review"]["approvedAt"] is not None
    assert (
        len(
            seeded.scalars(
                select(AnnouncementVerification).where(
                    AnnouncementVerification.announcement_id == UUID(draft["id"])
                )
            ).all()
        )
        == 6
    )
    update = {**draft_body(), "text": "Changed announcement content.", "revision": 1}
    edited = client.patch(url, json=update)
    assert edited.status_code == 200, edited.text
    assert edited.json()["revision"] == 2 and edited.json()["status"] == "draft"
    assert edited.json()["review"] is None
    snapshot = seeded.scalar(
        select(AnnouncementRevision).where(
            AnnouncementRevision.announcement_id == UUID(draft["id"])
        )
    )
    assert snapshot.snapshot["text"] == draft_body()["text"]
    assert snapshot.snapshot["status"] == "approved"
    assert client.patch(url, json=update).status_code == 409
    assert (
        client.post(url + "/approve", json={"revision": 1, "review": review_body()}).status_code
        == 409
    )


@pytest.mark.parametrize(
    "patch",
    [
        {"event": ""},
        {"location": ""},
        {"numbers": ""},
        {"date": "2026-02-30"},
        {"date": "20261130"},
        {"time": "25:00"},
        {"checks": {"details": False}},
        {"revision": 2},
    ],
)
def test_approval_requirements(client, seeded, patch):
    enter(client)
    draft = create_draft(client)
    url = f"/api/v1/announcements/{draft['id']}"
    client.post(url + "/process", json={"revision": 1})
    result = client.post(
        url + "/approve", json={"revision": 1, "review": {**review_body(), **patch}}
    )
    assert result.status_code in {409, 422}, result.text
    assert client.get(url).json()["status"] == "review_required"


def test_fresh_consent_checked_at_approval_and_no_calls_dispatched(client, seeded):
    enter(client)
    draft = create_draft(client)
    url = f"/api/v1/announcements/{draft['id']}"
    client.post(url + "/process", json={"revision": 1})
    before = seeded.scalar(select(func.count()).select_from(Delivery))
    for parent in seeded.scalars(
        select(ParentContact).join(Enrollment).where(Enrollment.classroom_id == demo_id("class-0"))
    ):
        parent.consent_status = "unknown"
    seeded.flush()
    assert (
        client.post(url + "/approve", json={"revision": 1, "review": review_body()}).status_code
        == 422
    )
    assert client.post(url + "/dispatch", json={"revision": 1}).status_code == 422
    assert seeded.scalar(select(func.count()).select_from(Delivery)) == before


def test_archive_duplicate_cancel_and_transition_graph(client, seeded):
    enter(client)
    completed_id = str(demo_id("announcement-0"))
    assert client.post(f"/api/v1/announcements/{completed_id}/archive").json()["isArchived"] is True
    duplicate = client.post(f"/api/v1/announcements/{completed_id}/duplicate")
    assert duplicate.status_code == 201, duplicate.text
    draft = duplicate.json()
    assert draft["status"] == "draft" and draft["revision"] == 1 and draft["review"] is None
    url = f"/api/v1/announcements/{draft['id']}"
    assert client.post(url + "/archive").status_code == 409
    assert client.post(url + "/cancel", json={"revision": 1}).json()["status"] == "cancelled"
    assert client.post(url + "/process", json={"revision": 1}).status_code == 409
    row = Announcement(status="draft")
    for target in ("processing", "review_required", "approved", "dispatching", "completed"):
        transition(row, target)
    assert TRANSITIONS["completed"] == {"dispatching"}  # explicit transport-only retry
    with pytest.raises(Exception, match="Cannot transition"):
        transition(row, "draft")


def test_real_delivery_records_and_seed_idempotency(client, seeded):
    enter(client)
    rows = client.get("/api/v1/deliveries").json()
    assert len(rows) == 30
    assert sum(row["call"] == "answered" for row in rows) == 20
    assert sum(row["response"] == "acknowledged" for row in rows) == 10
    assert any(row["call"] == "answered" and row["response"] == "awaiting" for row in rows)
    before = seeded.scalar(select(func.count()).select_from(Announcement))
    seed_demo(seeded)
    seeded.flush()
    assert seeded.scalar(select(func.count()).select_from(Announcement)) == before
