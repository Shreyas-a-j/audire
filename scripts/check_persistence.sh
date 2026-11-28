#!/bin/sh
# Recreates the local stack while retaining its named volume; briefly interrupts localhost:3000.
set -eu
cd "$(dirname "$0")/.."
probe_dir=$(mktemp -d)
trap 'rm -rf "$probe_dir"' EXIT
python3 scripts/workflow_probe.py create "$probe_dir"
python3 scripts/delivery_probe.py create "$probe_dir"
probe_id=$(python3 -c 'import uuid; print(uuid.uuid4())')
docker compose exec -T backend python - "$probe_id" <<'PY'
import sys
import uuid
from sqlalchemy import select
from app.db.session import SessionLocal
from app.models import AuditEvent, School
with SessionLocal.begin() as session:
    school = session.scalar(select(School).where(School.code == 'AUDIRE-DEMO'))
    assert school is not None
    session.add(AuditEvent(id=uuid.UUID(sys.argv[1]), school_id=school.id, action='foundation.persistence_probe', entity_type='school', entity_id=school.id, event_data={'probe': True}))
from pathlib import Path
from shutil import copyfile
from app.languages.catalogue import ASSETS
from app.core.config import get_settings
copyfile(ASSETS / "demo-audio/meeting-en.wav", Path(get_settings().audio_storage_path) / ("persistence-" + sys.argv[1] + ".wav"))
print('Committed independent database and audio-volume persistence markers:', sys.argv[1])
PY
docker compose down
docker compose up --build -d --wait --wait-timeout 180
docker compose exec -T backend python - "$probe_id" <<'PY'
import sys
import uuid
from app.db.session import SessionLocal
from app.models import AuditEvent
with SessionLocal.begin() as session:
    marker = session.get(AuditEvent, uuid.UUID(sys.argv[1]))
    assert marker is not None, 'Persistent marker disappeared during container recreation'
    session.delete(marker)
from pathlib import Path
from app.languages.catalogue import ASSETS
from app.core.config import get_settings
marker_file = Path(get_settings().audio_storage_path) / ("persistence-" + sys.argv[1] + ".wav")
assert marker_file.read_bytes() == (ASSETS / "demo-audio/meeting-en.wav").read_bytes()
marker_file.unlink()
print('PASS independent database and audio-volume markers survived full container recreation; probes removed')
PY
python3 scripts/workflow_probe.py verify "$probe_dir"
python3 scripts/delivery_probe.py verify "$probe_dir"
./scripts/smoke.sh
