"""Local pilot transport; services own onboarding, authorization and transactions."""

from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Response

from app.api.pilot_schemas import Contacts, Entry, PilotEntryOutput, PilotState
from app.api.workspace_routes import Configuration, Database
from app.models import Teacher
from app.services.demo_session import SESSION_SECONDS
from app.services.pilot import (
    PILOT_COOKIE,
    current_pilot,
    enter_pilot,
    onboard_contacts,
    pilot_state,
)

router = APIRouter(prefix="/api/v1/pilot", tags=["private-four-phone-pilot"])
PilotCookie = Annotated[str | None, Cookie(alias=PILOT_COOKIE)]


def actor(session: Database, settings: Configuration, audire_pilot: PilotCookie = None) -> Teacher:
    return current_pilot(session, settings, audire_pilot)


PilotActor = Annotated[Teacher, Depends(actor)]


@router.post("/session", response_model=PilotEntryOutput)
def login(body: Entry, response: Response, session: Database, settings: Configuration) -> dict:
    token = enter_pilot(session, settings, body.access_token.get_secret_value())
    response.set_cookie(
        PILOT_COOKIE, token, max_age=SESSION_SECONDS, httponly=True, samesite="strict", path="/"
    )
    response.delete_cookie("audire_demo", path="/")
    return {"pilot": True}


@router.get("/session", response_model=PilotState)
def state(session: Database, teacher: PilotActor, settings: Configuration) -> dict:
    return pilot_state(session, teacher, settings)


@router.put("/contacts", response_model=PilotState)
def contacts(
    body: Contacts, session: Database, teacher: PilotActor, settings: Configuration
) -> dict:
    return onboard_contacts(body, session, teacher, settings)
