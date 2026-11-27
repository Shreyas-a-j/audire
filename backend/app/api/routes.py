from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.schemas import DemoSummary
from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.repositories.demo import DemoRepository
from app.services.demo import DemoService
from app.services.readiness import check_readiness

router = APIRouter()
Database = Annotated[Session, Depends(get_session)]
Configuration = Annotated[Settings, Depends(get_settings)]


@router.get("/healthz", tags=["operations"])
def health() -> dict[str, str]:
    return {"status": "ok", "service": "audire-backend"}


@router.get("/readyz", tags=["operations"])
def ready(session: Database) -> dict[str, str]:
    return check_readiness(session)


@router.get("/api/v1/demo/summary", response_model=DemoSummary, tags=["demo"])
def demo_summary(session: Database, settings: Configuration) -> dict:
    return DemoService(DemoRepository(session), settings).summary()
