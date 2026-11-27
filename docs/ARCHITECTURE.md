# AUDIRE architecture — Phases 1–4

## Runtime and boundaries

```mermaid
flowchart LR
    Browser[Parent / teacher demo browser] -->|localhost:3000| Frontend[Next.js server]
    Frontend -->|app network / HTTP| API[FastAPI routes]
    API --> Services[Services]
    Services --> Repositories[Repositories]
    Repositories -->|data network / SQLAlchemy| DB[(PostgreSQL)]
    Services -. future orchestration .-> Ports[Provider protocols]
    Ports --> Demo[Local demo placeholders]
    Init[Backend initialization] -->|advisory lock / Alembic / seed| DB
```

Only port 3000 is published. The `data` network is Docker-internal; the backend and PostgreSQL communicate without a host database port. Next.js uses `BACKEND_URL` from its server environment. Browser bundles receive neither database access nor provider credentials. Backend and frontend run as unprivileged users. PostgreSQL uses a named volume; the test profile uses a separate tmpfs database.

FastAPI handlers parse HTTP and delegate to services. Services enforce use-case policy and own transaction boundaries. Repositories own queries. Provider protocols describe extraction, translation, speech generation, and telephony without selecting any vendor. The current demo provider has no network clients, audio, real translations, or actual call delivery. Seeded multilingual text is authored fixture content.

## Startup and recovery

1. PostgreSQL starts and its `pg_isready` health check passes.
2. Backend initialization retries database connections with a configured deadline and per-connection timeout.
3. A PostgreSQL session advisory lock serializes initialization across replicas, including migrations and seed work. The lock releases on process/connection loss.
4. Alembic upgrades to head using explicit versioned DDL. Initialization errors stop startup before HTTP serving.
5. If both demo and seed flags are true, a single transaction inserts missing deterministic UUIDv5 fixtures. Existing records are preserved. A partial failed seed rolls back and can retry safely.
6. Uvicorn serves. `/readyz` checks connectivity and the exact Alembic head; `/healthz` only checks HTTP process liveness.
7. Compose starts Next.js after backend readiness and monitors all three services.

Container restarts repeat initialization without duplicating fixtures. Normal `down` retains the database volume. A full recreation persistence test uses an independently committed marker that cannot be recreated by the seed. Database connection pools use pre-ping to discard stale connections after a database restart. Runtime health failures are reported through readiness; Compose health status alone does not automatically restart a still-running unhealthy process.

## Data model

Every domain table has a UUID primary key, `created_at` and `updated_at` stored as timezone-aware PostgreSQL timestamps. Creation timestamps default in the database; SQLAlchemy writes refresh `updated_at` on application updates (direct SQL must manage update timestamps itself). State values use named CHECK constraints, rather than PostgreSQL enum types, to simplify future state migrations.

| Entity | Responsibilities and invariants |
| --- | --- |
| School | Root boundary; unique code, timezone, default language and demo flag |
| Teacher | School membership, language and active flag; email unique per school |
| Classroom | School, teacher, academic year; name/year unique per school |
| ParentContact | School, contact reference, language, optional E.164 phone, demo flag, consent status/evidence and revocation timestamp |
| Enrollment | Classroom-to-parent relation plus student reference/name; supports siblings and multiple parent contacts without introducing a premature Student domain |
| Announcement | Author/classroom, dictated original and confirmed text, source language, revision, status and optional schedule |
| AnnouncementVerification | Per-field evidence for an announcement revision; extracted/confirmed value, result, teacher and verification time |
| Translation | Unique announcement/revision/language; translated text, optional audio URI, provider and generation status |
| Delivery | One announcement revision/parent/channel; selected translation/language, transport status and independent acknowledgement status/timestamp |
| CallAttempt | Numbered attempts per delivery; provider correlation, ringing/answer/end timestamps, duration and errors |
| ParentResponse | Explicit response evidence; delivery, optional matching attempt, source, deduplication reference and reception time |
| AuditEvent | School, optional teacher actor, action, logical target and minimal JSON event payload |

School-scoped composite foreign keys prevent cross-school classroom, author, enrollment, verification, translation, delivery and audit-actor assignments. A delivery's translation must match its announcement, revision, school and language. A response's optional call attempt must belong to that delivery. Indexes cover primary relationships, operational state and provider identifiers. Uniqueness constraints guard duplicate enrollments, translations, deliveries, attempt numbers and provider response references.

Foreign keys preserve communication history with restrictive deletion; account deactivation is preferable to deleting referenced records. Logical audit target IDs are deliberately not polymorphic foreign keys, so an audit can describe different entity types. Audit immutability is a future service policy, not a database permission/trigger guarantee in Phase 1.

Consent may be `unknown`, `granted` or `revoked`. Granted consent requires a timestamp and source; revocation requires its timestamp. A demo profile is constrained to a NULL phone. A non-demo profile requires a phone matching the stored E.164 shape; validity, ownership and consent still require later service workflows. Language support is initially restricted to `en`, `hi`, `kn` and can be expanded by migration.

## Call answer versus acknowledgement

These are independent facts:

- Delivery transport: `pending`, `queued`, `in_progress`, `completed`, `failed`, `cancelled`.
- Call attempt: `queued`, `ringing`, `answered`, `completed`, `busy`, `no_answer`, `failed`, `cancelled`.
- Delivery acknowledgement: `pending`, `acknowledged`, `declined`, `needs_help`.
- Explicit response: `acknowledged`, `declined`, `needs_help`, sourced from `dtmf`, `speech`, `teacher` or `demo`.

An answered call has `answered_at`; it does not modify acknowledgement. A completed call retains its answer timestamp. An acknowledged delivery requires `acknowledged_at` and must be backed by an explicit ParentResponse in future write services. The database checks timestamp evidence but does not enforce multi-table workflow transitions; those require transactional services in later phases. Demo fixtures contain twenty answered calls and ten explicit acknowledgements, leaving ten answered-but-unacknowledged deliveries.

Announcement lifecycle values are `draft`, `awaiting_verification`, `verified`, `scheduled`, `completed`, `cancelled`. Field verification uses `pending`, `confirmed`, `corrected`, `rejected`; translations use `pending`, `ready`, `failed`. `completed` means the transport workflow ended, including failures; it does not mean every parent acknowledged. These are state vocabularies only in Phase 1, not working dispatch workflows.

Derived records carry announcement revision numbers so later edits can preserve old evidence while requiring fresh verification and translations. Dispatch must validate the current revision, required fields, classroom membership and current parent consent; these services are not implemented yet. Database constraints are structural and do not replace authorization or dispatch policy.

## Demo and future production boundary

In Phase 1 the only product API was a read-only aggregate demo summary with no parent contact details. There was no authentication, authorization, user CRUD, dictation capture, worker, scheduler, callback endpoint, AI service, speech file storage, or live telephony. Configuring optional credentials cannot activate live adapters. `DEMO_MODE=false` makes provider construction fail closed. Phase 3 adds scoped demonstration-session writes; production identity, AI and dispatch remain absent.

Before real data or public deployment, add authenticated school-scoped access, real consent collection and revocation, verified-content dispatch gates, provider selection, idempotent callbacks, a durable job/outbox design, retention controls, backups, secret provisioning and operational monitoring. Make those choices in their requested phase. No claim of production readiness or regulatory certification is made by this foundation.

## Deployment references

The container structure follows [Next.js deployment guidance](https://nextjs.org/docs/app/getting-started/deploying), [FastAPI container guidance](https://fastapi.tiangolo.com/deployment/docker/), and [Compose startup order and health dependencies](https://docs.docker.com/compose/how-tos/startup-order/).

## Phase 2 frontend boundary

The complete application interface now lives in Next.js App Router routes under `frontend/app`. A shared server layout retrieves the existing demo summary and operational endpoints; `WorkspaceProvider` and `AppShell` supply navigation, local state and action feedback. No backend endpoint, database model, migration, Dockerfile or Compose configuration was changed for Phase 2.

Draft writing, manual review and demo approval are client-only interactions. Explicit actions persist to a versioned browser-storage key; no write request reaches FastAPI. All preview rosters, delivery examples and authored language examples are isolated from API data. Actual aggregate statistics continue to come from PostgreSQL through the existing API; unavailable values remain unavailable. Existing seeded database data is preserved.

Read `DESIGN_SYSTEM.md` before changing interface structure, components, preview data, local persistence, or interaction conventions. It documents routes, token/component ownership, source labels, revision invalidation, keyboard patterns and remaining integration boundaries. The Phase 1 description above records the backend's implemented scope; Phase 2 adds the interface without implementing authentication, AI, dispatch, or roster write services.

## Phase 3 persistent demonstration application

Phase 3 supersedes the browser-only workflow boundary above. The visual design is retained, while classroom, parent, enrollment, draft, manual review, approval, history and delivery reads use PostgreSQL-backed APIs.

Judges explicitly start a demonstration teacher session. An opaque random token is sent as an HttpOnly, SameSite=Lax cookie; only its hash and expiry are stored in PostgreSQL. This grants access only to the seeded demonstration school/teacher while demo mode is enabled. It is a separate access mechanism from future production authentication. Expiry and teacher activity are checked on new API requests; classroom and parent IDs are always resolved within the session school.

The browser uses same-origin `/api/backend/*` Next.js route handlers. Those handlers forward to a fixed server-side `BACKEND_URL` plus `/api/v1/*`, forward only the demo cookie, preserve status/error/request-ID and Set-Cookie headers, reject writes from a different scheme or host, and avoid caching. Browser clients never need Docker hostnames, a published backend port, or provider credentials. Workspace server layouts also validate the demo session. The legacy aggregate summary and operational endpoints remain available for diagnostics.

A new reversible Alembic revision extends the original schema, preserving existing records. Classroom archive flags preserve enrollment/history instead of deleting records. Announcement priority, selection snapshots, manual review and approval metadata support the current revision; revision snapshots preserve previous content/evidence. The existing single classroom foreign key remains the primary classroom; validated UUID selection snapshots add multiple classrooms without destroying historical targeting. Every mutation validates selected IDs against the session school. Archival avoids dangling selection references.

The lifecycle is `draft → processing → review_required → approved → dispatching → completed`, with failed/cancelled branches. Manual processing is synchronous: the service records the processing and review-required transitions in one transaction and supplies blank manual fields. There is no extraction engine or asynchronous worker in this phase. No dispatch endpoint is exposed, so approval stops before dispatching. Dispatching/completed remain explicit future lifecycle states and seeded historical completed records remain readable.

Content, audience, priority or language edits require an expected revision. Editable approved records return to draft, increment revision, clear current approval and require a new manual review; historical snapshots remain. Completed records cannot be edited and can be duplicated into a fresh draft. Approval validates event/purpose, absolute date/time, location, critical numbers, teacher checks, revision and current eligible recipients on the server. The client does not authorize transitions by changing local state.

Eligibility joins current active enrollments, active selected classrooms and contacts with granted consent. Unknown/revoked consent is excluded. Explicit recipient selection cannot bypass these predicates. Consent changes record evidence/time and audit information. Opt-out or unknown consent cancels pending/queued deliveries and queued attempts atomically. Existing archived classroom assignments may be retained when editing a parent, but new assignments to archived classrooms are rejected. No new real calls or provider jobs are created.

Local storage remains suitable only for display preferences and optional identifiers used to reopen a server record. Legacy Phase 2 browser approvals are never trusted as persistent approvals. CSV import, production identity, AI, audio generation, dispatch workers and telephony callbacks remain later work.


## Phase 4 processing and verification

Phase 4 supersedes Phase 3's blank-field processing. `WorkspaceService.process` locks the revision, checks eligibility, transitions through processing and invokes the strict extraction port in `app/processing/engine.py`. Processing is synchronous; the UI shows an indeterminate busy state, not fabricated progress percentages. A durable worker and retry/outbox policy remain later work.

The processing-specific `ExtractionProvider` requires original text plus a timezone-aware creation timestamp and returns an `Extraction` schema. This replaces the legacy demo bundle's empty extraction placeholder for actual announcement processing; the old bundle remains isolated for its translation/speech/telephony placeholders. `LocalProvider` uses supported English templates, regex and calendar parsing without network access. Explicit `EXTRACTION_PROVIDER=gemini` plus `GEMINI_API_KEY` enables Gemini structured JSON extraction; schema violations, network/provider errors and timeouts fall back locally with a sanitized explanation. Credentials alone do not select Gemini or enable calls. The backend app network permits optional outbound extraction while the database stays internal.

Migration `0003_processing` adds nullable JSON `Announcement.processing_data`. It stores the revision, provider, fallback reason, original extraction including nulls/missing/ambiguous fields, creation reference, deterministic check results and a separate empty AI-assessment array. The original text remains unchanged. The teacher's corrected values live in the existing manual review with approval timestamp/revision. Content or targeting edits snapshot all current evidence, increment revision and clear processing and approval; old revisions remain inspectable in persistence.

Relative today/tomorrow/day-after-tomorrow resolve against **announcement creation time in Asia/Kolkata**, including after later edits; they do not use processing wall-clock time. Conflicting/invalid/ambiguous supported dates and times fail verification. Exact supported date/time/deadline, INR amount, numerical token, venue and classroom-source comparisons run independently of the extraction vendor on each saved review and immediately before approval. Weekday/date contradictions and deadline-after-event errors fail. Unknown or unsupported facts produce warnings and require teacher confirmation; deterministic checks do not establish truth for arbitrary language. No AI confidence score is used as authority.

Critical failures block approval on the server. Corrections must match unambiguous source facts; ambiguity/conflicts require editing the original into explicit wording and processing the new revision. This conservative choice avoids silently selecting one interpretation. Existing Phase 3 manual records without processing evidence retain their manual approval path; reprocessing a draft creates Phase 4 evidence. Source date/time/location remain required by the existing approval contract, even for notices whose natural format omits them. Translation, speech, dispatch and acknowledgement behavior are unchanged.

Gemini uses the official [structured output API](https://ai.google.dev/gemini-api/docs/structured-output). The adapter has strict response-shape/calendar validation and bounded HTTP reads/timeouts; live credentials were not used in verification. Evaluation fixtures and measured output are in `tests/evaluation/notices.json` and `docs/EXTRACTION_EVALUATION.json`.
