# AUDIRE implementation progress

## Phase 4 — intelligent extraction and verification

Implemented on 28 November 2026. Existing teacher/roster/draft/history/delivery workflows and the paper-like interface are preserved. Dispatch remains disabled.

### Completed

- Strict extraction schema and processing provider port with Gemini REST and local deterministic implementations. Extracts title, event type, target classroom, event date/time, venue, deadline, numerical tokens, INR amounts, parent action, priority and missing/ambiguous information. Unknown facts remain null in extraction and blank editable review fields.
- Default keyless parsing of common English notices. Optional Gemini requires explicit provider selection plus a server-side key. Network errors, malformed JSON/schema responses and timeout failures return local results with a sanitized fallback explanation. Other provider adapters remain isolated placeholders.
- Creation-time Asia/Kolkata relative-date resolution, absolute calendar conversion, ambiguous numeric/weekday/vague-expression warnings, invalid dates/times, conflicting dates/times, weekday contradictions and deadline ordering checks. Independent mentions of tomorrow and day-after-tomorrow are treated as a conflict.
- Deterministic source comparisons for supported dates/times/deadlines, all raw numerical tokens, INR amounts/currency, classroom identifiers and venues. Results explicitly distinguish passed, warning, failed and not applicable. Provider-reported ambiguity notes are displayed separately; no AI assessment or confidence score is fabricated.
- Server-side approval blocking on unresolved failed deterministic checks, with revalidation on every review save and approval. Teachers can edit every extracted fact. Source conflicts require matching source facts or editing/reprocessing an explicit new revision. Existing consent, required fields and revision checks remain active.
- Reversible `0003_processing` migration stores revision/provider/reference/original extraction/check evidence. Original text is retained; teacher corrections and approved revision remain in manual review. Editing approved content snapshots prior evidence and clears current processing/approval.
- Studio busy feedback, actual provider label, limited-parser explanation, creation-time IST reference, initially unknown fields, provider ambiguity notes, editable structured fields and recalculated check results. Settings and phase labels reflect available extraction. No recording API, translation, speech or call capability was introduced.
- Labelled 25-notice evaluation corpus and reproducible metric script, plus regression tests covering strict Gemini shape rejection, safe fallback, critical checks, creation-time timezone handling, long editor input, source editing and preserved revision evidence.

### Measured evaluation

Run: `.venv/bin/python scripts/evaluate_extraction.py docs/EXTRACTION_EVALUATION.json` (backend dependencies installed in that environment).

The local parser matched **63 of 66 labelled fields: 95.45% exact-match accuracy across 25 notices**. Ambiguity-warning presence matched **25/25 explicit boolean labels**. Null expected values count as labelled fields. This is a small development corpus containing supported templates and selected unsupported cases, not a held-out/general-language benchmark. It measures selected labelled fields rather than all output fields. Gemini accuracy was not measured.

Three measured misses are retained in the committed JSON report: “picnic” event recognition, a month-first “December 3, 2026” date and the spelled-out amount “five hundred rupees”. The parser returned null/empty rather than inventing those values. Ordinary notices, school events, fee reminders, relative dates, missing details, invalid dates/times, conflicting dates/times and ambiguous weekday/numeric dates are included. The initially narrower corpus scored 51/51; the expanded report above supersedes that preliminary result.

### Actual verification

| Check | Executed command | Result |
| --- | --- | --- |
| Backend/integration/quality | `./scripts/test.sh` | **76 tests passed in 11.59s**, no warnings; no migration drift; full downgrade/upgrade and Ruff lint/format checks passed |
| Frontend install | `npm ci --prefix frontend` | Passed |
| Frontend behaviour | `npm run test --prefix frontend` | **23 tests passed**, zero failures |
| Type checking | `npm run typecheck --prefix frontend` | Passed |
| Production build | `npm run build --prefix frontend` | Passed; welcome, all workspace routes and same-origin API proxy built |
| Configuration/startup | `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 180` | Passed without `.env` or keys; default frontend port 3000; all three application services healthy |
| HTTP/API smoke | `./scripts/smoke.sh` | Passed; server-rendered welcome, session/proxy reads, eight workspace routes, health/readiness at `0003_processing`, preserved counts and NULL demo phones |
| Full volume recreation | `./scripts/check_persistence.sh` | Passed; independent marker plus session, roster, draft, original extraction, deterministic checks, corrected review and approved revision survived `down` and rebuild; smoke rerun passed; no call jobs created |
| Browser workflow | Actual local Chromium demonstration entry → type fictional notice → process → wrong-time save → corrected-time save → teacher checks → approve | Passed: local mode and source results visible, wrong time failed, correction passed, approval persisted. No console warnings/errors. Desktop client/scroll widths both 1650px; narrow viewport observed widths both 383px, with no horizontal overflow |
| Patch hygiene | `git diff --check` | Passed |

During verification, long source actions could exceed the existing manual-review field bound; oversized local action/venue suggestions now remain unknown, Gemini suggestion strings are bounded, and critical number/amount capacity preserves supported 5,000-character sources. A new regression test initially used PUT for the existing PATCH route; its method was corrected and the final full suite passed. Browser automation's first label lookup for a time field did not resolve; the observed field ID worked and the actual save/correct/approve flow passed.

### Decisions and known limitations

- Processing is synchronous with an indeterminate UI busy state and bounded Gemini HTTP timeout. Durable jobs, cancellation, retry/backoff, provider rate limiting and operational tracing remain unfinished.
- Local parsing supports limited English formats only: ISO, day/full-month/year, unambiguous numeric day/month/year, today/tomorrow/day-after-tomorrow, AM/PM or 24-hour clocks, specific event/venue/classroom patterns and digit-based INR amounts. It does not provide unrestricted language understanding, Hindi/Kannada extraction, spelled-out numbers or month-first dates. Complex multi-event/time wording is conservatively blocked or left unknown.
- Supported ambiguity/conflicts must be corrected in the source; entering a preferred interpretation in structured fields alone does not bypass the safeguard. Unsupported wording relies on explicit teacher review. Exact raw numerical-token preservation can reject harmless formatting changes, e.g. zero-padded date numbers; preserve the source tokens in the critical-number field.
- The existing approval contract still requires event/date/time/location and all four confirmations. Notices such as fee reminders that naturally omit some of these require manual clarification; nullable notice-type-specific approval rules remain future work.
- Extraction title/priority/classroom are suggestions separate from operational draft metadata. Change title/priority/recipient selection in the studio, which creates a new revision and invalidates approval. No automatic targeting change is made from model output.
- Legacy Phase 3 review records without processing evidence retain their existing manual path. New processing creates Phase 4 evidence; approved historical records are preserved. Production identity remains separate from the demonstration session.
- Live Gemini was **not exercised** because no credentials were configured. HTTP request/schema validation and failure fallback were tested with mocked responses/errors. Provider-reported notes remain distinct from deterministic evidence; `aiAssessments` is empty.
- Evaluation is intentionally small and not multilingual or held out. Actual Wispr Flow dictation, assistive technology and broader cross-browser certification were not exercised; the standard text-input path was used.
- No known Phase 4 startup blocker remains. Fictional records created by browser/persistence probes remain in the demo database, with NULL phones. Production authentication, CSV import, translations/back-translations, audio, queues, telephony, callbacks/retries and parent-response ingestion remain unfinished.

### Changed areas and recommended Phase 5 work

Changes cover the processing engine, optional provider configuration, nullable processing-evidence migration/model, review/API/service contracts, studio/verification/settings integration, phase labels, evaluation corpus/report/runner, backend regressions, persistence probe and architecture/API/design/agent/readme/progress documentation. Git records the exact file manifest.

For Phase 5, establish revision-pinned translation/back-translation with preservation checks for dates, amounts and other critical values; expand the labelled corpus with independently authored multilingual/unsupported examples; validate Gemini with explicitly supplied test credentials. Keep human approval and current-consent rechecks ahead of any later dispatch. Add durable jobs and observability when asynchronous provider work is introduced.


## Phase 3 — persistent demonstration application

Implemented on 27 November 2026. Phase 3 converts the Phase 2 interface into a PostgreSQL-backed demonstration application without changing the visual direction, adding production authentication, or enabling any real call.

### Completed functionality

| Area | Implemented behaviour |
| --- | --- |
| Demonstration access | Password-free teacher entry creates an opaque 8-hour session token. Only its SHA-256 hash and expiry are stored in `demo_sessions`; the token is an HttpOnly, SameSite=Lax cookie. Demo access is separate from production authentication. |
| Classroom management | Create, edit, search, filter by active/archived status, view enrolled parents, and archive with confirmation. Archived classrooms retain enrollments and history but reject editing and new selection. |
| Parent management | Create/edit fictional profiles, assign and remove classroom enrollments, set English/Hindi/Kannada preference, and set unknown/granted/revoked consent with evidence and revocation timestamps. Search and filter by name, classroom, language and consent. Revocation cancels pending/queued deliveries and their queued call attempts. |
| Announcement management | Create, save draft, reopen, edit with revision checks, select active classrooms and eligible recipients, set priority/language, list history, duplicate, archive completed records, and validate required fields. |
| Lifecycle | Explicit `draft → processing → review_required → approved → dispatching → completed` graph with `failed`/`cancelled` branches and invalid-transition rejection. Content/targeting edits increment the revision, snapshot the previous revision, clear approval and return to draft. |
| Manual verification | Processing records `processing` and `review_required` synchronously with blank structured fields. Teachers enter event/date/time/location/numbers, save partial review, and approve only after server-side validation of all fields, four checks, current revision and fresh eligibility. No AI, translation, audio or dispatch is invoked. |
| Integration | Browser writes and reads use the same-origin `/api/backend/*` proxy; the frontend replaces Phase 2 roster/draft/history fixtures with API records. Loading, empty, validation and success/error states are wired through the shared workspace provider. |
| Persistence | Reversible Alembic revision `0002_workflows` adds demo sessions, announcement revision snapshots, archive flags, priority/audience/selection snapshots, manual review/approval metadata and parent student names while preserving Phase 1 records. |

### Architectural decisions

1. Demo sessions are a separate access mechanism, not a placeholder for production authentication. The cookie grants the seeded demonstration school/teacher only while demo mode is enabled; expiry and teacher activity are checked on each API request.
2. Browser traffic never addresses the backend hostname directly. The Next.js proxy forwards only the demo cookie, enforces same-origin mutations, restricts the exposed path surface, caps body size and preserves upstream errors/request IDs.
3. Classroom archive is a soft state. History and enrollments remain intact; eligibility and new-selection queries exclude archived classrooms.
4. Announcement revision is the optimistic-concurrency token. A stale expected revision returns 409; an approved record cannot be silently changed because any content/audience/priority/language edit returns it to draft and requires renewed verification.
5. The Phase 1 single `classroom_id` remains the primary classroom. Validated `classroom_ids` JSON snapshots add multi-classroom targeting without breaking existing history.
6. Eligibility is computed server-side from current active enrollments, active selected classrooms and granted consent. Explicit recipient selection is intersected with that set and cannot bypass consent.
7. Manual processing is synchronous in this phase. `failed`, `dispatching` and `completed` transitions exist in the state graph but no endpoint drives them; no delivery or provider job is created by approval.
8. Audit events are appended for classroom, parent, announcement, review and approval mutations with minimal payloads.

### Actual verification results

| Check | Command | Result |
| --- | --- | --- |
| Backend suite | `./scripts/test.sh` | Passed: **62 tests in 16.05s**, zero warnings; migration drift check, Ruff lint and formatting passed |
| Frontend behaviour | `npm run test --prefix frontend` | Passed: **20 tests**, 0 failures |
| Frontend type check | `npm run typecheck --prefix frontend` | Passed |
| Production build | `npm run build --prefix frontend` | Passed; welcome, eight workspace routes and `/api/backend/[...path]` built |
| Compose configuration/startup | `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 300` | Passed without `.env`; PostgreSQL, backend and frontend healthy |
| End-to-end workflow probe | `python3 scripts/workflow_probe.py create <dir>`; `... verify <dir>` | Passed: classroom, parent/enrollment and draft created through the proxy; draft reopened; manual review approved; approval survived a fresh GET; no delivery jobs created; revoked contact excluded |
| Full persistence | `./scripts/check_persistence.sh` | Passed: independent committed marker, demo session, classroom, parent/enrollment, draft and approval survived `down` and container recreation; smoke checks passed afterward |
| API/render smoke | `./scripts/smoke.sh` | Passed: session cookie, classroom/parent/announcement/delivery reads, all workspace routes, readiness at `0002_workflows`, seed counts and NULL demonstration phones |

One initial probe returned 404 because the running frontend container predated the new proxy route; rebuilding with `docker compose up --build` resolved it. All results above were recorded after that rebuild.

### Final verification on 28 November 2026

- `npm ci --prefix frontend`, `npm run test --prefix frontend`, `npm run typecheck --prefix frontend`, and `npm run build --prefix frontend` passed. The frontend suite now has **23 passing tests**, including current API roster eligibility, archived/opted-out exclusion and origin scheme checks.
- `./scripts/test.sh` passed **62 tests in 11.71s**, with no warnings, no migration drift, and clean Ruff checks. Consent revocation now atomically cancels queued call attempts as well as pending/queued deliveries; the regression test covers both records.
- `docker compose config --quiet` and default `docker compose up --build -d --wait --wait-timeout 180` passed without `.env`. An older Snap Docker frontend initially occupied port 3000; the user freed it, and the current stack was restored to its unchanged default port 3000. A temporary port-3001 override was used only during diagnosis and is not repository configuration.
- `./scripts/smoke.sh` and `./scripts/check_persistence.sh` passed on the standard stack. Smoke/probe tools now accept optional `AUDIRE_BASE_URL` for isolated verification, defaulting to `http://localhost:3000`.
- Actual browser checks passed for demo entry, classroom creation, fictional parent/enrollment creation with Kannada and granted consent, saving/reopening a draft after refresh, entering manual details, approving, and reloading the approved record after full container recreation. Browser console errors/warnings were absent. Screenshot capture failed in the browser tool; DOM/accessibility verification of the saved approval succeeded.
- The same-origin mutation guard now checks scheme and host. No provider, telephony dispatch or new call job was invoked by these checks.

### Remaining limitations

- CSV parent import is not implemented. Parent creation is form-based only.
- Production identity/authorization, AI extraction, translation/back-translation, speech generation, dispatch queues, telephony, callbacks/retries, parent-response ingestion and live notifications remain later phases.
- `failed`, `dispatching` and `completed` transitions are defined but no Phase 3 endpoint drives them. Seeded historical completed records remain readable and duplicable.
- The demonstration database now contains fictional records created by verification probes. They are clearly labelled and non-dialable; tests use the isolated tmpfs test database.
- `frontend/lib/workflow.ts` retains retired Phase 2 local-storage helpers and fixture validation used by the Phase 2 unit tests. The live screens use `eligibleRecipients` and `validatePersistentDraft` against API records; the legacy helpers are not approval authority.
- Browser verification covered real classroom/parent/draft/approval form interactions plus HTTP proxy and rendered-route checks; it is not a full assistive-technology or cross-browser certification.

### Recommended next phase

Add the asynchronous processing/dispatch pipeline behind explicit activation gates, starting with a durable job/outbox design, revision-pinned translation/audio generation, idempotent provider callbacks and current-consent rechecks at dispatch time. Keep production identity separate from the demonstration session and preserve the existing revision/approval evidence model.

## Phase 2 — frontend design system and application interface

Implemented on 27 November 2026. Phase 2 is an interface implementation; the Phase 1 backend, database models/migrations, Dockerfiles and Compose configuration remain unchanged.

### Completed screens

| Route | Implemented interface and working actions |
| --- | --- |
| `/` | Paper-like welcome, demonstration teacher entry, communication journey and real backend fixture counts |
| `/dashboard` | Backend statistics, answered/acknowledged distinction, recent announcements and language preferences |
| `/studio` | Native dictation-compatible editor, title/language/priority, classroom and individual recipient selection, counts, explicit browser save, new draft, judge’s sample, validation and process-to-review navigation |
| `/verification` | Reusable event/absolute date/time fields, original text, critical checks, authored sample translations and back-translations, pending audio component, warnings, confirmation dialog and local approval copy |
| `/classrooms` | Search, classroom cards, fictional roster dialogs and compose-for-class navigation |
| `/parents` | Search/filter by classroom/language/consent, responsive directory, fictional profile dialogs, non-dialable contact references |
| `/history` | Search/filter, backend records and separately labelled local draft/approval copies, detail dialogs |
| `/deliveries` | All seven requested display statuses, independent call/response columns, search/filter, example detail dialogs and status legend |
| `/settings` | Read-only teacher/school, saved browser preferences, new-draft language, table density, reduced motion, real backend/readiness status refresh, pending provider statuses and local reset confirmation |

All workspace routes are reachable through desktop navigation and the mobile navigation dialog. Welcome remains accessible from the workspace. Incomplete backend operations have visible pending labels and disabled controls.

### Design system and reusable behavior

- Warm off-white paper, charcoal text, restrained forest/sage accents, local system fonts and an editorial serif for headings/source text. No downloaded font dependency or decorative media is required.
- Design tokens for color/state, typography, spacing, radii, shadows and motion. Focused stylesheets own primitives, workspace shell, screen layouts, welcome composition and responsive rules. See `docs/DESIGN_SYSTEM.md`.
- Shared buttons/links, inputs/selects/fields, dialogs, tables, notices, empty states, skeletons, navigation, notifications, source labels and distinct status indicators.
- Route and application error boundaries, a not-found screen, server-fetch failure handling, validation feedback and explicit storage-error notifications.
- Skip links, semantic headings/labels, focus indicators, route-heading focus, modal Tab wrapping, Escape dismissal and focus restoration. Native inputs retain normal typing, paste and composition behavior.
- Responsive grid collapse, mobile table record layouts, modal navigation and reduced-motion rules. Notifications occupy normal flow rather than covering controls.

### Integration and local-state decisions

1. Available `/api/v1/demo/summary`, `/healthz` and `/readyz` are fetched server-side via `BACKEND_URL`. Returned shape is checked; failed statistics remain unavailable instead of being replaced by fixtures. Announcement statuses are displayed from the API, including unknown future states as neutral text rather than substituting “completed”.
2. Temporary rosters, delivery examples and authored judge’s sample language content live only in `frontend/lib/demo-data.ts`. Source labels distinguish these from backend records and browser-created copies.
3. `frontend/lib/workflow.ts` owns local draft validation, review eligibility, absolute date validation and saved-data restoration. Browser actions persist only to `audire:phase2:workspace`; no backend write endpoint was added.
4. Every announcement/audience/priority/language edit increments revision and clears review. Event-detail edits clear teacher checks. Browser reload requires renewed checks even if a local historical approval exists. No local approval authorizes a real call.
5. Processing the exact unchanged English judge’s sample supplies authored fixture details. Processing custom text opens manual fields and explicit unavailable translation/audio states; no extraction or translation is fabricated.
6. Wispr Flow instructions describe an installed external tool entering text into a normal editor using the teacher’s configured shortcut. The application does not request microphone permission, record audio, or invent a Wispr API.
7. Call answer, explicit acknowledgement and callback request remain independent. Delivery examples illustrate pending, dialling, answered, acknowledged, unanswered, failed and callback requested states without claiming live activity.
8. The requested `frontend-design` skill was searched for and was unavailable. The installed UI/UX, micro-interaction and agent-writing guidance supported implementation.

### Actual verification results

| Check | Command / method | Result |
| --- | --- | --- |
| Dependency installation | `npm ci --prefix frontend` | Passed; lockfile installed; npm reported zero vulnerabilities |
| Frontend behavior and contrast | `npm run test --prefix frontend` | Passed: **18 tests**, no failures/warnings; covers draft/audience validation, invalidation, sample isolation, absolute dates, approval gating, saved-data recovery, status separation and token contrast |
| Frontend type check | `npm run typecheck --prefix frontend` | Passed; generated route types and strict TypeScript checks |
| Production build | `npm run build --prefix frontend` | Passed; welcome plus all eight workspace routes built |
| Backend regression suite | `./scripts/test.sh` | Passed: **34 tests in 4.48s**, zero warnings; migration drift/reversal and Ruff checks passed |
| Compose validation/startup | `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 180` | Passed without `.env`; PostgreSQL/backend/frontend healthy |
| End-to-end smoke | `./scripts/smoke.sh` | Passed for welcome/all eight workspace routes, health/readiness, seed counts and NULL phone numbers |
| Desktop browser | Welcome, dashboard, studio, approval/history, classrooms, parents, deliveries and settings | Rendered and navigable at the observed 1265px viewport; all eight workspace pages had equal client/scroll widths and no overlapping interactive-control bounds |
| Mobile browser | Navigation dialog and all eight workspace screens at observed 360px width | Welcome and all eight workspace pages had equal client/scroll widths; no horizontal overflow. Parent search returned one matching record; responsive rows remained contained and input font size measured 16px |
| Landscape browser | Verification and parent directory at observed 797px width | Client/scroll widths equal; table remained within viewport |
| Keyboard and workflow browser checks | Invalid process, sample/save/process/check/approval/history, custom input/audience, preference/new-draft behavior, review invalidation, modal Tab/Escape and focus return | Passed; manual date/time inputs synchronized and displayed Wednesday, 2 December 2026 at 9:00 am IST |

The first dialog keyboard check exposed focus leaving a single-control dialog. Explicit Tab wrapping was added and retested successfully, including Escape and focus restoration. Native date/time inputs gained input-event handling in addition to change handling so externally filled values remain synchronized with the review state; this was verified in the rebuilt browser app. A browser tab loaded before a production rebuild required reopening to pick up the new build; final checks used the rebuilt app and reported no console errors/warnings. Stylesheets were split by responsibility after the initial visual pass.

### Remaining integration work and limitations

- Authentication, school-scoped authorization, roster read/write APIs, persistent draft and verification APIs, translation/back-translation, speech generation, dispatch, retries/callbacks and live notifications remain future work.
- Classroom/parent add/edit, audio playback and real telephony controls explicitly show pending integration. There is no real call or recording capability.
- Local storage is unauthenticated demonstration storage; it is not a production data store or cross-device sync. Corrupt/unsupported saved data opens a clean in-memory workspace with a warning; it is not silently overwritten.
- Actual Wispr Flow device dictation was not exercised. Browser checks covered the standard text input path and preservation of normal editor events.
- Browser results are functional/visual checks in the available Chromium surface, not a complete assistive-technology or cross-browser certification.
- No database migration or persistence behavior changed, so the Phase 1 volume-recreation test was not repeated; the existing backend tests and actual seeded read checks passed.

### Recommended next phase

Implement the authenticated, school-scoped APIs that these interfaces need, starting with roster reading and persistent drafts/revision-aware teacher verification. Replace the isolated UI fixtures through a typed adapter rather than spreading API calls across screens. Keep provider activation and dispatch behind the later explicit verification, consent and idempotency controls.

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
