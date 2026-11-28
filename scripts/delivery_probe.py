"""Actual keyless Docker workflow; never uses a live provider or a real contact."""
import http.cookiejar
import io
import json
import os
import sys
import time
import uuid
import wave
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

BASE = os.environ.get("AUDIRE_BASE_URL", "http://localhost:3000").rstrip("/")
mode, folder = sys.argv[1], Path(sys.argv[2])
folder.mkdir(parents=True, exist_ok=True)
jar = http.cookiejar.MozillaCookieJar(str(folder / "delivery-cookies"))
if mode == "verify":
    jar.load(ignore_discard=True, ignore_expires=True)
client = build_opener(HTTPCookieProcessor(jar))


def api(path, method="GET", body=None):
    request = Request(BASE + "/api/backend" + path, method=method)
    if body is not None:
        request.data = json.dumps(body).encode()
        request.add_header("Content-Type", "application/json")
    try:
        with client.open(request, timeout=20) as response:
            return json.load(response)
    except HTTPError as error:
        raise AssertionError((path, error.code, error.read().decode())) from error


def act(row, action, event_id=None):
    return api("/deliveries/" + row["id"] + "/events", "POST", {"eventId": event_id or str(uuid.uuid4()), "attemptId": row["attempt"]["id"], "expectedSequence": row["attempt"]["sequence"], "action": action})


if mode == "create":
    api("/demo/session", "POST", {})
    suffix = str(uuid.uuid4())[:8]
    room = api("/classrooms", "POST", {"name": "Fictional Phase 6 " + suffix, "academicYear": "2026-27", "room": "Room 101"})
    for language in ("en", "hi", "kn"):
        api("/parents", "POST", {"name": f"Fictional simulator {language} {suffix}", "studentName": "Fictional pupil", "language": language, "consent": "granted", "consentSource": "Fictional judge probe consent", "classroomIds": [room["id"]]})
    sample = json.loads((Path(__file__).resolve().parents[1] / "backend/assets/sample-notice.json").read_text())
    draft = api("/announcements", "POST", {"title": "Fictional end-to-end notice " + suffix, "text": sample["texts"]["en"], "classroomIds": [room["id"]], "audience": "all", "recipientIds": [], "priority": "standard", "language": "en"})
    path = "/announcements/" + draft["id"]
    processed = api(path + "/process", "POST", {"revision": 1})
    language_data = api(path + "/translations")
    for row in language_data["versions"]:
        api(path + "/translations/" + row["language"], "PUT", {"revision": 1, "version": row["version"], "text": row["text"], "reviewed": True})
    review = {**processed["review"], "checks": {"details": True, "numbers": True, "audience": True, "language": True}}
    api(path + "/approve", "POST", {"revision": 1, "review": review})
    queued = api(path + "/dispatch", "POST", {"revision": 1, "mode": "simulation"})
    assert queued["created"] == 3
    assert api(path + "/dispatch", "POST", {"revision": 1})["created"] == 0
    rows = []
    for _ in range(40):
        rows = api("/deliveries?announcementId=" + draft["id"])
        if len(rows) == 3 and all(row["call"] == "ringing" for row in rows):
            break
        time.sleep(0.5)
    else:
        raise AssertionError(("Worker did not deliver simulated incoming calls", rows))
    receipts = {}
    for row in rows:
        answered = act(row, "answer")["delivery"]
        assert answered["response"] == "awaiting"
        with client.open(BASE + answered["audioUrl"], timeout=20) as response:
            with wave.open(io.BytesIO(response.read())) as audio:
                assert audio.getnframes() / audio.getframerate() > 1
        if row["language"] == "en":
            repeated = act(answered, "repeat")["delivery"]
            assert repeated["attempt"]["repeatCount"] == 1 and repeated["response"] == "awaiting"
            event_id = str(uuid.uuid4())
            result = act(repeated, "acknowledge", event_id)
            assert act(repeated, "acknowledge", event_id)["deduplicated"]
            assert act(repeated, "fail")["delivery"]["response"] == "acknowledged"
        else:
            result = act(answered, "callback" if row["language"] == "kn" else "end")
        receipts[row["language"]] = result["delivery"]
    summary = api("/delivery-summary?announcementId=" + draft["id"])
    assert summary["total"] == 3 and summary["acknowledged"] == 1 and summary["answeredUnacknowledged"] == 2
    assert summary["callbackRequests"] == 1 and summary["pendingFollowups"] == 2 and summary["pending"] == 0
    assert api(path)["status"] == "completed"
    (folder / "delivery-state.json").write_text(json.dumps({"id": draft["id"], "receipts": receipts, "summary": summary}))
    jar.save(ignore_discard=True, ignore_expires=True)
    print("PASS create → extract → review languages/audio → approve → durable dispatch → worker dial/ring → multilingual answer/audio → repeat/ack/callback/end")
    print("PASS duplicate dispatch/event idempotency, answered without acknowledgement and live polling summary", json.dumps(summary))
else:
    state = json.loads((folder / "delivery-state.json").read_text())
    api("/demo/session")
    for language, receipt in state["receipts"].items():
        current = api("/deliveries/" + receipt["id"])
        assert current["language"] == language and current["response"] == receipt["response"]
        assert current["attempt"]["id"] == receipt["attempt"]["id"] and current["attempt"]["state"] == "completed"
        assert current["events"] and current["attempts"]
    assert api("/delivery-summary?announcementId=" + state["id"]) == state["summary"]
    assert api("/announcements/" + state["id"])["status"] == "completed"
    print("PASS call attempts, repeat/parent-response events, acknowledgements, callbacks and dashboard summary survived full recreation")
