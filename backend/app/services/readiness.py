from functools import lru_cache
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import ServiceError


@lru_cache
def expected_revision() -> str:
    root = Path(__file__).resolve().parents[2]
    config = Config(str(root / "alembic.ini"))
    return ScriptDirectory.from_config(config).get_current_head()


def check_readiness(session: Session) -> dict[str, str]:
    session.execute(text("SELECT 1"))
    revision = session.scalar(text("SELECT version_num FROM alembic_version"))
    if revision != expected_revision():
        raise ServiceError("schema_not_ready", "Database migrations are not current.")
    return {"status": "ready", "database": "ok", "migration": revision}
