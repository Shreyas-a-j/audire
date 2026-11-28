import base64
import io
import json
from unittest.mock import patch
from urllib.error import HTTPError
from uuid import UUID

import pytest
from sqlalchemy import func, select
from test_workspaces import create_draft, draft_body, enter, review_body

from app.core.config import Settings, get_settings
from app.core.errors import ServiceError
from app.languages.audio import duration
from app.languages.catalogue import ASSETS, SAMPLE, DemoTranslationProvider
from app.languages.providers import SarvamProvider
from app.languages.verification import compare, facts
from app.models import ParentContact, Translation


def sample_draft(client):
    enter(client)
    body = {**draft_body(), "text": SAMPLE["texts"]["en"]}
    result = client.post("/api/v1/announcements", json=body)
    assert result.status_code == 201, result.text
    path = "/api/v1/announcements/" + result.json()["id"]
    assert client.post(path + "/process", json={"revision": 1}).status_code == 200
    return path


def confirm_samples(client, path):
    data = client.get(path + "/translations").json()
    for row in data["versions"]:
        result = client.put(
            path + "/translations/" + row["language"],
            json={"revision": 1, "version": row["version"], "text": row["text"], "reviewed": True},
        )
        assert result.status_code == 200, result.text


def sample_review():
    return {**review_body(), "event": "Parent teacher meeting", "numbers": "30 2026 10:00 101"}


def test_keyless_samples_deduplicated_and_playable(client, seeded):
    path = sample_draft(client)
    for _ in range(2):
        result = client.post(path + "/translations/prepare", json={"revision": 1})
        assert result.status_code == 200, result.text
    data = result.json()
    assert data["requiredLanguages"] == ["en", "hi", "kn"]
    assert (
        seeded.scalar(
            select(func.count())
            .select_from(Translation)
            .where(Translation.announcement_id == UUID(path.rsplit("/", 1)[1]))
        )
        == 3
    )
    for row in data["versions"]:
        assert row["provider"] == ("source" if row["language"] == "en" else "authored_sample")
        assert row["audioProvider"] == "bundled_espeak_ng" and row["audioDuration"] > 1
        assert not any(check["status"] == "failed" for check in row["checks"]), row["checks"]
        media = client.get(row["audioUrl"].replace("/api/backend", "/api/v1"))
        assert media.status_code == 200 and duration(media.content) > 1
        ranged = client.get(
            row["audioUrl"].replace("/api/backend", "/api/v1"), headers={"Range": "bytes=0-43"}
        )
        assert ranged.status_code == 206 and len(ranged.content) == 44
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": sample_review()}).json()[
            "error"
        ]["code"]
        == "translation_review_required"
    )
    confirm_samples(client, path)
    approved = client.post(path + "/approve", json={"revision": 1, "review": sample_review()})
    assert approved.status_code == 200, approved.text
    assert all(row["approvedAt"] for row in client.get(path + "/translations").json()["versions"])
    assert (
        client.put(
            path + "/translations/hi", json={"revision": 1, "version": 1, "text": "changed"}
        ).status_code
        == 409
    )


def test_arbitrary_notices_never_get_fabricated_translations(client, seeded):
    enter(client)
    draft = create_draft(client)
    path = "/api/v1/announcements/" + draft["id"]
    client.post(path + "/process", json={"revision": 1})
    data = client.get(path + "/translations").json()
    for row in data["versions"]:
        if row["language"] != "en":
            assert row["text"] is None and row["audioUrl"] is None
            assert row["provider"] == "manual_required"
    assert DemoTranslationProvider().translate("unrecognised notice", "en", "hi") is None
    assert (
        client.post(
            path + "/translations/hi/generate", json={"revision": 1, "version": 1}
        ).status_code
        == 422
    )
    from language_helpers import confirm_notebook_languages

    confirm_notebook_languages(client, path)
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": review_body()}).status_code
        == 200
    )


def test_unicode_digits_months_times_and_amounts():
    source = "Pay INR 1,200 by 30 November 2026. Meeting at 5 PM in Room 101."
    hindi = "30 नवंबर २०२६ तक १२०० रुपये दें। बैठक शाम ५:०० बजे कमरा १०१ में है।"
    kannada = "30 ನವೆಂಬರ್ ೨೦೨೬ ರಂದು ೧೨೦೦ ರೂಪಾಯಿ ಪಾವತಿಸಿ. ಸಭೆ ಸಂಜೆ ೫:೦೦ ಗಂಟೆಗೆ ಕೊಠಡಿ ೧೦೧ ರಲ್ಲಿ."
    assert facts(source) == facts(hindi) == facts(kannada)
    assert facts(source) == facts(hindi.replace("५:००", "५"))
    assert facts(source) == facts(kannada.replace("೫:೦೦", "೫"))
    assert not any(check["status"] == "failed" for check in compare(source, hindi, source))
    bad = hindi.replace("१२००", "१३००")
    assert any(
        check["status"] == "failed" and "amounts" in check["name"]
        for check in compare(source, bad, None)
    )


def test_manual_mismatch_stale_version_and_audio_invalidation(client, seeded):
    path = sample_draft(client)
    bad = SAMPLE["texts"]["hi"].replace("101", "102")
    result = client.put(path + "/translations/hi", json={"revision": 1, "version": 1, "text": bad})
    assert result.status_code == 200
    row = next(row for row in result.json()["versions"] if row["language"] == "hi")
    assert row["version"] == 2 and row["audioUrl"] is None and row["backTranslation"] is None
    assert (
        client.put(
            path + "/translations/hi",
            json={"revision": 1, "version": 2, "text": bad, "reviewed": True},
        ).status_code
        == 422
    )
    assert (
        client.put(
            path + "/translations/hi", json={"revision": 1, "version": 1, "text": bad}
        ).status_code
        == 409
    )
    result = client.put(
        path + "/translations/hi",
        json={"revision": 1, "version": 2, "text": SAMPLE["texts"]["hi"], "reviewed": True},
    )
    assert result.status_code == 200, result.text


def test_announcement_revision_invalidates_audio_and_retains_old_evidence(client, seeded):
    path = sample_draft(client)
    original = client.get(path + "/translations").json()
    url = original["versions"][0]["audioUrl"].replace("/api/backend", "/api/v1")
    confirm_samples(client, path)
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": sample_review()}).status_code
        == 200
    )
    edited = client.patch(
        path, json={**draft_body(), "text": SAMPLE["texts"]["en"] + " New detail.", "revision": 1}
    )
    assert edited.status_code == 200
    assert client.get(path + "/translations").json()["versions"] == []
    assert client.get(url).status_code in {409, 404}
    assert (
        seeded.scalar(
            select(func.count())
            .select_from(Translation)
            .where(
                Translation.announcement_id == UUID(path.rsplit("/", 1)[1]),
                Translation.revision == 1,
                Translation.approved_at.is_not(None),
            )
        )
        == 3
    )


def test_live_forward_failure_preserves_saved_sample(client, seeded, app):
    path = sample_draft(client)
    app.dependency_overrides[get_settings] = lambda: Settings(sarvam_api_key="test-only")
    with patch(
        "app.languages.providers.SarvamProvider.translate",
        side_effect=ServiceError("provider_unavailable", "Provider unavailable", 502),
    ):
        assert (
            client.post(
                path + "/translations/hi/generate", json={"revision": 1, "version": 1}
            ).status_code
            == 502
        )
    row = next(
        row
        for row in client.get(path + "/translations").json()["versions"]
        if row["language"] == "hi"
    )
    assert row["text"] == SAMPLE["texts"]["hi"] and row["version"] == 1


def test_back_translation_failure_retains_live_forward_translation(client, seeded, app):
    path = sample_draft(client)
    app.dependency_overrides[get_settings] = lambda: Settings(sarvam_api_key="test-only")
    with patch(
        "app.languages.providers.SarvamProvider.translate",
        side_effect=[SAMPLE["texts"]["hi"], ServiceError("unavailable", "Unavailable", 502)],
    ):
        result = client.post(path + "/translations/hi/generate", json={"revision": 1, "version": 1})
    assert result.status_code == 200
    row = next(row for row in result.json()["versions"] if row["language"] == "hi")
    assert row["provider"] == "sarvam" and row["backTranslation"] is None and row["error"]


def test_audio_cache_uses_content_language_and_settings(client, seeded, app, tmp_path):
    path = sample_draft(client)
    settings = Settings(sarvam_api_key="test-only", audio_storage_path=str(tmp_path))
    app.dependency_overrides[get_settings] = lambda: settings
    wav = (ASSETS / "demo-audio/meeting-hi.wav").read_bytes()
    with patch("app.languages.providers.SarvamProvider.synthesize", return_value=wav) as provider:
        for _ in range(2):
            result = client.post(
                path + "/translations/hi/audio", json={"revision": 1, "version": 1}
            )
            assert result.status_code == 200, result.text
        assert provider.call_count == 1
        settings.sarvam_speaker = "ritu"
        assert (
            client.post(
                path + "/translations/hi/audio", json={"revision": 1, "version": 1}
            ).status_code
            == 200
        )
        assert provider.call_count == 2
    assert len(list(tmp_path.glob("*.wav"))) == 2
    row = next(
        row
        for row in client.get(path + "/translations").json()["versions"]
        if row["language"] == "hi"
    )
    assert row["audioProvider"] == "sarvam" and row["audioDuration"] > 1
    assert client.get(row["audioUrl"].replace("/api/backend", "/api/v1")).content == wav


def test_sarvam_requests_current_api_shapes_and_no_contacts():
    settings = Settings(sarvam_api_key="test-only")
    provider = SarvamProvider(settings)
    payload = {"translated_text": SAMPLE["texts"]["hi"], "request_id": "test"}
    with patch(
        "app.languages.providers.urlopen", return_value=io.BytesIO(json.dumps(payload).encode())
    ) as transport:
        assert provider.translate(SAMPLE["texts"]["en"], "en", "hi") == SAMPLE["texts"]["hi"]
    body = json.loads(transport.call_args.args[0].data)
    assert set(body) == {"input", "source_language_code", "target_language_code", "model", "mode"}
    assert body["target_language_code"] == "hi-IN"
    audio = (ASSETS / "demo-audio/meeting-kn.wav").read_bytes()
    with patch(
        "app.languages.providers.urlopen",
        return_value=io.BytesIO(
            json.dumps({"audios": [base64.b64encode(audio).decode()]}).encode()
        ),
    ) as transport:
        assert provider.synthesize("ಪರೀಕ್ಷೆ", "kn") == audio
    body = json.loads(transport.call_args.args[0].data)
    assert (
        body["language_code"] == "kn-IN"
        and body["model"] == "bulbul:v3"
        and body["output_audio_codec"] == "wav"
    )
    assert "parent" not in body


def test_retry_is_bounded_and_auth_errors_are_not_retried():
    provider = SarvamProvider(Settings(sarvam_api_key="test-only"))
    error = HTTPError("https://api.sarvam.ai/translate", 429, "busy", {}, None)
    with (
        patch(
            "app.languages.providers.urlopen",
            side_effect=[error, io.BytesIO(b'{"translated_text":"ok"}')],
        ) as transport,
        patch("app.languages.providers.time.sleep"),
    ):
        assert provider.translate("hello", "en", "hi") == "ok"
        assert transport.call_count == 2
    error = HTTPError("https://api.sarvam.ai/translate", 403, "private", {}, None)
    with patch("app.languages.providers.urlopen", side_effect=error) as transport:
        with pytest.raises(ServiceError) as caught:
            provider.translate("hello", "en", "hi")
        assert "private" not in caught.value.message and transport.call_count == 1
    with pytest.raises(ServiceError):
        provider.translate("a" * 2001, "en", "hi")


def test_new_required_language_rechecked_at_final_approval(client, seeded):
    path = sample_draft(client)
    for parent in seeded.scalars(select(ParentContact)):
        parent.preferred_language = "en"
    seeded.flush()
    data = client.get(path + "/translations").json()
    row = next(row for row in data["versions"] if row["language"] == "en")
    client.put(
        path + "/translations/en",
        json={"revision": 1, "version": 1, "text": row["text"], "reviewed": True},
    )
    for parent in seeded.scalars(select(ParentContact)):
        parent.preferred_language = "kn"
    seeded.flush()
    assert (
        client.post(path + "/approve", json={"revision": 1, "review": sample_review()}).json()[
            "error"
        ]["code"]
        == "translation_review_required"
    )


def test_malformed_provider_payloads_and_audio_fail_safely(client, seeded, app, tmp_path):
    provider = SarvamProvider(Settings(sarvam_api_key="test-only"))
    for payload in [{"translated_text": 42}, {}, {"translated_text": ""}]:
        with patch(
            "app.languages.providers.urlopen", return_value=io.BytesIO(json.dumps(payload).encode())
        ):
            with pytest.raises(ServiceError):
                provider.translate("hello", "en", "hi")
    path = sample_draft(client)
    app.dependency_overrides[get_settings] = lambda: Settings(
        sarvam_api_key="test-only", audio_storage_path=str(tmp_path)
    )
    with patch("app.languages.providers.SarvamProvider.synthesize", return_value=b"not a wav file"):
        result = client.post(path + "/translations/hi/audio", json={"revision": 1, "version": 1})
        assert result.status_code == 502
    row = next(
        row
        for row in client.get(path + "/translations").json()["versions"]
        if row["language"] == "hi"
    )
    assert row["audioProvider"] == "bundled_espeak_ng"
    assert not list(tmp_path.glob("*.wav"))


def test_language_endpoints_require_scoped_session(client, seeded):
    path = sample_draft(client)
    media_url = (
        client.get(path + "/translations")
        .json()["versions"][0]["audioUrl"]
        .replace("/api/backend", "/api/v1")
    )
    client.delete("/api/v1/demo/session")
    assert client.get(path + "/translations").status_code == 401
    assert client.get(media_url).status_code == 401


def test_multiple_valid_wav_clips_are_combined():
    from app.languages.audio import combine_wavs

    clip = (ASSETS / "demo-audio/meeting-en.wav").read_bytes()
    merged = combine_wavs([clip, clip])
    assert duration(merged) == pytest.approx(duration(clip) * 2, abs=0.002)


def test_original_seed_examples_have_read_only_playable_audio(client, seeded):
    from app.db.seed import demo_id

    enter(client)
    for index in range(3):
        path = "/api/v1/announcements/" + str(demo_id(f"announcement-{index}"))
        data = client.get(path + "/translations").json()
        assert len(data["versions"]) == 3
        for version in data["versions"]:
            assert version["provider"] == "demo-fixture"
            assert version["audioProvider"] == "bundled_espeak_ng"
            assert version["audioDuration"] > 1
            response = client.get(version["audioUrl"].replace("/api/backend", "/api/v1"))
            assert response.status_code == 200 and duration(response.content) > 1
        assert client.post(path + "/translations/prepare", json={"revision": 1}).status_code == 409
