"""Verify persistent demonstration workflows through the same-origin Docker API proxy."""
import http.cookiejar
import json
import os
import sys
import uuid
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

SAMPLE = json.loads((Path(__file__).resolve().parents[1] / "backend/assets/sample-notice.json").read_text())

BASE_URL = os.environ.get("AUDIRE_BASE_URL", "http://localhost:3000").rstrip("/")

mode, folder = sys.argv[1], Path(sys.argv[2])
jar = http.cookiejar.MozillaCookieJar(str(folder / "cookies"))
if mode == "verify":
    jar.load(ignore_discard=True, ignore_expires=True)
client = build_opener(HTTPCookieProcessor(jar))


def api(path, method="GET", data=None, expected=200):
    request = Request(BASE_URL + "/api/backend" + path, method=method)
    if data is not None:
        request.data = json.dumps(data).encode()
        request.add_header("Content-Type", "application/json")
    try:
        response = client.open(request, timeout=20)
    except HTTPError as error:
        response = error
    payload = response.read().decode()
    assert response.status == expected, (path, response.status, payload)
    return json.loads(payload) if payload else None


def confirm_languages(path):
    data = api(path + "/translations")
    for row in data["versions"]:
        result = api(path + "/translations/" + row["language"], "PUT", {"revision": data["revision"], "version": row["version"], "text": row["text"], "reviewed": True})
        assert result["revision"] == data["revision"]


if mode == "create":
    api("/demo/session", "POST", {})
    suffix = str(uuid.uuid4())[:8]
    room = api("/classrooms", "POST", {"name": f"Fictional persistence {suffix}", "academicYear": "2026-27", "room": "Demonstration room"}, 201)
    parent_body = {"name": f"Fictional persistence parent {suffix}", "studentName": "Fictional persistence pupil", "language": "kn", "consent": "granted", "consentSource": "Fictional automated demonstration consent", "classroomIds": [room["id"]]}
    parent = api("/parents", "POST", parent_body, 201)
    body = {"title": f"Fictional persistent draft {suffix}", "text": SAMPLE["texts"]["en"], "classroomIds": [room["id"]], "audience": "all", "recipientIds": [], "priority": "important", "language": "en"}
    draft = api("/announcements", "POST", body, 201)
    state = {"room": room, "parent": parent, "parentBody": parent_body, "draft": draft, "body": body, "deliveryCount": len(api("/deliveries"))}
    evidence = api("/announcements", "POST", {**body, "title": f"Fictional approved evidence {suffix}"}, 201)
    evidence_path = "/announcements/" + evidence["id"]
    processed = api(evidence_path + "/process", "POST", {"revision": 1})
    review = {**processed["review"], "event": "Demonstration meeting", "location": "Room 101", "checks": {"details": True, "numbers": True, "audience": True, "language": True}}
    confirm_languages(evidence_path)
    state["evidence"] = api(evidence_path + "/approve", "POST", {"revision": 1, "review": review})
    assert state["evidence"]["processingData"]["extracted"]["eventDate"] == "2026-11-30"
    state["languages"] = api(evidence_path + "/translations")
    (folder / "state.json").write_text(json.dumps(state))
    jar.save(ignore_discard=True, ignore_expires=True)
    print("PASS classroom, parent, enrollment and draft committed through frontend proxy; identifiers stored for restart check")
else:
    state = json.loads((folder / "state.json").read_text())
    api("/demo/session")  # Opaque database session survives recreation too.
    evidence = api("/announcements/" + state["evidence"]["id"])
    assert evidence["status"] == "approved"
    assert evidence["review"] == state["evidence"]["review"]
    assert evidence["processingData"] == state["evidence"]["processingData"]
    language_data = api("/announcements/" + state["evidence"]["id"] + "/translations")
    assert language_data == state["languages"]
    for language in language_data["versions"]:
        with client.open(BASE_URL + language["audioUrl"], timeout=20) as response:
            assert response.headers["Content-Type"].startswith("audio/wav")
            assert response.read(4) == b"RIFF"
    print("PASS reviewed language versions and all three bundled audio streams survived recreation through the binary-safe proxy")
    print("PASS extracted data, deterministic checks, corrected review and approval survived container recreation")
    room = next(item for item in api("/classrooms") if item["id"] == state["room"]["id"])
    parent = next(item for item in api("/parents") if item["id"] == state["parent"]["id"])
    draft = api("/announcements/" + state["draft"]["id"])
    assert room["name"] == state["room"]["name"]
    assert parent["language"] == "kn" and room["id"] in parent["classroomIds"]
    assert draft["text"] == state["body"]["text"] and draft["status"] == "draft"
    path = "/announcements/" + draft["id"]
    reviewed = api(path + "/process", "POST", {"revision": draft["revision"]})
    review = {"revision": reviewed["revision"], "mode": "manual", "event": "Demonstration meeting", "date": "2026-11-30", "time": "10:00", "location": "Room 101", "numbers": "30 2026 10:00 101", "checks": {"details": True, "numbers": True, "audience": True, "language": True}, "approvedAt": None}
    confirm_languages(path)
    approved = api(path + "/approve", "POST", {"revision": reviewed["revision"], "review": review})
    assert approved["status"] == "approved" and approved["review"]["approvedAt"]
    assert api(path)["status"] == "approved"
    api(path + "/process", "POST", {"revision": approved["revision"]}, 409)
    assert not any(row["announcementId"] in {draft["id"], state["evidence"]["id"]} for row in api("/deliveries")), "Approval alone must not create call jobs"
    parent_body = {**state["parentBody"], "consent": "revoked"}
    api("/parents/" + parent["id"], "PATCH", parent_body)
    duplicate = api(path + "/duplicate", "POST", {}, 201)
    assert duplicate["recipientCount"] == 0
    api("/announcements/" + duplicate["id"] + "/process", "POST", {"revision": duplicate["revision"]}, 422)
    print("PASS teacher session, classroom, parent/enrollment and draft survived full container recreation")
    print("PASS reopened draft manually approved and approval survived a fresh GET; no call jobs created")
    print("PASS revoked contact excluded from duplicate recipients and cannot be processed for outbound use")
