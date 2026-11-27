#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 - <<'PY'
from urllib.request import urlopen
with urlopen('http://localhost:3000/', timeout=15) as response:
    body = response.read().decode()
    assert response.status == 200
    for expected in ('AUDIRE', 'Audire Demonstration School', 'Fictional', 'announcements acknowledged'):
        # The notice uses a lowercase adjective; school/summary checks prove SSR reached the API.
        assert expected.lower() in body.lower(), expected
print('PASS frontend HTTP 200 and server-rendered demonstration summary')
PY
docker compose exec -T backend python - <<'PY'
import json
from urllib.request import urlopen
from sqlalchemy import func, select
from app.db.session import SessionLocal
from app.models import ParentContact
for path in ('/healthz', '/readyz', '/api/v1/demo/summary'):
    with urlopen('http://localhost:8000' + path, timeout=10) as response:
        data = json.load(response)
        assert response.status == 200
        if path.endswith('summary'):
            assert (data['classrooms'], data['parent_contacts'], data['deliveries']) == (3, 30, 30)
            assert (data['answered_calls'], data['acknowledged_deliveries']) == (20, 10)
        print('PASS', path, json.dumps(data, ensure_ascii=False))
with SessionLocal() as session:
    assert session.scalar(select(func.count()).select_from(ParentContact).where(ParentContact.phone_e164.is_not(None))) == 0
print('PASS demonstration contacts have no dialable phone numbers')
PY
