"""Typed Phase 3 wire contract. Camel case is confined to the HTTP boundary."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

Language = Literal["en", "hi", "kn"]
Consent = Literal["unknown", "granted", "revoked"]


class WireModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid", str_strip_whitespace=True
    )


class ClassroomInput(WireModel):
    name: str = Field(min_length=1, max_length=80)
    academic_year: str = Field(min_length=1, max_length=20)
    room: str = Field(default="", max_length=80)


class ClassroomOutput(ClassroomInput):
    id: UUID
    is_archived: bool


class ParentInput(WireModel):
    name: str = Field(min_length=1, max_length=120)
    student_name: str = Field(min_length=1, max_length=120)
    language: Language
    consent: Consent
    consent_source: str = Field(default="", max_length=200)
    classroom_ids: list[UUID] = Field(default_factory=list, max_length=100)


class ParentOutput(ParentInput):
    id: UUID
    phone: None = None
    contact_reference: str


class DraftInput(WireModel):
    title: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=1, max_length=5000)
    classroom_ids: list[UUID] = Field(min_length=1, max_length=100)
    audience: Literal["all", "selected"] = "all"
    recipient_ids: list[UUID] = Field(default_factory=list, max_length=1000)
    priority: Literal["standard", "important", "urgent"] = "standard"
    language: Language = "en"


class RevisionInput(WireModel):
    revision: int = Field(ge=1)


class DraftUpdate(DraftInput):
    revision: int = Field(ge=1)


class Checks(WireModel):
    details: bool = False
    numbers: bool = False
    audience: bool = False
    language: bool = False


class Review(WireModel):
    extracted_title: str = Field(default="", max_length=200)
    event_type: str = Field(default="", max_length=200)
    target_classroom: str = Field(default="", max_length=120)
    deadline: str = Field(default="", max_length=10)
    amounts: str = Field(default="", max_length=10000)
    parent_action: str = Field(default="", max_length=1000)
    priority: Literal["standard", "important", "urgent"] | None = None
    revision: int = Field(ge=1)
    mode: Literal["manual"] = "manual"
    event: str = Field(default="", max_length=200)
    date: str = Field(default="", max_length=10)
    time: str = Field(default="", max_length=5)
    location: str = Field(default="", max_length=200)
    numbers: str = Field(default="", max_length=10000)
    checks: Checks = Field(default_factory=Checks)
    approved_at: str | None = None


class ReviewInput(RevisionInput):
    review: Review


class AnnouncementOutput(DraftInput):
    processing_data: dict | None = None
    id: UUID
    revision: int
    saved_at: str
    status: str
    is_archived: bool
    recipient_count: int
    review: Review | None


class DeliveryOutput(WireModel):
    id: UUID
    announcement_id: UUID
    revision: int
    parent_id: UUID
    parent_name: str
    language: Language
    mode: Literal["fixture", "simulation", "live"]
    call: str
    response: Literal["awaiting", "acknowledged", "callback_requested"]
    status: str
    callback_requested: bool
    answered_before: bool
    attempted_at: str | None
    detail: str
    announcement_title: str
    attempt: dict | None
    job_state: str | None
    next_attempt_at: str | None
    error: str | None
    text: str | None
    audio_url: str | None
    audio_provider: str | None
    can_retry: bool


class Identity(WireModel):
    id: UUID
    name: str


class SessionOutput(WireModel):
    demo: Literal[True] = True
    teacher: Identity
    school: Identity
    expires_at: str


class LanguageVersionInput(RevisionInput):
    version: int = Field(ge=1)


class TranslationEdit(LanguageVersionInput):
    text: str = Field(max_length=5000)
    reviewed: bool = False


class LanguageVersionOutput(WireModel):
    language: Language
    version: int
    text: str | None
    provider: str
    status: str
    back_translation: str | None
    back_translation_provider: str | None
    checks: list[dict]
    reviewed_at: str | None
    approved_at: str | None
    audio_url: str | None
    audio_provider: str | None
    audio_duration: float | None
    audio_settings: dict | None
    error: str | None


class LanguagePreparationOutput(WireModel):
    revision: int
    source_language: Language
    original: str
    required_languages: list[Language]
    live_translation_configured: bool
    live_speech_configured: bool
    speech_model: str
    versions: list[LanguageVersionOutput]


class DispatchInput(RevisionInput):
    mode: Literal["simulation", "live"] = "simulation"


class SimulationEventInput(WireModel):
    event_id: UUID
    attempt_id: UUID
    expected_sequence: int = Field(ge=0)
    action: Literal[
        "answer", "decline", "acknowledge", "repeat", "callback", "end", "no_answer", "fail"
    ]


class RetryDeliveryInput(WireModel):
    attempt_id: UUID


class BreakdownOutput(WireModel):
    id: str
    name: str
    deliveries: int
    acknowledged: int
    rate: float


class AnalyticsOutput(WireModel):
    mode: Literal["simulation", "fixture", "live"]
    summary: dict[str, int]
    unique_recipients: int
    unique_acknowledged: int
    unresolved_recipients: int
    acknowledgement_rate: float | None
    answered_attempts: int
    started_attempts: int
    answer_rate: float | None
    mean_acknowledgement_seconds: float | None
    timed_acknowledgements: int
    classrooms: list[BreakdownOutput]
    languages: list[BreakdownOutput]


class IntegrationOutput(WireModel):
    id: str
    label: str
    mode: Literal["configured", "demo", "unavailable"]
    detail: str
