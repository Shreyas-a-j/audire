"""Transactional, repeatable fictional fixtures. This module never contacts providers."""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import (
    Announcement,
    AnnouncementVerification,
    AuditEvent,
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

NAMESPACE = uuid.UUID("15d2c29c-3914-46eb-896e-d0a963be1987")
DEMO_TIME = datetime(2026, 11, 27, 3, 30, tzinfo=timezone.utc)


def demo_id(key: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, key)


def seed_demo(session: Session) -> None:
    """Caller owns the transaction and serializes startup; existing records are preserved."""

    def ensure(model: type, key: str, **values):
        identifier = demo_id(key)
        existing = session.get(model, identifier)
        if existing is not None:
            return existing
        record = model(id=identifier, **values)
        session.add(record)
        session.flush()
        return record

    school = ensure(
        School,
        "school",
        code="AUDIRE-DEMO",
        name="Audire Demonstration School",
        timezone="Asia/Kolkata",
        default_language="en",
        is_demo=True,
    )
    teacher = ensure(
        Teacher,
        "teacher",
        school_id=school.id,
        name="Demo Teacher Asha",
        email="asha@audire.example",
        preferred_language="en",
    )
    languages = ("en", "hi", "kn")
    classrooms = [
        ensure(
            Classroom,
            f"class-{i}",
            school_id=school.id,
            teacher_id=teacher.id,
            name=f"Grade {i + 1} · A",
            academic_year="2026-27",
        )
        for i in range(3)
    ]
    parents = []
    for index in range(30):
        key = f"parent-{index + 1:03}"
        parent = ensure(
            ParentContact,
            key,
            school_id=school.id,
            name=f"Fictional Parent {index + 1:02}",
            contact_reference=f"demo:{key}",
            phone_e164=None,
            student_name=f"Fictional Student {index + 1:02}",
            is_demo=True,
            preferred_language=languages[index % 3],
            consent_status="granted",
            consented_at=DEMO_TIME,
            consent_source="Fictional demonstration consent; no real person",
        )
        parents.append(parent)
        ensure(
            Enrollment,
            f"enrollment-{index}",
            school_id=school.id,
            classroom_id=classrooms[index // 10].id,
            parent_contact_id=parent.id,
            student_reference=f"demo:student-{index + 1:03}",
            student_name=f"Fictional Student {index + 1:02}",
        )

    sample_texts = (
        {
            "en": "The demonstration parent meeting is on 30 November at 10 AM.",
            "hi": "प्रदर्शन अभिभावक बैठक 30 नवंबर को सुबह 10 बजे है।",
            "kn": "ಪ್ರಾತ್ಯಕ್ಷಿಕೆಯ ಪೋಷಕರ ಸಭೆ ನವೆಂಬರ್ 30 ರಂದು ಬೆಳಿಗ್ಗೆ 10 ಗಂಟೆಗೆ ಇದೆ.",
        },
        {
            "en": "Please bring a notebook to the demonstration reading activity.",
            "hi": "कृपया प्रदर्शन पठन गतिविधि के लिए एक कॉपी लाएँ।",
            "kn": "ಪ್ರಾತ್ಯಕ್ಷಿಕೆಯ ಓದುವ ಚಟುವಟಿಕೆಗೆ ದಯವಿಟ್ಟು ಒಂದು ನೋಟ್ ಪುಸ್ತಕವನ್ನು ತನ್ನಿ.",
        },
        {
            "en": "The demonstration sports activity is on 2 December at 9 AM.",
            "hi": "प्रदर्शन खेल गतिविधि 2 दिसंबर को सुबह 9 बजे है।",
            "kn": "ಪ್ರಾತ್ಯಕ್ಷಿಕೆಯ ಕ್ರೀಡಾ ಚಟುವಟಿಕೆ ಡಿಸೆಂಬರ್ 2 ರಂದು ಬೆಳಿಗ್ಗೆ 9 ಗಂಟೆಗೆ ಇದೆ.",
        },
    )
    titles = ("Parent meeting", "Reading activity", "Sports activity")
    for class_index, classroom in enumerate(classrooms):
        announcement = ensure(
            Announcement,
            f"announcement-{class_index}",
            school_id=school.id,
            teacher_id=teacher.id,
            classroom_id=classroom.id,
            title=titles[class_index],
            original_text=sample_texts[class_index]["en"],
            verified_text=sample_texts[class_index]["en"],
            status="completed",
            source_language="en",
            revision=1,
            classroom_ids=[str(classroom.id)],
        )
        ensure(
            AnnouncementVerification,
            f"verification-{class_index}",
            school_id=school.id,
            announcement_id=announcement.id,
            revision=1,
            field_name="message",
            extracted_value=announcement.original_text,
            confirmed_value=announcement.verified_text,
            status="confirmed",
            verified_by_id=teacher.id,
            verified_at=DEMO_TIME,
        )
        translations = {
            lang: ensure(
                Translation,
                f"translation-{class_index}-{lang}",
                school_id=school.id,
                announcement_id=announcement.id,
                revision=1,
                language=lang,
                translated_text=sample_texts[class_index][lang],
                status="ready",
                provider="demo-fixture",
            )
            for lang in languages
        }
        for index in range(class_index * 10, (class_index + 1) * 10):
            parent = parents[index]
            acknowledged = index % 3 == 0
            answered = index % 3 != 2
            delivery = ensure(
                Delivery,
                f"delivery-{index}",
                school_id=school.id,
                announcement_id=announcement.id,
                parent_contact_id=parent.id,
                translation_id=translations[parent.preferred_language].id,
                revision=1,
                language=parent.preferred_language,
                status="completed" if answered else "failed",
                acknowledgement_status="acknowledged" if acknowledged else "pending",
                acknowledged_at=DEMO_TIME + timedelta(seconds=20) if acknowledged else None,
                completed_at=DEMO_TIME + timedelta(seconds=30),
            )
            attempt = ensure(
                CallAttempt,
                f"attempt-{index}",
                delivery_id=delivery.id,
                attempt_number=1,
                provider="demo",
                provider_call_id=f"demo:call-{index:03}",
                status="completed" if answered else "no_answer",
                started_at=DEMO_TIME,
                answered_at=DEMO_TIME + timedelta(seconds=5) if answered else None,
                ended_at=DEMO_TIME + timedelta(seconds=30),
                duration_seconds=25 if answered else 0,
            )
            if acknowledged:
                ensure(
                    ParentResponse,
                    f"response-{index}",
                    delivery_id=delivery.id,
                    call_attempt_id=attempt.id,
                    response_reference=f"demo:response-{index:03}",
                    response_type="acknowledged",
                    source="demo",
                    raw_value="1",
                    received_at=DEMO_TIME + timedelta(seconds=20),
                )
    ensure(
        AuditEvent,
        "seed-audit",
        school_id=school.id,
        actor_teacher_id=teacher.id,
        action="demo.initialized",
        entity_type="school",
        entity_id=school.id,
        event_data={"fixture_version": 1, "fictional": True},
    )
