# AUDIRE

Voice-first school-to-parent communication for Indian schools. **Phases 1–4 of 9:** a runnable local foundation and complete frontend interface, with PostgreSQL storage, safe fictional fixtures, and provider interfaces.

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

## Persistent demonstration application

Enter the teacher demo from the welcome page. All main screens are available through desktop or mobile navigation: Overview, Announcement studio, Verification, Classrooms, Parents, History, Delivery tracker, and Settings.

Try the judge’s sample in the studio, process it, confirm the review checks, and save a demo approval. Processing extracts supported details with a local deterministic parser by default. Review every field, correct missing details, save verification to rerun checks, and confirm teacher approval. Translation remains pending. Use the installed Wispr Flow app to dictate into the normal text field; AUDIRE does not record audio or use a Wispr API.

Start the password-free demonstration teacher session from the welcome screen. Classrooms, parent profiles, enrollments, announcement drafts and manual approvals are stored in PostgreSQL and survive refreshes/restarts. Display preferences remain browser-only. Unknown or revoked consent is excluded from eligible recipients. Approval does not place calls. Available roster/history/delivery records come from the backend; translation, speech and telephony remain disconnected. See [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) for routes, components and interaction boundaries.

## What is included

- Next.js App Router with strict TypeScript, a complete responsive teacher interface, design tokens, reusable components and server-rendered backend statistics.
- FastAPI routes, configuration, database sessions, service/repository boundaries, consistent errors and request IDs.
- SQLAlchemy models and a reversible, explicit initial Alembic migration for School and all eleven requested communication entities.
- One fictional school, one teacher, three classrooms, thirty parents and enrollments, three announcements, nine translations, thirty deliveries/call attempts, ten responses, and one initialization audit event.
- Ten parent language preferences each for English (`en`), Hindi (`hi`) and Kannada (`kn`). Twenty sample calls were answered; only ten announcements were acknowledged.
- Strict announcement extraction, deterministic verification and optional Gemini REST adapter, with local fallback. Translation, speech and telephony remain isolated placeholders.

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

[.env.example](.env.example) lists optional flags and provider credentials. Compose defaults work without it. Settings are parsed from the process environment; the Python application does not implicitly read dotenv files.

| Setting | Default | Behavior |
| --- | --- | --- |
| `DEMO_MODE` | `true` | Enables demo summary and local provider placeholders |
| `SEED_DEMO` | `true` | Seeds only while demo mode is also enabled |
| `DATABASE_URL` | Internal local PostgreSQL DSN | Set by Compose; override for direct backend development |
| `DB_WAIT_SECONDS` | `60` | Bounded database connection retry budget for direct startup |
| `EXTRACTION_PROVIDER` | `local` | Set `gemini` explicitly for optional external extraction |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Unset / `gemini-2.5-flash` | Optional; errors or missing credentials fall back locally |
| Other provider credentials | Empty / unset | Reserved; cannot activate translation, speech or calls |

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

Production authentication, real translation/audio generation, telephony, queues and webhooks belong to later phases. Phase 4 adds extraction and verification to persistent demonstration-school workflows, while all real dispatch remains disabled. This stack uses local development credentials and serves a fictional demonstration application with scoped writes; production deployment and real parent data require those later controls.

For isolated smoke verification against a temporary Compose port override, set `AUDIRE_BASE_URL` when running smoke/persistence probes. This option changes the test target only; the application’s default Compose port remains 3000.


## Extraction limits and evaluation

Local mode makes no external request. It supports common English notice templates, explicit calendar/clock values, creation-time IST relative dates and digit-based INR amounts. Unknowns stay blank. Teachers inspect/correct every extracted field; unresolved critical source conflicts block approval and must be corrected in the original notice. Ambiguous weekday/numeric dates are never silently resolved. The parser does not support unrestricted natural language, month-first dates or spelled-out amounts. Ordinary fee reminders still need the existing required event/date/time/location fields confirmed manually before approval.

To use optional Gemini extraction, set `EXTRACTION_PROVIDER=gemini` and `GEMINI_API_KEY` in the backend environment (the optional Compose `.env` mechanism can supply them). Keys stay server-side. Selection sends announcement text to Gemini; network/schema failures fall back locally. No setting enables live calls.

Run the labelled local evaluation with backend dependencies installed:

```sh
python scripts/evaluate_extraction.py docs/EXTRACTION_EVALUATION.json
```

The committed report records measured field exact-match results, including unknown/null labels and unsupported cases. It is a small development corpus, not general-language accuracy or Gemini performance. See [PROGRESS](docs/PROGRESS.md) for actual results and remaining work.
