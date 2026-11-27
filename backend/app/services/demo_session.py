"""Demo access is deliberately separate from future production authentication."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import ServiceError
from app.models import DemoSession, School, Teacher

COOKIE_NAME = "audire_demo"
SESSION_SECONDS = 8 * 60 * 60


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def ensure_demo(settings: Settings) -> None:
    if not settings.demo_mode:
        raise ServiceError("demo_disabled", "Demonstration access is disabled.", 404)


def create_session(session: Session, settings: Settings) -> tuple[str, DemoSession, Teacher]:
    ensure_demo(settings)
    school = session.scalar(
        select(School).where(School.code == "AUDIRE-DEMO", School.is_demo.is_(True))
    )
    if school is None:
        raise ServiceError("demo_not_initialized", "Demonstration school is not initialized.")
    teacher = session.scalar(
        select(Teacher)
        .where(Teacher.school_id == school.id, Teacher.is_active.is_(True))
        .order_by(Teacher.created_at, Teacher.id)
    )
    if teacher is None:
        raise ServiceError("demo_not_initialized", "Demonstration teacher is unavailable.")
    token = secrets.token_urlsafe(32)
    row = DemoSession(
        school_id=school.id,
        teacher_id=teacher.id,
        token_hash=digest(token),
        expires_at=utcnow() + timedelta(seconds=SESSION_SECONDS),
    )
    session.execute(delete(DemoSession).where(DemoSession.expires_at <= utcnow()))
    session.add(row)
    session.commit()
    return token, row, teacher


def current_session(
    session: Session, settings: Settings, token: str | None
) -> tuple[DemoSession, Teacher]:
    ensure_demo(settings)
    if not token or len(token) > 200:
        raise ServiceError(
            "demo_session_required", "Enter the demonstration teacher session to continue.", 401
        )
    query = (
        select(DemoSession, Teacher)
        .join(Teacher, Teacher.id == DemoSession.teacher_id)
        .join(School, School.id == DemoSession.school_id)
        .where(
            DemoSession.token_hash == digest(token),
            DemoSession.expires_at > utcnow(),
            Teacher.is_active.is_(True),
            Teacher.school_id == DemoSession.school_id,
            School.is_demo.is_(True),
            School.code == "AUDIRE-DEMO",
        )
    )
    result = session.execute(query).first()
    if result is None:
        raise ServiceError(
            "demo_session_required",
            "Your demonstration session has expired. Enter again to continue.",
            401,
        )
    return result[0], result[1]


def session_data(session: Session, row: DemoSession, teacher: Teacher) -> dict:
    school = session.get(School, row.school_id)
    return {
        "demo": True,
        "teacher": {"id": teacher.id, "name": teacher.name},
        "school": {"id": school.id, "name": school.name},
        "expiresAt": row.expires_at.isoformat(),
    }
