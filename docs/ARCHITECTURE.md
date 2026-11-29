# AUDIRE architecture — Phases 1–9

## Release runtime (Phase 9)

The current implementation is the Phase 7 product with Phase 8 safeguards and Phase 9 release packaging. Historical phase sections below describe their original boundaries; later sections supersede them. The frontend binds **0.0.0.0:3000 inside its container**, while Compose publishes **127.0.0.1:3000** for local demo safety. The final rehearsal checks both the container network address and host entry point. No schema or state transition changed in Phase 9. See RELEASE_NOTES.md and QA_REPORT.md for current verified capabilities and limitations.

## Runtime and boundaries

```mermaid
flowchart LR
    Browser[Parent / teacher demo browser] -->|localhost:3000| Frontend[Next.js server]
    Frontend -->|app network / HTTP| API[FastAPI routes]
    API --> Services[Services]
    Services --> Repositories[Repositories]
    Repositories -->|data network / SQLAlchemy| DB[(PostgreSQL)]
    Services --> Queue[Persistent DeliveryJob]
    Queue --> Worker[Delivery worker]
    Worker --> DB
    Worker --> Ports[Provider protocols]
    Ports --> Demo[Local parsing / authored samples / simulation]
    Init[Backend initialization] -->|advisory lock / Alembic / seed| DB
```

Only port 3000 is published, on 127.0.0.1. The `data` network is Docker-internal; the backend and PostgreSQL communicate without a host database port. Next.js uses `BACKEND_URL` from its server environment. Browser bundles receive neither database access nor provider credentials. Backend and frontend run as unprivileged users. PostgreSQL uses a named volume; the test profile uses a separate tmpfs database.

FastAPI handlers parse HTTP and delegate to services. Services enforce use-case policy and own transaction boundaries. Repositories own queries. Provider protocols describe extraction, translation, speech generation, and telephony without selecting any vendor. Active keyless workflows use local extraction, exact authored translations/bundled WAVs and persisted simulation events. Optional provider adapters are server-side and live operation is unverified. The legacy demo provider bundle is isolated from those workflows; its placeholder outputs never establish real translation, audio or delivery.

Phase 8 hardens the existing local demonstration boundary without introducing production identity. The fixed application proxy accepts only localhost/loopback Host names, rejects cross-origin mutations, streams request bodies under a 1 MB byte limit and validates UTF-8 before forwarding. Signed telephony callbacks remain a separate fixed-path proxy with a 64 KB form limit; they never receive the teacher cookie. Neither proxy accepts a caller-selected upstream URL. Response headers prevent framing and MIME sniffing and disable browser camera/microphone/geolocation permissions; the CSP covers framing, objects and base URLs, not a complete script policy. External OS dictation into ordinary inputs remains compatible.

Runtime source stays root-owned and unwritable by the application user. Docker explicitly grants read/traverse permissions so restrictive host checkout permissions do not break initialization. Persistent database/audio volumes are separate from source. The isolated release rehearsal uses a private archive, different Compose project/images/volumes, empty provider settings and a restrictive umask; it never tests writes against the user's persistent database. See `QA_REPORT.md` for measured evidence and remaining security limits.

## Startup and recovery

1. PostgreSQL starts and its `pg_isready` health check passes.
2. Backend initialization retries database connections with a configured deadline and per-connection timeout.
3. A PostgreSQL session advisory lock serializes initialization across replicas, including migrations and seed work. The lock releases on process/connection loss.
4. Alembic upgrades to head using explicit versioned DDL. Initialization errors stop startup before HTTP serving.
5. If both demo and seed flags are true, a single transaction inserts missing deterministic UUIDv5 fixtures. Existing records are preserved. A partial failed seed rolls back and can retry safely.
6. Uvicorn serves. `/readyz` checks connectivity and the exact Alembic head; `/healthz` only checks HTTP process liveness.
7. Compose starts Next.js and the delivery worker after backend readiness and monitors all four services. The worker writes its heartbeat only after a successful database cycle.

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


## Phase 5 multilingual preparation and audio

`LanguageService` and `LanguageRepository` own translation versions, review evidence and media access. Internal language codes remain `en`, `hi`, `kn`; Sarvam adapters map them to `en-IN`, `hi-IN`, `kn-IN`. The existing `(announcement, revision, language)` uniqueness constraint deduplicates by language, never by parent. All three supported versions can be prepared once; final approval requires the source and every language currently required by active, consented recipients. Optional languages do not block approval. Required languages are recomputed at approval, so changed language preferences cannot bypass review.

Processing initializes a stored source copy, exact-match pre-translated samples and empty pending rows for unsupported text. This keyless initialization never calls Sarvam. The judge’s authored parent-meeting notice and native-script translations live in `backend/assets/sample-notice.json`; `seed-notices.json` contains exact text for the three original historical fixtures. All four notice sets have three bundled WAVs. Historical fixture matches enrich read-only media presentation without overwriting stored text or provider provenance. Approximate text matching and templated replacement are deliberately absent. Arbitrary notices use teacher-entered translations when live translation is unavailable; no generated-looking fallback text is supplied. Sample reference text is explicitly authored reference content, not a live back-translation.

Optional Sarvam requests are explicit per-language actions, through the existing demo-session and same-origin proxy boundaries. Only announcement text, language codes and speech settings are sent. The translation adapter uses `/translate`, `sarvam-translate:v1`, formal mode, a 2,000-character input limit and native-script output. Forward translation is preserved if live back-translation fails, with a warning. Speech uses the current documented `/text-to-speech` request (`text`, `language_code`, model/speaker, pace, sample rate and WAV codec), with a 2,500-character limit. Defaults select supported `bulbul:v3` / `shubh`; `bulbul:v4-flash` requires its matching persona speaker when configured. Secrets never reach browser data or audit payloads.

Provider HTTP calls use a six-second timeout (configurable within 1–8 seconds), bounded responses and one 250ms-delayed retry on explicit 429/502/503/504 rejection. Timeouts, authentication errors and malformed payloads are not automatically replayed. Calls remain synchronous; the proxy/client deadlines are 45/50 seconds to cover bounded forward/back-translation retries. Translation, audio decoding, WAV validation and storage failures return sanitized errors and preserve prior committed versions. Durable workers, rate limiting and automated reconciliation remain future work.

Migration `0004_languages` extends Translation with content version, back-translation/provider, deterministic checks, teacher review/approval evidence, audio provider/settings/key/duration and a preparation error. A composite foreign key scopes the reviewer to the translation school. Source edits preserve previous revision rows and audio while a new revision has fresh language rows; translation edits increment content version, clear review/back-translation/audio and recalculate checks. Same-language text is a locked source copy. Approved or completed announcements reject all language/audio mutations; editing the source creates a new revision. Final teacher approval pins reviewed required-language versions with an approval timestamp in the same transaction.

Numerical verification is independent of translation providers. Unicode decimal digits, supported English/Hindi/Kannada month names, explicit ISO/day-month-year dates, AM/PM or 24-hour time forms, supported morning/evening markers, INR currencies and remaining numerical tokens are normalized and compared as multisets. Both translated and actual back-translated text are checked when present. Missing translations or mismatches fail; unavailable back-translation/semantic coverage warn and require explicit teacher review. This is not semantic equivalence scoring: spelled-out numbers, ambiguous numeric dates, negation, tone, calendar intent and unsupported linguistic forms need a fluent teacher. Predefined sample checks are labelled deterministic sample comparisons.

Bundled CC0 sample WAVs were synthesized offline with eSpeak NG 1.52.0, not Sarvam, using native en/hi/kn voices. The software/voice-data files are not shipped. `scripts/generate_demo_audio.py` reproduces the assets but is never run at startup. Mechanical pronunciation is a demonstration limitation. Generated Sarvam WAVs use the persistent `audio_data` volume at `/var/lib/audire/audio`; the Docker image initializes ownership for its unprivileged application user. Hashes include announcement identity/revision/original text, language, language content version/text and provider/model/voice/audio settings. Repeated preparation reuses valid cached audio. New source/translation revisions cannot use stale audio URLs; old files remain for history, with garbage collection deferred.

Media is accessed through authenticated announcement/language/revision/version routes. Paths are constrained to bundled names or server-created hexadecimal WAV names; arbitrary paths/URLs are never accepted. The Next.js proxy forwards bytes and Range headers/responses so native players can seek, while retaining private/no-store headers. Browser speech synthesis is a separately labelled preview: a matching language voice must be exposed by the browser, and no default English voice substitutes for Hindi or Kannada. Browser/OS voices may use their own service; they are not persisted or attributed to Sarvam. Text transcripts, native player controls, durations and explicit teacher confirmations support the listen-before-approval flow without pretending to detect human comprehension.


## Phase 6 persistent delivery and event processing

This section supersedes the earlier phase-specific descriptions of disconnected telephony and future dispatch. The previous sections describe historical boundaries. Approval alone still never dispatches: a teacher explicitly queues an approved revision. The demonstration session exposes simulation only in the interface; seeded historical deliveries retain mode `fixture` and are immutable. New records use `simulation` or explicitly gated `live`.

`DeliveryService` rechecks the exact approved revision, manual review and deterministic critical checks, current language reviews/approval and stored WAV availability for every required recipient language. Browser speech cannot satisfy delivery audio. Active classroom membership, active enrollment, current consent evidence and selected recipient restrictions determine eligibility. One delivery per announcement/revision/parent/channel and one job per delivery are enforced by PostgreSQL uniqueness. Repeated dispatch returns the existing batch, rather than adding recipients that changed after dispatch. All gates run before committing the batch and `approved → dispatching` transition.

Migration `0005_delivery` adds Delivery mode/callback evidence, CallAttempt sequence/repeat counters, `DeliveryJob` and `CallEvent`. Composite foreign keys preserve school/delivery/attempt consistency. Existing seed records are untouched. The worker shares the backend image and audio volume; no Redis, broker or external scheduler is required. A database transaction claims work with announcement-first row locks and `SKIP LOCKED`. APIs use the same lock order; locked ORM reads refresh existing identity-map objects to prevent cached state from overwriting a concurrent acknowledgement. Simulation side effects and events commit atomically. Jobs and retry deadlines resume after process/container recreation.

The stored transport vocabulary remains delivery `pending/queued/in_progress/completed/failed/cancelled`, separately from acknowledgement `pending/acknowledged/needs_help/declined`. Attempt states additionally include `dialling`, `ringing`, `answered`, `completed`, `busy`, `no_answer`, `declined`, `failed`, `cancelled`. The API derives display status: pending, dialling, ringing, answered, acknowledged, callback_requested, no_answer, declined, failed or cancelled. Declining a ringing call is not an acknowledgement or a consent revocation. Callback is explicit `ParentResponse.needs_help` plus callback timestamp; it ends the call, with acknowledgement still pending. End without a keypad response preserves an answered/unacknowledged result. Only explicit key 1 creates acknowledged response evidence. A delayed transport failure/completion cannot downgrade it.

Simulation runs queued → dialling → ringing; judges choose a fictional parent, answer/decline and use the native approved-language WAV player. Keys 1/2/3 persist acknowledge/repeat/callback events. Expected attempt ID and sequence reject stale controls; `(provider, event_key)` deduplicates retries. Ignored events retain a reason, accepted events increment sequence and service audit records describe actions without contact details. Repeat is bounded at ten per attempt. Unanswered simulation calls time out after 60 seconds, with at most three attempts and 60-second exponential retry intervals. Answered calls end after ten minutes if no action arrives. Decline and ended-unacknowledged outcomes require an explicit bounded retry; no acknowledgement or cancelled outcome is redialed. Completed → dispatching is allowed only for controlled transport retry, retaining the approved revision. `completed` means no active jobs, not universal acknowledgement. Reconciliation jobs keep dispatching open.

Eligibility is checked before attempts and active events/media reads. Parent language/enrollment/consent changes cancel ineligible pending or active work transactionally, preserving history. Live network calls cannot be atomic with a database consent update: policy is rechecked immediately before submission and active cancellations are best effort. No new attempts are allowed after invalidation. Classroom archiving is observed at the next worker cycle/event.

### Optional Twilio boundary and recovery

The adapter follows the official [Calls REST API](https://www.twilio.com/docs/voice/api/call-resource), [Gather](https://www.twilio.com/docs/voice/twiml/gather), [Play](https://www.twilio.com/docs/voice/twiml/play) and [webhook security](https://www.twilio.com/docs/usage/webhooks/webhooks-security) documentation. It posts outbound calls, requests progress callbacks, serves TwiML with approved-language audio and DTMF actions, and sets `Record=false`, a 30-second ringing timeout and ten-minute call limit. The keypad prompt uses English Twilio `Say`; local-language prompts remain unfinished. The request has an eight-second timeout and bounded response. Outbound POSTs are never automatically replayed after uncertainty.

Live requires all server-side flags, onboarding attestation, valid account/caller settings, HTTPS public root origin and destination allowlist. Both school and parent must be non-demo; `demo:` references are always rejected. Current demo-only access cannot authorize a production tenant, so configuring keys does not create a live demonstration path. Live jobs defer outside 09:00–18:00 Asia/Kolkata. This is a product quiet-hours policy, not telecom compliance certification. No live account, Indian onboarding, public callback reachability or real call was verified.

Submission uses a committed `submitting` marker before the external request. Crash, timeout, missing callbacks or conflicting receipts become `reconcile`; no automatic redial follows an uncertain submission. Status callbacks use the provider sequence; current-attempt late keypad responses may arrive after transport completion, while stale attempts are ignored. Signed callbacks may bind the CallSid before the REST receipt returns. Only confirmed no-answer/busy outcomes schedule bounded retries. Cancel attempts terminate an existing provider call; failures remain reconciliation work. Operator tooling for reconciliation and provider-side cancellation races is still needed before production.

The separate fixed Next.js `/api/telephony/twilio/*` proxy forwards signed forms, not demo cookies. FastAPI checks the configured exact public URL/form HMAC-SHA1 signature, account and bound CallSid; callback requests are disabled by default. Forms and bodies are bounded. Audio uses a per-attempt HMAC-SHA256 URL expiring in 15 minutes and checks current answered-call eligibility. Signed media permits Twilio playback without exposing the teacher cookie or accepting arbitrary file paths. No recordings are requested. A compromised provider token remains security-sensitive and must be rotated operationally.

Dashboard, delivery tracker and simulator poll every two seconds with bounded requests and no overlapping fetches. Last persisted data remains visible on polling errors. Counts preserve answered versus acknowledged and distinguish callback/follow-up work; no simulated percentage or frontend-only status mutation is used. Polling and per-announcement locking are suitable for this demo scale; production throughput, reconciliation UI, retention, observability and authenticated school access are later work.


## Phase 7 presentation and communication insights

The existing application boundaries, database schema, Compose topology and delivery reducer are retained. `InsightRepository` supplies scoped reads and teacher locking; `InsightService` composes existing delivery policy/summary with read-only measurements. API schemas validate analytics and configuration-status output. Metrics are computed from PostgreSQL Delivery/CallAttempt timestamps and explicit acknowledgement evidence; simulation, immutable historical fixtures and live-provider activity are separate selectable datasets. Denominators, time-sample rules and primary-classroom attribution are defined in `API_CONTRACT.md`. These demo-scale reads are not a warehouse or historical enrollment reconstruction.

Start Demo explicitly starts the demo session, then creates/resumes a persisted sample draft and opens `/demo?id=...`. It does not mutate the teacher's active draft or auto-approve. The guide links to the existing studio/review/dispatch/phone screens with the saved ID. A teacher row lock serializes double starts without a new table or fixture. Current classroom/consent data supplies up to three fictional language-specific recipients; missing all eligible contacts yields an actionable error, rather than silently re-granting consent. Source changes, completion or cancellation lead the next Start Demo to a new sample, preserving history.

The dashboard replaces duplicated mixed-source counters with one defined analytics view, accessible labelled breakdown bars and explicit no-data states. The tracker keeps dispatch controls separate from read/filter scope; it adds search, source/announcement/classroom/language/status filters, timestamped polling event detail, bounded retry guidance and safe CSV export. Provider status exposes only configuration categories; it never probes a vendor or returns credentials. Native fields/audio/dialogs remain the interaction primitives. Wispr Flow is still an external tool typing into the editor, not an AUDIRE recording integration.


## Controlled four-phone prototype (29 November 2026)

Explicitly requested after Phase 9. `/pilot` is a separate local operator interface with an optional 32+-character `PILOT_ACCESS_TOKEN`; defaults stay disabled. A successful token exchange provisions a non-demo `AUDIRE-PILOT` school/operator/classroom, separate from all demo fixtures. Expiring hashes reuse the existing tenant-bound session table (legacy name `demo_sessions`) without a schema change; a different cookie/resolver enforces the pilot school and never treats a public demo session as pilot authority. Existing school-scoped announcement/language/review/delivery services are reused. Workspace recipient queries use the authenticated school's demo classification; the pilot has a dedicated exactly-four allowlisted contact import and cannot create arbitrary contacts via the normal demo form. Reads mask phone values; audit data omits them.

Pilot live dispatch requires exactly four currently eligible contacts, approved source/languages/audio, explicit activation, one maximum attempt and an open IST calling window. The worker rechecks these gates; pilot work crossing quiet hours is cancelled rather than deferred to a later day. There is no automatic approval or dialing during onboarding or processing. Real calls use the existing durable worker/Twilio adapter and signed monotonic callbacks. No real provider operation is verified by configuration alone. A new source revision/new notice still requires human review.

Optional `compose.live.yml` adds an Nginx callback-only localhost:8080 ingress for an operator-managed HTTPS tunnel. It exposes Twilio routes only, not teacher APIs. Gateway/backend access logs omit signed media URLs. The teacher UI stays localhost:3000; no public production identity is introduced. Setup/trial restrictions and physical-test limits are documented in LIVE_TRIAL.md.

## Explicit frontend-only presentation build (29 November 2026)

The owner requested a frontend-only preview for Vercel. This is a separate build, not an alternative implementation of the persistent Phase 3–9 backend and not an API outage fallback. `frontend/vercel.json` selects `npm run build:preview`; its build-time `NEXT_PUBLIC_PREVIEW_MODE=true` constant is embedded in Next.js server/browser bundles. Normal Docker/`npm run build` retains the original architecture and local-only proxy security.

In preview mode, server layouts return a clearly fictional starting catalogue/identity without backend reads. Browser `apiRequest` delegates to the isolated `lib/preview` adapter instead of HTTP. Its versioned local-storage store contains fictional rosters, drafts, manual/sample reviews, language versions, simulated deliveries, attempts and explicit accepted/ignored response events. A synchronous read/apply/write transaction reports write failures before success. Pure engine tests cover revision conflicts, approval/language/consent checks, deduplication and monotonic acknowledgement. These browser checks are presentation logic, not secure approval authority or production authentication.

Only the exact authored meeting notice gets predefined structured hints, authored English/Hindi/Kannada versions and three public CC0 sample WAVs. Arbitrary notices require manual fields/translations and cannot queue calls without the sample’s matching audio. No AI/provider request runs here. Polling advances the local simulated queue while the preview is open; no server worker exists. Analytics follow the Phase 7 delivery/attempt/unique-person denominators using only local interactions; fixture/live scopes are empty.

A global banner, storage-specific messages, provider labels and reset confirmation identify the mode. Storage keys are separate from normal workspace preferences/active IDs. `/pilot`, `/api/backend/*` and `/api/telephony/twilio/*` return 404 in a preview build. No real contact, private audio or credential is included. Browser data is editable/clearable, not shared or durable across devices; use fictional information and one tab for recording. This build does not prove backend persistence, authentication, extraction accuracy or carrier connectivity. See `VERCEL_PREVIEW.md` for deployment/test steps and limits.
