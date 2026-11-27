from pydantic import BaseModel


class SchoolSummary(BaseModel):
    name: str
    timezone: str


class AnnouncementSummary(BaseModel):
    title: str
    classroom: str
    status: str


class DemoSummary(BaseModel):
    demo_mode: bool
    school: SchoolSummary
    teacher_name: str
    classrooms: int
    parent_contacts: int
    announcements_count: int
    deliveries: int
    answered_calls: int
    acknowledged_deliveries: int
    language_preferences: dict[str, int]
    announcements: list[AnnouncementSummary]
