import pytest
from sqlalchemy import func, inspect, select
from sqlalchemy.exc import IntegrityError

from app.db.base import Base
from app.db.seed import demo_id, seed_demo
from app.models import (
    Announcement,
    CallAttempt,
    Classroom,
    Delivery,
    Enrollment,
    ParentContact,
    ParentResponse,
    School,
    Teacher,
    Translation,
)


def test_migration_creates_every_domain_table(session):
    assert set(Base.metadata.tables) <= set(inspect(session.bind).get_table_names())


def test_seed_is_idempotent_and_preserves_changes(seeded):
    session = seeded
    counts = {
        name: session.scalar(select(func.count()).select_from(table))
        for name, table in Base.metadata.tables.items()
    }
    teacher = session.get(Teacher, demo_id("teacher"))
    teacher.name = "Edited demonstration teacher"
    session.flush()
    seed_demo(session)
    assert counts == {
        name: session.scalar(select(func.count()).select_from(table))
        for name, table in Base.metadata.tables.items()
    }
    assert teacher.name == "Edited demonstration teacher"
    assert counts["schools"] == 1
    assert counts["teachers"] == 1
    assert counts["classrooms"] == 3
    assert counts["parent_contacts"] == counts["enrollments"] == 30
    assert counts["announcements"] == 3
    assert counts["translations"] == 9
    assert counts["deliveries"] == counts["call_attempts"] == 30
    assert counts["parent_responses"] == 10
    assert counts["audit_events"] == 1


def test_fictional_contacts_cannot_be_dialed(seeded):
    parents = seeded.scalars(select(ParentContact)).all()
    assert all(parent.phone_e164 is None and parent.is_demo for parent in parents)
    assert all(parent.contact_reference.startswith("demo:parent-") for parent in parents)
    assert dict(
        seeded.execute(
            select(ParentContact.preferred_language, func.count()).group_by(
                ParentContact.preferred_language
            )
        ).all()
    ) == {"en": 10, "hi": 10, "kn": 10}


@pytest.mark.parametrize(
    ("attribute", "value"),
    [
        ("phone_e164", "+00000000000"),
        ("preferred_language", "invalid"),
        ("consented_at", None),
        ("consent_source", None),
        ("consent_status", "invalid"),
    ],
)
def test_contact_constraints(seeded, attribute, value):
    parent = seeded.get(ParentContact, demo_id("parent-001"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        setattr(parent, attribute, value)
        seeded.flush()


def test_answered_call_is_not_acknowledgement(seeded):
    delivery = seeded.get(Delivery, demo_id("delivery-1"))
    attempt = delivery.attempts[0]
    attempt.status = "answered"
    seeded.flush()
    assert attempt.answered_at is not None
    assert delivery.acknowledgement_status == "pending"
    assert delivery.acknowledged_at is None
    assert delivery.responses == []


def test_acknowledgement_requires_timestamp(seeded):
    delivery = seeded.get(Delivery, demo_id("delivery-1"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        delivery.acknowledgement_status = "acknowledged"
        seeded.flush()


def test_duplicate_enrollment_is_rejected(seeded):
    existing = seeded.get(Enrollment, demo_id("enrollment-0"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        seeded.add(
            Enrollment(
                school_id=existing.school_id,
                classroom_id=existing.classroom_id,
                parent_contact_id=existing.parent_contact_id,
                student_reference=existing.student_reference,
                student_name="Duplicate",
            )
        )
        seeded.flush()


def test_cross_school_teacher_assignment_is_rejected(seeded):
    other_school = School(code="OTHER", name="Other fictional school")
    seeded.add(other_school)
    seeded.flush()
    classroom = seeded.get(Classroom, demo_id("class-0"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        classroom.school_id = other_school.id
        seeded.flush()


def test_translation_must_match_delivery_announcement(seeded):
    delivery = seeded.get(Delivery, demo_id("delivery-0"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        delivery.translation_id = demo_id("translation-1-en")
        seeded.flush()


def test_translation_must_match_delivery_language(seeded):
    delivery = seeded.get(Delivery, demo_id("delivery-0"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        delivery.language = "hi"
        seeded.flush()


def test_response_attempt_must_belong_to_delivery(seeded):
    response = seeded.get(ParentResponse, demo_id("response-0"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        response.call_attempt_id = demo_id("attempt-1")
        seeded.flush()


def test_foreign_keys_preserve_delivery_history(seeded):
    parent = seeded.get(ParentContact, demo_id("parent-001"))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        seeded.execute(ParentContact.__table__.delete().where(ParentContact.id == parent.id))


@pytest.mark.parametrize(
    ("model", "key", "attribute", "value"),
    [
        (CallAttempt, "attempt-0", "attempt_number", 0),
        (CallAttempt, "attempt-0", "duration_seconds", -1),
        (Delivery, "delivery-0", "status", "answered"),
        (Announcement, "announcement-0", "revision", 0),
        (Translation, "translation-0-en", "translated_text", None),
    ],
)
def test_state_and_numeric_constraints(seeded, model, key, attribute, value):
    record = seeded.get(model, demo_id(key))
    with pytest.raises(IntegrityError), seeded.begin_nested():
        setattr(record, attribute, value)
        seeded.flush()
