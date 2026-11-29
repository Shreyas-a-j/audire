#!/bin/sh
# Isolated, credential-free release rehearsal; preserves the user's volumes.
set -eu
umask 077
cd "$(dirname "$0")/.."
repo=$(pwd)
qa_root=$(mktemp -d /tmp/audire-phase8-clean-XXXXXX)
qa_project="audire_qa_$(date +%s)"
qa_tree=${AUDIRE_QA_TREE:-HEAD}
git archive "$qa_tree" | tar -x -C "$qa_root"
test ! -e "$qa_root/.env"
export COMPOSE_PROJECT_NAME="$qa_project"
export COMPOSE_FILE="$qa_root/docker-compose.yml:$qa_root/compose.qa.yml"
export AUDIRE_BASE_URL=http://localhost:3000
export AUDIRE_QA_ISOLATED=1
export AUDIRE_QA_STATE="$qa_root/evidence/state"
export AUDIRE_QA_OUTPUT="$qa_root/evidence/playwright"
export AUDIRE_QA_RESULTS="$qa_root/evidence/playwright-results.json"
mkdir -p "$qa_root/evidence"
cat > "$qa_root/compose.qa.yml" <<'YAML'
services:
  backend:
    image: audire-phase8-qa-backend:local
    environment: &keyless
      PILOT_ENABLED: 'false'
      PILOT_ACCESS_TOKEN: ''
      DEMO_MODE: 'true'
      SEED_DEMO: 'true'
      EXTRACTION_PROVIDER: local
      GEMINI_API_KEY: ''
      SARVAM_API_KEY: ''
      AI_API_KEY: ''
      TRANSLATION_API_KEY: ''
      SPEECH_API_KEY: ''
      TELEPHONY_ACCOUNT_ID: ''
      TELEPHONY_AUTH_TOKEN: ''
      LIVE_CALLING_ENABLED: 'false'
      LIVE_ONBOARDING_CONFIRMED: 'false'
      TELEPHONY_PROVIDER: simulation
      TWILIO_ACCOUNT_SID: ''
      TWILIO_AUTH_TOKEN: ''
      TWILIO_VOICE_NUMBER: ''
      PUBLIC_BASE_URL: ''
      LIVE_ALLOWED_NUMBERS: ''
  worker:
    image: audire-phase8-qa-backend:local
    environment: *keyless
  frontend:
    image: audire-phase8-qa-frontend:local
YAML
if [ "${AUDIRE_QA_PILOT:-0}" = 1 ]; then
  cat > "$qa_root/compose.pilot-qa.yml" <<'YAML'
services:
  backend:
    environment: &pilot-test
      PILOT_ENABLED: 'true'
      PILOT_ACCESS_TOKEN: 'operator-test-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
      LIVE_ALLOWED_NUMBERS: '+12025550101,+12025550102,+12025550103,+12025550104'
      DELIVERY_MAX_ATTEMPTS: '1'
  worker:
    environment: *pilot-test
YAML
  export COMPOSE_FILE="$COMPOSE_FILE:$qa_root/compose.pilot-qa.yml"
fi
# Explicit project names make it impossible to reuse the user's default volumes.
if docker volume inspect "${qa_project}_postgres_data" >/dev/null 2>&1; then
  printf '%s\n' 'Refusing a non-fresh QA project' >&2
  exit 1
fi
original_running=$(env -u COMPOSE_PROJECT_NAME -u COMPOSE_FILE docker compose -f "$repo/docker-compose.yml" ps --status running --services | sed -n '/^frontend$/p')
restore() {
  docker compose logs --no-color > "$qa_root/evidence/runtime.log" 2>&1 || true
  docker compose down > "$qa_root/evidence/qa-stop.log" 2>&1 || true
  if [ "$original_running" = frontend ]; then
    env -u COMPOSE_PROJECT_NAME -u COMPOSE_FILE docker compose -f "$repo/docker-compose.yml" start frontend >> "$qa_root/evidence/restore.log" 2>&1 || true
  fi
  printf 'QA evidence retained at %s (isolated volumes retained; original volumes untouched)\n' "$qa_root"
}
trap restore EXIT
if [ "$original_running" = frontend ]; then
  env -u COMPOSE_PROJECT_NAME -u COMPOSE_FILE docker compose -f "$repo/docker-compose.yml" stop frontend > "$qa_root/evidence/original-stop.log" 2>&1
fi
printf '%s\n' "$qa_root" > /tmp/audire-phase8-latest-path
printf '%s\n' "$qa_tree" > "$qa_root/evidence/source-tree.txt"
docker compose config --quiet
if [ "${AUDIRE_QA_NO_CACHE:-0}" = 1 ]; then
  docker compose build --no-cache > "$qa_root/evidence/clean-build.log" 2>&1
fi
docker compose up --build -d --wait --wait-timeout 240 > "$qa_root/evidence/startup.log" 2>&1
docker compose ps > "$qa_root/evidence/services.txt"
docker compose exec -T frontend node -e 'const os=require("node:os"); const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==="IPv4"&&!x.internal).address; if(process.env.HOSTNAME!=="0.0.0.0")process.exit(1); fetch(`http://${ip}:3000`).then(async r=>{if(!r.ok||!(await r.text()).includes("AUDIRE"))process.exit(1); console.log("PASS frontend binds 0.0.0.0:3000 and serves AUDIRE on container network address")}).catch(()=>process.exit(1))' > "$qa_root/evidence/frontend-binding.log"
docker compose exec -T backend python - <<'PY' > "$qa_root/evidence/fresh-seed.txt"
import json
from urllib.request import urlopen
with urlopen('http://localhost:8000/api/v1/demo/summary') as response:
    data=json.load(response)
assert data['parent_contacts']==30 and data['classrooms']==3 and data['deliveries']==30
from sqlalchemy import select, func
from app.db.session import SessionLocal
from app.models import School, Teacher, Classroom, ParentContact
from app.core.config import get_settings
with SessionLocal() as session:
    for model, expected in [(School,1),(Teacher,1),(Classroom,3),(ParentContact,30)]:
        assert session.scalar(select(func.count()).select_from(model))==expected
settings=get_settings()
assert not settings.gemini_api_key and not settings.sarvam_api_key and not settings.twilio_auth_token
assert not settings.live_calling_enabled
print('PASS fresh database: 1 school, 3 classrooms, 30 fictional parents and 30 fixture deliveries')
PY
npm ci --prefix "$qa_root/frontend" > "$qa_root/evidence/npm-ci.log" 2>&1
npm exec --prefix "$qa_root/frontend" -- playwright install chromium > "$qa_root/evidence/browser-install.log" 2>&1
npm run test:e2e --prefix "$qa_root/frontend" > "$qa_root/evidence/playwright.log" 2>&1
(cd "$qa_root" && ./scripts/check_persistence.sh) > "$qa_root/evidence/persistence.log" 2>&1
AUDIRE_QA_RESTART=1 AUDIRE_QA_RESULTS="$qa_root/evidence/restart-results.json" npm run test:e2e --prefix "$qa_root/frontend" -- tests/e2e/restart.spec.ts > "$qa_root/evidence/restart.log" 2>&1
docker compose stop db > "$qa_root/evidence/db-outage.log" 2>&1
python3 - <<'PY' >> "$qa_root/evidence/db-outage.log"
from urllib.request import urlopen
with urlopen('http://localhost:3000',timeout=15) as response:
    assert response.status==200 and 'AUDIRE' in response.read().decode()
print('PASS root remains reachable during database outage; no external keys required')
PY
docker compose exec -T backend python - <<'PY' >> "$qa_root/evidence/db-outage.log"
from urllib.request import urlopen
from urllib.error import HTTPError
try:
    urlopen('http://localhost:8000/readyz',timeout=10)
    raise AssertionError('Readiness must fail while database is down')
except HTTPError as error:
    assert error.code==503
print('PASS readiness returns 503 during database outage')
PY
docker compose up -d --wait --wait-timeout 120 >> "$qa_root/evidence/db-outage.log" 2>&1
(cd "$qa_root" && ./scripts/smoke.sh) > "$qa_root/evidence/smoke.log" 2>&1
printf '%s\n' 'PASS clean checkout, keyless startup, browser workflows, recreation persistence and database-outage recovery'
