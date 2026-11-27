import logging
import time
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.seed import seed_demo
from app.db.session import engine

logger = logging.getLogger(__name__)
# Session-scoped lock serializes migrations AND seeding across backend replicas.
STARTUP_LOCK = 4071126001


def initialize() -> None:
    settings = get_settings()
    deadline = time.monotonic() + settings.db_wait_seconds
    while True:
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            break
        except OperationalError:
            if time.monotonic() >= deadline:
                raise RuntimeError(
                    "Database did not become ready before startup deadline."
                ) from None
            logger.info("Waiting for database readiness")
            time.sleep(1)

    root = Path(__file__).resolve().parents[2]
    config = Config(str(root / "alembic.ini"))
    with engine.connect() as lock_connection:
        lock_connection.execute(text("SELECT pg_advisory_lock(:key)"), {"key": STARTUP_LOCK})
        lock_connection.commit()
        try:
            command.upgrade(config, "head")
            if settings.demo_mode and settings.seed_demo:
                with Session(engine) as session, session.begin():
                    seed_demo(session)
            logger.info("Database migrations and initialization complete")
        finally:
            lock_connection.execute(text("SELECT pg_advisory_unlock(:key)"), {"key": STARTUP_LOCK})
            lock_connection.commit()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    initialize()
