from typing import Literal
from uuid import UUID

from fastapi import APIRouter

from app.api.workspace_routes import Actor, Configuration, Database
from app.api.workspace_schemas import AnalyticsOutput, AnnouncementOutput, IntegrationOutput
from app.services.insights import InsightService, integration_status

router = APIRouter(prefix="/api/v1", tags=["communication-insights"])


@router.get("/communication-analytics", response_model=AnalyticsOutput)
def analytics(
    session: Database,
    teacher: Actor,
    settings: Configuration,
    mode: Literal["simulation", "live", "fixture"] = "simulation",
    announcementId: UUID | None = None,
) -> dict:
    return InsightService(session, teacher, settings).analytics(mode, announcementId)


@router.get("/integration-status", response_model=list[IntegrationOutput])
def integrations(teacher: Actor, settings: Configuration) -> list[dict]:
    return integration_status(settings)


@router.post("/demo/workflow", response_model=AnnouncementOutput)
def demo_workflow(session: Database, teacher: Actor, settings: Configuration) -> dict:
    return InsightService(session, teacher, settings).demo_workflow()
