import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.seed import seed_demo
from app.db.session import engine, get_session
from app.main import create_app


@pytest.fixture
def session():
    # Integration tests must never target the persistent demonstration database.
    if engine.url.database != "audire_test":
        pytest.fail("Tests require the isolated audire_test database. Use scripts/test.sh.")
    with engine.connect() as connection:
        transaction = connection.begin()
        with Session(bind=connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()


@pytest.fixture
def seeded(session):
    seed_demo(session)
    return session


@pytest.fixture
def app(session):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_settings] = lambda: Settings(demo_mode=True)
    return app


@pytest.fixture
def client(app):
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client
