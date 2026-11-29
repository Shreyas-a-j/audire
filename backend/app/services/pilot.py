"""Local operator access to a separate, four-contact live-test tenant."""

import hmac
import secrets
from datetime import timedelta
from uuid import uuid4

from sqlalchemy.orm import Session

from app.api.pilot_schemas import Contacts
from app.core.config import Settings
from app.core.errors import ServiceError
from app.delivery.policy import live_ready, next_live_window
from app.models import (
    AuditEvent,
    Classroom,
    DemoSession,
    Enrollment,
    ParentContact,
    School,
    Teacher,
)
from app.repositories.pilot import PILOT_CODE, PilotRepository
from app.services.demo_session import SESSION_SECONDS, digest, utcnow

PILOT_COOKIE = "audire_pilot"


def enabled(settings: Settings) -> None:
    if (
        not settings.pilot_enabled
        or not settings.pilot_access_token
        or len(settings.pilot_access_token.get_secret_value()) < 32
    ):
        raise ServiceError("pilot_disabled", "The private pilot is not configured.", 404)


def current_pilot(session: Session, settings: Settings, token: str | None) -> Teacher:
    enabled(settings)
    if token and len(token) <= 200:
        teacher = PilotRepository(session).session_teacher(digest(token), utcnow())
        if teacher:
            return teacher
    raise ServiceError("pilot_session_required", "Enter the private pilot access token.", 401)


def enter_pilot(session: Session, settings: Settings, access_token: str) -> str:
    enabled(settings)
    if not hmac.compare_digest(
        settings.pilot_access_token.get_secret_value().encode(), access_token.encode()
    ):
        raise ServiceError("pilot_session_required", "Pilot access was rejected.", 401)
    # Serialize first-use onboarding and keep the public demo school untouched.
    repo = PilotRepository(session)
    school = repo.setup_school()
    if school is None:
        school = School(id=uuid4(), code=PILOT_CODE, name="AUDIRE four-phone pilot", is_demo=False)
        session.add(school)
        session.flush()
        teacher = Teacher(
            id=uuid4(), school_id=school.id, name="Pilot operator", email="operator@pilot.invalid"
        )
        session.add(teacher)
        session.flush()
        session.add(
            Classroom(
                id=uuid4(),
                school_id=school.id,
                teacher_id=teacher.id,
                name="Consented test phones",
                academic_year="Pilot",
                room="Local trial",
            )
        )
    else:
        if school.is_demo:
            raise ServiceError("pilot_conflict", "Pilot tenant is invalid.", 409)
        teacher = repo.teacher(school.id)
    token = secrets.token_urlsafe(32)
    session.add(
        DemoSession(
            school_id=school.id,
            teacher_id=teacher.id,
            token_hash=digest(token),
            expires_at=utcnow() + timedelta(seconds=SESSION_SECONDS),
        )
    )
    session.commit()
    return token


def pilot_state(session: Session, teacher: Teacher, settings: Settings) -> dict:
    repo = PilotRepository(session)
    contacts = repo.contacts(teacher.school_id)
    allowed = {value.strip() for value in settings.live_allowed_numbers.split(",") if value.strip()}
    window = next_live_window(utcnow(), settings)
    ready = bool(
        live_ready(settings)
        and len(contacts) == 4
        and len(allowed) == 4
        and settings.delivery_max_attempts == 1
        and all(row.phone_e164 in allowed and row.consent_status == "granted" for row in contacts)
        and window <= utcnow()
        and not (settings.twilio_voice_number or "").startswith("+91")
    )
    return {
        "pilot": True,
        "liveReady": ready,
        "providerConfigured": live_ready(settings),
        "maxAttempts": settings.delivery_max_attempts,
        "withinCallingHours": window <= utcnow(),
        "allowedCount": len(allowed),
        "contacts": [
            {
                "name": row.name,
                "phone": "••••" + row.phone_e164[-4:],
                "language": row.preferred_language,
                "consent": row.consent_status,
            }
            for row in contacts
        ],
        "classroomId": str(repo.classroom(teacher).id),
    }


def onboard_contacts(
    body: Contacts, session: Session, teacher: Teacher, settings: Settings
) -> dict:
    repo = PilotRepository(session)
    repo.lock_teacher(teacher)
    allowed = {value.strip() for value in settings.live_allowed_numbers.split(",") if value.strip()}
    numbers = {row.phone for row in body.contacts}
    if len(numbers) != 4 or numbers != allowed:
        raise ServiceError(
            "pilot_allowlist_required",
            "Four distinct phones must exactly match LIVE_ALLOWED_NUMBERS.",
            422,
        )
    existing = repo.contacts(teacher.school_id)
    if existing and {row.phone_e164 for row in existing} != numbers:
        raise ServiceError(
            "pilot_contacts_locked",
            "Existing pilot phones cannot be replaced through this screen.",
            409,
        )
    room = repo.classroom(teacher)
    for index, entry in enumerate(body.contacts, 1):
        row = next((row for row in existing if row.phone_e164 == entry.phone), None)
        if row is None:
            row = ParentContact(
                id=uuid4(),
                school_id=teacher.school_id,
                name=f"Test participant {index}",
                student_name="Consenting adult tester",
                phone_e164=entry.phone,
                contact_reference=f"pilot:participant-{index}",
                is_demo=False,
            )
            session.add(row)
            session.flush()
            session.add(
                Enrollment(
                    school_id=teacher.school_id,
                    classroom_id=room.id,
                    parent_contact_id=row.id,
                    student_reference=f"pilot:{row.id}",
                    student_name="Consenting adult tester",
                )
            )
        row.preferred_language = entry.language
        row.consent_status, row.consented_at = "granted", utcnow()
        row.consent_source = body.consent_source
    session.add(
        AuditEvent(
            school_id=teacher.school_id,
            actor_teacher_id=teacher.id,
            action="pilot.contacts_confirmed",
            entity_type="schools",
            entity_id=teacher.school_id,
            event_data={"count": 4, "verification": "operator_attested"},
        )
    )
    session.commit()
    return pilot_state(session, teacher, settings)
