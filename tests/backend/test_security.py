import io
import json
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import OperationalError
from test_languages import sample_draft

from app.core.config import Settings
from app.db.initialize import initialize
from app.models import DeliveryJob
from app.processing.engine import LocalProvider
from app.services.languages import LanguageService


@pytest.mark.parametrize(
    "failure",
    [
        HTTPError("https://provider.invalid", 401, "Unauthorized", {}, None),
        URLError("unavailable"),
        ValueError("malformed"),
        TimeoutError("timeout"),
    ],
)
def test_gemini_failures_do_not_approve_or_queue(client, seeded, failure):
    path = sample_draft(client)
    # Reopen a draft because sample_draft processes once.
    row = client.get(path).json()
    row["text"] += " "
    # Whitespace is normalized, so duplicate creates an independent editable draft.
    duplicate = client.post(path + "/duplicate").json()
    with (
        patch(
            "app.core.config.get_settings",
            return_value=Settings(extraction_provider="gemini", gemini_api_key="not-a-real-key"),
        ),
        patch("app.processing.engine.urlopen", side_effect=failure),
    ):
        response = client.post(
            "/api/v1/announcements/" + duplicate["id"] + "/process", json={"revision": 1}
        )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "review_required"
    assert response.json()["processingData"]["provider"] == "local"
    assert response.json()["review"]["approvedAt"] is None
    assert seeded.scalar(select(func.count()).select_from(DeliveryJob)) == 0


def test_injected_ai_authority_fields_rejected_and_forged_review_timestamp_ignored(client, seeded):
    path = sample_draft(client)
    duplicate = client.post(path + "/duplicate").json()
    from datetime import datetime, timezone

    malicious = LocalProvider().extract(duplicate["text"], datetime.now(timezone.utc)).model_dump()
    malicious.update(approvedAt="2026-11-28T00:00:00Z", dispatch=True)
    reply = {"candidates": [{"content": {"parts": [{"text": json.dumps(malicious)}]}}]}
    with (
        patch(
            "app.core.config.get_settings",
            return_value=Settings(extraction_provider="gemini", gemini_api_key="not-a-real-key"),
        ),
        patch("app.processing.engine.urlopen", return_value=io.BytesIO(json.dumps(reply).encode())),
    ):
        processed = client.post(
            "/api/v1/announcements/" + duplicate["id"] + "/process", json={"revision": 1}
        ).json()
    assert (
        processed["processingData"]["provider"] == "local"
        and processed["status"] == "review_required"
    )
    review = {**processed["review"], "approvedAt": "2026-11-28T00:00:00Z"}
    saved = client.put(
        "/api/v1/announcements/" + duplicate["id"] + "/review",
        json={"revision": 1, "review": review},
    )
    assert saved.status_code == 200, saved.text
    assert saved.json()["review"]["approvedAt"] is None
    assert (
        client.post(
            "/api/v1/announcements/" + duplicate["id"] + "/dispatch", json={"revision": 1}
        ).status_code
        == 422
    )


def test_initializer_waits_then_migrates_without_provider_credentials():
    connection = MagicMock()
    fake = MagicMock()
    fake.connect.side_effect = [
        OperationalError("probe", {}, Exception()),
        OperationalError("probe", {}, Exception()),
        connection,
        connection,
    ]
    with (
        patch("app.db.initialize.engine", fake),
        patch("app.db.initialize.command.upgrade") as migrate,
        patch("app.db.initialize.get_settings", return_value=Settings(demo_mode=False)),
        patch("app.db.initialize.time.sleep") as sleep,
    ):
        initialize()
    assert sleep.call_count == 2
    migrate.assert_called_once()


def test_initializer_has_a_bounded_readiness_deadline():
    fake = MagicMock()
    fake.connect.side_effect = OperationalError("probe", {}, Exception())
    with (
        patch("app.db.initialize.engine", fake),
        patch("app.db.initialize.get_settings", return_value=Settings(db_wait_seconds=1)),
        patch("app.db.initialize.time.monotonic", side_effect=[0, 2]),
    ):
        with pytest.raises(RuntimeError, match="startup deadline"):
            initialize()


def test_unsupported_language_and_traversal_media_are_rejected(client, seeded):
    from uuid import UUID

    from app.models import Announcement, Teacher

    path = sample_draft(client)
    assert (
        client.put(
            path + "/translations/fr", json={"revision": 1, "version": 1, "text": "bonjour"}
        ).status_code
        == 422
    )
    row = seeded.get(Announcement, UUID(path.rsplit("/", 1)[1]))
    service = LanguageService(seeded, seeded.get(Teacher, row.teacher_id))
    translation = service.repo.version(row, "en")
    translation.audio_provider, translation.audio_uri = "sarvam", "../../etc/passwd"
    assert service.media_path(row, translation) is None
