from typing import Literal
from uuid import UUID

from pydantic import Field, SecretStr

from app.api.workspace_schemas import WireModel


class Entry(WireModel):
    access_token: SecretStr


class Contact(WireModel):
    phone: str = Field(pattern=r"^\+[1-9]\d{7,14}$")
    language: Literal["en", "hi", "kn"] = "en"


class Contacts(WireModel):
    contacts: list[Contact] = Field(min_length=4, max_length=4)
    consent_confirmed: Literal[True]
    twilio_verified_confirmed: Literal[True]
    consent_source: str = Field(min_length=5, max_length=200)


class PilotEntryOutput(WireModel):
    pilot: Literal[True] = True


class PilotContactOutput(WireModel):
    name: str
    phone: str = Field(pattern=r"^••••[0-9]{4}$")
    language: Literal["en", "hi", "kn"]
    consent: Literal["unknown", "granted", "revoked"]


class PilotState(PilotEntryOutput):
    live_ready: bool
    provider_configured: bool
    max_attempts: int
    within_calling_hours: bool
    allowed_count: int
    contacts: list[PilotContactOutput]
    classroom_id: UUID
