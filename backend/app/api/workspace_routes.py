from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, Response
from fastapi.responses import FileResponse
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.api.workspace_schemas import (
    AnnouncementOutput,
    ClassroomInput,
    ClassroomOutput,
    DeliveryOutput,
    DraftInput,
    DraftUpdate,
    Language,
    LanguagePreparationOutput,
    LanguageVersionInput,
    ParentInput,
    ParentOutput,
    ReviewInput,
    RevisionInput,
    SessionOutput,
    TranslationEdit,
)
from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.models import DemoSession, Teacher
from app.services.demo_session import (
    COOKIE_NAME,
    SESSION_SECONDS,
    create_session,
    current_session,
    digest,
    ensure_demo,
    session_data,
)
from app.services.languages import LanguageService
from app.services.workspace import WorkspaceService

router = APIRouter(prefix="/api/v1", tags=["persistent-demo"])
Database = Annotated[Session, Depends(get_session)]
Configuration = Annotated[Settings, Depends(get_settings)]
CookieToken = Annotated[str | None, Cookie(alias=COOKIE_NAME)]


def require_teacher(
    session: Database,
    settings: Configuration,
    audire_demo: CookieToken = None,
    audire_pilot: Annotated[str | None, Cookie()] = None,
) -> Teacher:
    if audire_pilot:
        from app.services.pilot import current_pilot

        return current_pilot(session, settings, audire_pilot)
    return current_session(session, settings, audire_demo)[1]


Actor = Annotated[Teacher, Depends(require_teacher)]


@router.post("/demo/session", response_model=SessionOutput)
def enter_demo(response: Response, session: Database, settings: Configuration) -> dict:
    token, row, teacher = create_session(session, settings)
    response.delete_cookie("audire_pilot", path="/")
    response.set_cookie(
        COOKIE_NAME, token, max_age=SESSION_SECONDS, httponly=True, samesite="lax", path="/"
    )
    return session_data(session, row, teacher)


@router.get("/demo/session", response_model=SessionOutput)
def read_demo(session: Database, settings: Configuration, audire_demo: CookieToken = None) -> dict:
    row, teacher = current_session(session, settings, audire_demo)
    return session_data(session, row, teacher)


@router.delete("/demo/session", status_code=204)
def exit_demo(
    response: Response, session: Database, settings: Configuration, audire_demo: CookieToken = None
) -> None:
    ensure_demo(settings)
    if audire_demo:
        session.execute(delete(DemoSession).where(DemoSession.token_hash == digest(audire_demo)))
        session.commit()
    response.delete_cookie(COOKIE_NAME, path="/", httponly=True, samesite="lax")


@router.get("/classrooms", response_model=list[ClassroomOutput])
def classrooms(
    session: Database, teacher: Actor, search: str = "", archived: bool | None = None
) -> list[dict]:
    return WorkspaceService(session, teacher).classrooms(search, archived)


@router.post("/classrooms", response_model=ClassroomOutput, status_code=201)
def create_classroom(body: ClassroomInput, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).save_classroom(body)


@router.patch("/classrooms/{identifier}", response_model=ClassroomOutput)
def update_classroom(
    identifier: UUID, body: ClassroomInput, session: Database, teacher: Actor
) -> dict:
    return WorkspaceService(session, teacher).save_classroom(body, identifier)


@router.post("/classrooms/{identifier}/archive", response_model=ClassroomOutput)
def archive_classroom(identifier: UUID, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).archive_classroom(identifier)


@router.get("/parents", response_model=list[ParentOutput])
def parents(
    session: Database,
    teacher: Actor,
    search: str = "",
    classroomId: UUID | None = None,
    language: str | None = None,
    consent: str | None = None,
) -> list[dict]:
    return WorkspaceService(session, teacher).parents(search, classroomId, language, consent)


@router.post("/parents", response_model=ParentOutput, status_code=201)
def create_parent(body: ParentInput, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).save_parent(body)


@router.patch("/parents/{identifier}", response_model=ParentOutput)
def update_parent(identifier: UUID, body: ParentInput, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).save_parent(body, identifier)


@router.get("/announcements", response_model=list[AnnouncementOutput])
def announcements(
    session: Database, teacher: Actor, search: str = "", archived: bool | None = None
) -> list[dict]:
    return WorkspaceService(session, teacher).announcements(search, archived)


@router.post("/announcements", response_model=AnnouncementOutput, status_code=201)
def create_announcement(body: DraftInput, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).save_announcement(body)


@router.get("/announcements/{identifier}", response_model=AnnouncementOutput)
def read_announcement(identifier: UUID, session: Database, teacher: Actor) -> dict:
    service = WorkspaceService(session, teacher)
    return service.announcement_data(service.repo.announcement(identifier))


@router.patch("/announcements/{identifier}", response_model=AnnouncementOutput)
def update_announcement(
    identifier: UUID, body: DraftUpdate, session: Database, teacher: Actor
) -> dict:
    return WorkspaceService(session, teacher).save_announcement(body, identifier, body.revision)


@router.post("/announcements/{identifier}/process", response_model=AnnouncementOutput)
def process_announcement(
    identifier: UUID, body: RevisionInput, session: Database, teacher: Actor
) -> dict:
    return WorkspaceService(session, teacher).process(identifier, body.revision)


@router.put("/announcements/{identifier}/review", response_model=AnnouncementOutput)
def save_review(identifier: UUID, body: ReviewInput, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).save_review(identifier, body.revision, body.review)


@router.post("/announcements/{identifier}/approve", response_model=AnnouncementOutput)
def approve_announcement(
    identifier: UUID, body: ReviewInput, session: Database, teacher: Actor
) -> dict:
    return WorkspaceService(session, teacher).save_review(
        identifier, body.revision, body.review, approve=True
    )


@router.post(
    "/announcements/{identifier}/duplicate", response_model=AnnouncementOutput, status_code=201
)
def duplicate_announcement(identifier: UUID, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).duplicate(identifier)


@router.post("/announcements/{identifier}/archive", response_model=AnnouncementOutput)
def archive_announcement(identifier: UUID, session: Database, teacher: Actor) -> dict:
    return WorkspaceService(session, teacher).archive_announcement(identifier)


@router.post("/announcements/{identifier}/cancel", response_model=AnnouncementOutput)
def cancel_announcement(
    identifier: UUID, body: RevisionInput, session: Database, teacher: Actor
) -> dict:
    return WorkspaceService(session, teacher).cancel(identifier, body.revision)


@router.get("/deliveries", response_model=list[DeliveryOutput])
def deliveries(
    session: Database, teacher: Actor, settings: Configuration, announcementId: UUID | None = None
) -> list[dict]:
    from app.services.delivery import DeliveryService

    return DeliveryService(session, teacher, settings).list(announcementId)


@router.get("/announcements/{identifier}/translations", response_model=LanguagePreparationOutput)
def language_versions(
    identifier: UUID, session: Database, teacher: Actor, settings: Configuration
) -> dict:
    return LanguageService(session, teacher, settings).read(identifier)


@router.post(
    "/announcements/{identifier}/translations/prepare", response_model=LanguagePreparationOutput
)
def prepare_languages(
    identifier: UUID,
    body: RevisionInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return LanguageService(session, teacher, settings).prepare(identifier, body.revision)


@router.put(
    "/announcements/{identifier}/translations/{language}", response_model=LanguagePreparationOutput
)
def edit_translation(
    identifier: UUID,
    language: Language,
    body: TranslationEdit,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return LanguageService(session, teacher, settings).save(
        identifier, language, body.revision, body.version, body.text, body.reviewed
    )


@router.post(
    "/announcements/{identifier}/translations/{language}/generate",
    response_model=LanguagePreparationOutput,
)
def translate_language(
    identifier: UUID,
    language: Language,
    body: LanguageVersionInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return LanguageService(session, teacher, settings).generate(
        identifier, language, body.revision, body.version
    )


@router.post(
    "/announcements/{identifier}/translations/{language}/back-translate",
    response_model=LanguagePreparationOutput,
)
def back_translate_language(
    identifier: UUID,
    language: Language,
    body: LanguageVersionInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return LanguageService(session, teacher, settings).back_translate(
        identifier, language, body.revision, body.version
    )


@router.post(
    "/announcements/{identifier}/translations/{language}/audio",
    response_model=LanguagePreparationOutput,
)
def prepare_audio(
    identifier: UUID,
    language: Language,
    body: LanguageVersionInput,
    session: Database,
    teacher: Actor,
    settings: Configuration,
) -> dict:
    return LanguageService(session, teacher, settings).generate_audio(
        identifier, language, body.revision, body.version
    )


@router.get("/announcements/{identifier}/translations/{language}/audio")
def read_audio(
    identifier: UUID,
    language: Language,
    session: Database,
    teacher: Actor,
    settings: Configuration,
    version: int,
    revision: int,
) -> FileResponse:
    path = LanguageService(session, teacher, settings).audio(
        identifier, language, revision, version
    )
    return FileResponse(
        path, media_type="audio/wav", headers={"Cache-Control": "private, no-store"}
    )
