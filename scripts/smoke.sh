#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 - <<'PY'
import os
import json
BASE_URL = os.environ.get("AUDIRE_BASE_URL", "http://localhost:3000").rstrip("/")
from urllib.request import urlopen, build_opener, HTTPCookieProcessor, Request
from urllib.error import HTTPError
from http.cookiejar import CookieJar
with urlopen(BASE_URL + '/', timeout=15) as response:
    body = response.read().decode()
    assert response.status == 200
    for expected in ('AUDIRE', 'Audire Demonstration School', 'Fictional', 'acknowledged deliveries'):
        # The notice uses a lowercase adjective; school/summary checks prove SSR reached the API.
        assert expected.lower() in body.lower(), expected
print('PASS frontend HTTP 200 and server-rendered demonstration summary')
client = build_opener(HTTPCookieProcessor(CookieJar()))
try:
    client.open(BASE_URL + '/api/backend/classrooms', timeout=15)
    raise AssertionError('Missing demo session should be rejected')
except HTTPError as error:
    assert error.code == 401
entry = Request(BASE_URL + '/api/backend/demo/session', data=b'{}', headers={'Content-Type': 'application/json'}, method='POST')
with client.open(entry, timeout=15) as response:
    assert response.status == 200
for resource in ('classrooms', 'parents', 'announcements', 'deliveries', 'delivery-summary', 'communication-analytics', 'integration-status'):
    with client.open(BASE_URL + '/api/backend/' + resource, timeout=15) as response:
        assert response.status == 200
for mode in ('simulation', 'fixture', 'live'):
    with client.open(BASE_URL + '/api/backend/communication-analytics?mode=' + mode, timeout=15) as response:
        analytics = json.load(response)
    assert analytics['mode'] == mode
    assert analytics['summary']['acknowledged'] <= analytics['summary']['total']
    if not analytics['summary']['total']:
        assert analytics['acknowledgementRate'] is None
print('PASS source-separated analytics and no-data rate semantics')
print('PASS demonstration session cookie and all persistent API reads through server proxy')
with client.open(BASE_URL + '/api/backend/announcements', timeout=15) as response:
    records = json.load(response)
for record in [item for item in records if item['status'] == 'completed']:
    with client.open(BASE_URL + '/api/backend/announcements/' + record['id'] + '/translations', timeout=15) as response:
        preparation = json.load(response)
    for version in preparation['versions']:
        if version['audioUrl']:
            request = Request(BASE_URL + version['audioUrl'], headers={'Range': 'bytes=0-43'})
            with client.open(request, timeout=15) as response:
                assert response.status == 206
                assert response.read()[:4] == b'RIFF'
                assert response.headers['Content-Type'].startswith('audio/wav')
print('PASS historical demonstration language records and ranged WAV playback through binary proxy')

for route in ('dashboard' , 'studio', 'verification', 'classrooms', 'parents', 'history', 'deliveries', 'settings', 'simulator', 'demo'):
    with client.open(BASE_URL + '/' + route, timeout=15) as response:
        assert response.status == 200, route
        assert 'AUDIRE' in response.read().decode(), route
    print('PASS application route /' + route)
PY
docker compose exec -T backend python - <<'PY'
import json
from urllib.request import urlopen
from sqlalchemy import func, or_, select
from app.db.session import SessionLocal
from app.models import ParentContact, School
for path in ('/healthz', '/readyz', '/api/v1/demo/summary'):
    with urlopen('http://localhost:8000' + path, timeout=10) as response:
        data = json.load(response)
        assert response.status == 200
        if path.endswith('summary'):
            assert data['classrooms'] >= 3 and data['parent_contacts'] >= 30 and data['deliveries'] >= 30
            assert data['answered_calls'] >= 20 and data['acknowledged_deliveries'] >= 10
        print('PASS', path, json.dumps(data, ensure_ascii=False))
with SessionLocal() as session:
    assert session.scalar(select(func.count()).select_from(ParentContact).join(School).where(or_(ParentContact.is_demo.is_(True), School.is_demo.is_(True)), ParentContact.phone_e164.is_not(None))) == 0
print('PASS demonstration contacts have no dialable phone numbers')
PY
