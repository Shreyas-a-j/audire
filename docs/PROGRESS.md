# AUDIRE implementation progress

## Phase 1 — foundation, infrastructure and database

Implemented on 27 November 2026. Later-phase application workflows are intentionally outside this delivery.

### Implemented

- Modular monorepo with Next.js/TypeScript, FastAPI/Python, PostgreSQL, SQLAlchemy and Alembic; separate frontend, backend, docs, tests and utility scripts.
- Production-mode Dockerfiles and Compose orchestration. Frontend publishes port 3000; backend and database use service DNS and internal database networking. Unprivileged application containers, readiness dependencies, retries, health checks and a named PostgreSQL volume are included.
- Startup migrations and transactional demo seed, serialized with a PostgreSQL advisory lock. Optional provider credentials and `.env` are unnecessary. Demo defaults are enabled; provider credentials never activate live adapters.
- Twelve domain tables: School plus Teacher, Classroom, ParentContact, Enrollment, Announcement, AnnouncementVerification, Translation, Delivery, CallAttempt, ParentResponse and AuditEvent. Explicit reversible initial migration `0001_foundation` matches ORM metadata.
- UUIDs, timestamps, school-scoped foreign keys, consent evidence/revocation, language constraints, unique enrollments/translations/deliveries/attempts, provider response deduplication references, translation consistency and history-preserving foreign keys.
- Separate call transport and acknowledgement states. Demo data demonstrates twenty answered calls and ten acknowledged announcements.
- Stable fictional fixtures: one school/teacher, three classrooms, thirty parent profiles/enrollments, English/Hindi/Kannada preferences, three announcements, nine translations, thirty deliveries/attempts, ten responses and one audit event. All demo phone fields are NULL.
- Health/readiness endpoints, application settings, session dependencies, service/repository layers, uniform sanitized errors and request IDs, provider protocols and local placeholder adapters.
- Read-only, responsive application page showing real seeded aggregates fetched server-side. Unavailable backend/demo data has an explicit fallback.
- PostgreSQL integration/API/provider tests and test/smoke/persistence scripts. Test DB uses independent credentials/database on tmpfs; transactional fixtures roll back.
- Architecture, API contract, startup/development guide, and agent implementation/testing boundaries.

### Incomplete / reserved for later phases

Authentication and authorization; teacher/classroom/parent management APIs; actual consent collection and revocation workflows; Wispr Flow intake; announcement creation and editing; critical-field extraction and teacher confirmation workflows; real translation and speech; dispatch policy and queues; telephony adapters; callbacks/retries; response aggregation services; complete frontend; backups, CI pipeline and production operations.

Provider protocols are implemented; actual extraction/translation/audio/calls are not. The demo translation placeholder is explicitly marked untranslated. Seeded Hindi/Kannada strings are authored fixtures, not provider results. There is no API for sending a call.

### Architectural decisions

1. School is an explicit tenant boundary, although the requested seed contains only one school. Composite foreign keys prevent cross-school references; later authorization must also scope queries.
2. Enrollment carries student reference/name until a later roster phase needs a separate Student entity.
3. Strings plus CHECK constraints keep persisted states explicit and migration-friendly. Transport completion never implies parent acknowledgement.
4. Verification, translation and delivery carry revision numbers so later edits can invalidate derived content without destroying historical evidence.
5. PostgreSQL is used for integration tests rather than substituting SQLite; this exercises actual UUIDs, checks, foreign keys and migrations.
6. Deterministic UUIDv5 fixture IDs preserve existing demo edits and prevent duplicates across committed restarts. Initialization owns a single seed transaction and takes a startup lock.
7. NULL demo phone fields and `demo:` targets prevent fictional numbers from being accidentally dialed. Live provider selection fails closed in this phase, even with credentials supplied.
8. The frontend fetches internally from the backend on the server. Port 3000 is the only published application entry point.
9. Application services will own write transactions and audit policies. Current database checks establish structure; they do not implement dispatch eligibility, revision approval, consent enforcement or full state machines.

### Verification results

Results below were recorded from actual execution. All commands run from the repository root unless stated otherwise.

| Check | Command | Result |
| --- | --- | --- |
| Compose validation | `docker compose config --quiet` | Passed, no `.env` present |
| Default startup | `docker compose up --build -d --wait --wait-timeout 180` | Passed; frontend, backend and PostgreSQL healthy |
| Frontend type check | `npm ci --prefix frontend`; `npm run typecheck --prefix frontend` | Passed; route types generated before strict TypeScript check |
| Frontend production build | `npm run build --prefix frontend` | Passed; Next.js production build |
| API/rendered-page smoke | `./scripts/smoke.sh` | Passed; frontend HTTP 200, health/readiness 200, expected seeded counts and no phone numbers |
| Volume and seed restart behavior | `./scripts/check_persistence.sh` | Passed; independently committed marker survived `down` and rebuilt container recreation, then was removed; all smoke checks passed afterward |
| Automated integration and quality checks | `./scripts/test.sh` | Passed: **34 tests in 3.89s, zero warnings**, no migration drift, downgrade/upgrade succeeded, Ruff lint passed and 26 files already formatted |
| Cold initialization and committed seed repeat | Isolated test-container `alembic downgrade base`, `python -m app.db.initialize` twice, fixture-count assertions, downgrade/upgrade and `alembic check` | Passed; empty database migrated automatically; two separate initializer processes kept counts at 1 school/teacher, 3 classrooms, 30 parents/deliveries and 1 audit event |
| Shell syntax | `sh -n scripts/test.sh scripts/smoke.sh scripts/check_persistence.sh` | Passed |
| Browser inspection | Desktop screenshot and accessibility tree; narrow viewport DOM measurement | Page renders expected school/language/status content. Narrow viewport reported equal client/scroll widths of 360px; no horizontal overflow |

Issues discovered during verification were fixed: colliding generated constraint names, Alembic path resolution, pytest import/config resolution, unprivileged Ruff cache path, external tests' import classification, generated frontend route types, and the deprecated test HTTP transport. A mobile screenshot capture failed in the browser tooling; desktop visual inspection and the narrow viewport DOM fit check succeeded.

### Known problems and limitations

- No known Phase 1 runtime blocker; all required automated, startup and persistence checks passed.
- This is a local fictional demo without authentication or production secret management. Read-only demo routes must not become real-data routes without school-scoped authorization.
- Database checks validate structural state/evidence; future services must enforce allowed transitions, verification freshness, current consent and explicit-response acknowledgement atomically.
- Audit rows are not protected by append-only database privileges/triggers. `updated_at` is managed by SQLAlchemy on application updates; direct SQL must set it explicitly.
- Languages are currently constrained to English, Hindi and Kannada. Expanding supported languages requires a reviewed migration and provider policy.
- Provider placeholders do not generate usable translations/audio or deliver calls. No durable worker/outbox exists.
- Container base tags are major/minor pinned, not digest locked; first builds require internet access. Application dependency versions are lockfile pinned.

### Recommendations for Phase 2

Confirm the next phase's acceptance criteria, then establish authenticated teacher/school access and school-scoped roster/contact services. Add consent collection and revision-aware announcement draft/verification behavior before any sending capability. Keep live providers disabled until dispatch eligibility, non-demo target validation, explicit activation, idempotent job/callback handling and response-state rules are implemented and tested. Add CI that runs the existing isolated PostgreSQL checks and frontend build.

### Changed files

All files are new in the initial repository commit. Changes are grouped here; Git records the exact manifest.

- Root: `docker-compose.yml`, `.dockerignore`, `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`.
- Frontend: Dockerfile, package manifest/lockfile, Next.js and TypeScript configuration, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, and tracked public-directory placeholder.
- Backend: Dockerfile, locked runtime/development requirements and their input files, quality/test configuration, Alembic configuration/environment/template/initial revision, typed models and package modules for API, configuration/errors, sessions/initialization/seeding, repositories, services, and provider interfaces/demo adapters.
- Tests: `tests/backend/conftest.py`, `test_database.py`, `test_api.py`, `test_providers.py`.
- Utilities: `scripts/test.sh`, `scripts/smoke.sh`, `scripts/check_persistence.sh`.
- Documentation: `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md`, `docs/PROGRESS.md`.
