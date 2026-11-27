# AUDIRE

Voice-first school-to-parent communication for Indian schools. **Phases 1–2 of 9:** a runnable local foundation and complete frontend interface, with PostgreSQL storage, safe fictional fixtures, and provider interfaces.

## Start

Requires Docker Engine/Desktop with Docker Compose v2 or later. From this directory:

```sh
docker compose up --build
```

Open [AUDIRE](http://localhost:3000). No `.env`, API credentials, host Python/Node installation, or external database is needed. The first build downloads container images and locked dependencies and needs internet access. Subsequent startup is self-contained.

For detached startup and an explicit readiness wait:

```sh
docker compose up --build -d --wait --wait-timeout 180
docker compose ps
```

Only frontend port **3000** is published. The backend listens on 8000 inside Compose; PostgreSQL uses an internal, isolated data network and a named volume. Inspect backend operations with:

```sh
docker compose exec backend python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8000/readyz').read().decode())"
docker compose exec db psql -U audire -d audire -c 'SELECT version_num FROM alembic_version;'
docker compose logs backend
```

The backend waits for PostgreSQL, takes a startup advisory lock, applies Alembic migrations, and transactionally seeds demonstration data before serving. Startup errors stop the process; readiness checks the database and schema revision.

## Phase 2 interface

Enter the teacher demo from the welcome page. All main screens are available through desktop or mobile navigation: Overview, Announcement studio, Verification, Classrooms, Parents, History, Delivery tracker, and Settings.

Try the judge’s sample in the studio, process it, confirm the review checks, and save a demo approval. A custom announcement opens manual review fields: AI extraction and translation are pending. Use the installed Wispr Flow app to dictate into the normal text field; AUDIRE does not record audio or use a Wispr API.

Drafts, review copies and preferences can be saved **only on this browser**. They are not written to PostgreSQL or delivered to parents. Local roster/delivery examples are labelled and isolated; dashboard statistics and service status use the existing backend. Pending integrations have explicit disabled controls. See [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) for routes, components and interaction boundaries.

## What is included

- Next.js App Router with strict TypeScript, a complete responsive teacher interface, design tokens, reusable components and server-rendered backend statistics.
- FastAPI routes, configuration, database sessions, service/repository boundaries, consistent errors and request IDs.
- SQLAlchemy models and a reversible, explicit initial Alembic migration for School and all eleven requested communication entities.
- One fictional school, one teacher, three classrooms, thirty parents and enrollments, three announcements, nine translations, thirty deliveries/call attempts, ten responses, and one initialization audit event.
- Ten parent language preferences each for English (`en`), Hindi (`hi`) and Kannada (`kn`). Twenty sample calls were answered; only ten announcements were acknowledged.
- Provider protocols and explicitly labelled local placeholders. No vendor SDKs or live integrations.

Every demo parent's `phone_e164` is **NULL**. Contact references such as `demo:parent-001` cannot be dialed. Fictional consent does not represent consent by any real person. Repeated startup preserves existing fixture IDs and edits.

## Verify

```sh
./scripts/test.sh
./scripts/smoke.sh
./scripts/check_persistence.sh
```

`test.sh` validates Compose, builds the test image, runs integration tests against a separate PostgreSQL `audire_test` database on tmpfs, checks migration drift and downgrade/upgrade, and runs Ruff lint/format checks. It does not touch the persistent demo database. `smoke.sh` checks the rendered frontend, backend health/readiness, seeded counts, and absent phone numbers; it needs host Python 3 and the running default demo stack.

`check_persistence.sh` briefly stops and recreates the local stack. A separately committed audit marker must survive; it is removed afterward. This proves volume persistence independently of automatic seeding. It also reruns smoke checks. Normal `docker compose down` preserves data; **`docker compose down -v` destroys it**.

Frontend checks (Node 24 is used in Docker):

```sh
npm ci --prefix frontend
npm run test --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
```

## Configuration and development

[.env.example](.env.example) lists optional flags and reserved provider credentials. Compose defaults work without it. Settings are parsed from the process environment; the Python application does not implicitly read dotenv files.

| Setting | Default | Behavior |
| --- | --- | --- |
| `DEMO_MODE` | `true` | Enables demo summary and local provider placeholders |
| `SEED_DEMO` | `true` | Seeds only while demo mode is also enabled |
| `DATABASE_URL` | Internal local PostgreSQL DSN | Set by Compose; override for direct backend development |
| `DB_WAIT_SECONDS` | `60` | Bounded database connection retry budget for direct startup |
| Provider credentials | Empty / unset | Reserved and unused; cannot activate live providers |

With `DEMO_MODE=false`, the frontend shows an explicit unavailable summary, migrations still run, seeding is skipped, and live provider selection fails closed. Turning off demo mode does not delete existing demo data. With `SEED_DEMO=false` on an empty database, the summary returns a clear initialization error while readiness still passes.

For direct backend development, use Python 3.13+, install `backend/requirements-dev.txt`, set `DATABASE_URL` to a development PostgreSQL database, then run from `backend/`:

```sh
python -m app.db.initialize
uvicorn app.main:app --reload
```

Dependencies are pinned in `frontend/package-lock.json` and backend requirements lockfiles. Update Python locks using `pip-compile --strip-extras backend/requirements.in` then `pip-compile --strip-extras backend/requirements-dev.in`, and verify the Python 3.13 Docker build.

## Layout and boundaries

```text
frontend/          Next.js application and production Dockerfile
backend/app/       API, configuration, models, repositories, services and provider ports
backend/alembic/   Versioned database migrations
backend/Dockerfile Runtime and isolated test image targets
docs/              Architecture, API contract, implementation progress
tests/backend/     PostgreSQL integration, API and provider tests
scripts/           Test, smoke and persistence utilities
```

Read [ARCHITECTURE](docs/ARCHITECTURE.md), [API_CONTRACT](docs/API_CONTRACT.md), [PROGRESS](docs/PROGRESS.md), and [AGENTS](AGENTS.md) before extending the foundation.

Persistent announcement editing/verification services, authentication, real translation/audio generation, telephony, queues and webhooks belong to later phases. The Phase 2 frontend provides local demonstrations of those workflows; all server-side writes and live integrations remain pending. This stack uses local development credentials and serves a fictional read-only demo; production deployment and real parent data require those later controls.
