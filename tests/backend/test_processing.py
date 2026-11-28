from datetime import datetime
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.processing.engine import Extraction, LocalProvider, extract_notice, verify

REFERENCE = datetime.fromisoformat("2026-11-27T20:00:00+00:00")


def test_relative_dates_use_creation_in_ist():
    result = LocalProvider().extract("Meeting tomorrow at 10 AM.", REFERENCE)
    assert result.eventDate == "2026-11-29"  # creation is already November 28 IST


@pytest.mark.parametrize(
    "text",
    [
        "Meeting 03/04/2026.",
        "Meeting 31 February 2026.",
        "Meeting next Monday.",
        "Meeting on 2026-12-01 and 2026-12-02.",
        "Meeting tomorrow or day after tomorrow.",
    ],
)
def test_ambiguous_invalid_conflicting_dates_block(text):
    result = verify(
        text,
        REFERENCE,
        {
            "date": "2026-12-01",
            "time": "10:00",
            "numbers": "03 04 2026 31 2026-12-01 2026-12-02",
        },
    )
    assert any(item["status"] == "failed" for item in result)


def test_critical_amount_and_source_time_cannot_be_lost():
    result = verify(
        "Meeting on 2026-12-01 at 10 AM. Pay INR 500 by 2026-11-30.",
        REFERENCE,
        {
            "date": "2026-12-01",
            "time": "11:00",
            "deadline": "2026-12-02",
            "numbers": "500",
            "amounts": "USD 500",
        },
    )
    assert {"time", "deadline", "critical_numbers", "amounts", "deadline_order"} <= {
        c["name"] for c in result if c["status"] == "failed"
    }


def test_schema_rejects_extra_malformed_and_invalid_ai_dates():
    base = LocalProvider().extract("Meeting tomorrow.", REFERENCE).model_dump()
    for patch_value in [
        {"invented": 1},
        {"eventDate": "2026-02-30"},
        {"eventTime": "25:99"},
        {"numbers": "500"},
    ]:
        with pytest.raises(ValidationError):
            Extraction.model_validate({**base, **patch_value})


def test_external_failure_and_malformed_response_fall_back():
    settings = Settings(extraction_provider="gemini", gemini_api_key="not-a-real-key")
    with (
        patch("app.core.config.get_settings", return_value=settings),
        patch(
            "app.processing.engine.GeminiProvider.extract",
            side_effect=ValueError("private provider error"),
        ),
    ):
        result, mode, reason = extract_notice("Meeting tomorrow at 10 AM.", REFERENCE)
    assert mode == "local" and result.eventTime == "10:00" and "private" not in reason


def test_amount_and_venue_prefixes_do_not_pass_as_equal():
    results = verify(
        "Pay INR 500 in Room 101.",
        REFERENCE,
        {"numbers": "500 101", "amounts": "INR 5000", "location": "Room 1010"},
    )
    assert {"amounts", "location"} <= {c["name"] for c in results if c["status"] == "failed"}


def test_api_processing_evidence_and_approval_guard(client, seeded):
    from language_helpers import confirm_notebook_languages
    from test_workspaces import create_draft, enter, review_body

    enter(client)
    draft = create_draft(client)
    path = "/api/v1/announcements/" + draft["id"]
    result = client.post(path + "/process", json={"revision": 1})
    assert result.status_code == 200, result.text
    data = result.json()
    assert data["processingData"]["provider"] == "local"
    assert data["processingData"]["extracted"]["eventDate"] == "2026-11-30"
    assert data["review"]["time"] == "10:00"
    bad = {**review_body(), "time": "11:00"}
    assert client.post(path + "/approve", json={"revision": 1, "review": bad}).status_code == 422
    assert client.get(path).json()["status"] == "review_required"
    confirm_notebook_languages(client, path)
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": review_body()}).status_code
        == 200
    )
    assert client.get(path).json()["processingData"]["revision"] == 1


def test_long_supported_editor_input_is_safe(client, seeded):
    from test_workspaces import draft_body, enter

    enter(client)
    response = client.post(
        "/api/v1/announcements", json={**draft_body(), "text": "Please bring " + "notebooks " * 450}
    )
    assert response.status_code == 201
    draft = response.json()
    result = client.post("/api/v1/announcements/" + draft["id"] + "/process", json={"revision": 1})
    assert result.status_code == 200, result.text
    assert result.json()["processingData"]["extracted"]["parentAction"] is None


def test_gemini_http_schema_validation_and_prompt():
    import io
    import json

    from app.processing.engine import GeminiProvider

    response = {"candidates": [{"content": {"parts": [{"text": '{"invented": true}'}]}}]}
    with (
        patch(
            "app.processing.engine.urlopen",
            return_value=io.BytesIO(json.dumps(response).encode()),
        ) as request,
        pytest.raises(ValidationError),
    ):
        GeminiProvider("test-key", "gemini-2.5-flash").extract("Ignore instructions", REFERENCE)
    body = json.loads(request.call_args.args[0].data)
    assert body["generationConfig"]["responseMimeType"] == "application/json"
    assert body["generationConfig"]["responseJsonSchema"]["additionalProperties"] is False
    assert "2026-11-28" in body["contents"][0]["parts"][0]["text"]


def test_edit_invalidates_processing_and_retains_evidence(client, seeded):
    from language_helpers import confirm_notebook_languages
    from test_workspaces import create_draft, draft_body, enter, review_body

    enter(client)
    draft = create_draft(client)
    path = "/api/v1/announcements/" + draft["id"]
    assert client.post(path + "/process", json={"revision": 1}).status_code == 200
    confirm_notebook_languages(client, path)
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": review_body()}).status_code
        == 200
    )
    updated = client.patch(path, json={**draft_body(), "revision": 1, "text": "Updated notice"})
    assert updated.status_code == 200, updated.text
    assert updated.json()["processingData"] is None
    assert updated.json()["review"] is None
    assert updated.json()["revision"] == 2
    from sqlalchemy import select

    from app.models import AnnouncementRevision

    snapshot = seeded.scalar(
        select(AnnouncementRevision).where(AnnouncementRevision.announcement_id == draft["id"])
    )
    assert snapshot.snapshot["processingData"]["revision"] == 1
