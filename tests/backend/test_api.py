from sqlalchemy.exc import OperationalError

from app.core.config import Settings, get_settings
from app.db.session import get_session


def test_health_has_no_database_dependency(app, client):
    def broken_session():
        raise AssertionError("Health must not access the database")

    app.dependency_overrides[get_session] = broken_session
    assert client.get("/healthz").json() == {
        "status": "ok",
        "service": "audire-backend",
    }


def test_readiness_checks_database_and_migration(client):
    response = client.get("/readyz")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "database": "ok",
        "migration": "0001_foundation",
    }


def test_demo_summary(client, seeded):
    response = client.get("/api/v1/demo/summary")
    assert response.status_code == 200
    data = response.json()
    assert data["demo_mode"] is True
    assert data["classrooms"] == 3
    assert data["parent_contacts"] == data["deliveries"] == 30
    assert data["answered_calls"] == 20
    assert data["acknowledged_deliveries"] == 10
    assert data["language_preferences"] == {"en": 10, "hi": 10, "kn": 10}
    assert "phone" not in response.text
    assert len(data["announcements"]) == 3


def test_missing_demo_is_explicit(client):
    response = client.get("/api/v1/demo/summary")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "demo_not_initialized"


def test_disabled_demo_is_hidden(app, client, seeded):
    app.dependency_overrides[get_settings] = lambda: Settings(demo_mode=False)
    response = client.get("/api/v1/demo/summary")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "demo_disabled"


def test_not_found_uses_error_envelope(client):
    response = client.get("/missing")
    assert response.status_code == 404
    error = response.json()["error"]
    assert error["code"] == "http_404"
    assert error["request_id"] == response.headers["X-Request-ID"]
    assert error["details"] is None


def test_validation_errors_do_not_echo_input(app, client):
    @app.get("/_test/validate")
    def validate(value: int):
        return {"value": value}

    response = client.get("/_test/validate?value=private-input")
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert error["details"][0]["location"] == ["query", "value"]
    assert "private-input" not in response.text


def test_database_failure_is_sanitized(app, client):
    def broken_session():
        raise OperationalError("secret SQL", {}, Exception("secret connection string"))

    app.dependency_overrides[get_session] = broken_session
    response = client.get("/readyz")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "database_unavailable"
    assert "secret" not in response.text


def test_unexpected_failure_is_sanitized(app, client):
    @app.get("/_test/fail")
    def fail():
        raise RuntimeError("secret details")

    response = client.get("/_test/fail")
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "secret" not in response.text
