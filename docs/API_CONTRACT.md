# API contract — v0.7 / Phase 8 audit

The FastAPI service is available at `http://backend:8000` inside the Compose application network. No backend host port is published. Next.js reaches it server-side through `BACKEND_URL`; browsers use the same-origin proxy at `/api/backend/*`. Swagger UI (`/docs`) and OpenAPI (`/openapi.json`) remain available inside that network.

Phase 8 preserves application endpoint schemas and adds local-demo transport safeguards. Compose publishes `127.0.0.1:3000`; use `http://localhost:3000` or `http://127.0.0.1:3000`. The application proxy returns `403 local_demo_required` for other Host names and `403 origin_rejected` for cross-origin mutations. JSON bodies are capped at 1,000,000 bytes while streaming: excess returns 413; invalid UTF-8 returns 400. The separate Twilio proxy caps streamed forms at 64,000 bytes and retains signature verification. Errors preserve the documented request-ID envelope. These controls do not provide production authentication, user isolation or permission roles.

Phase 3 adds a password-free demonstration teacher session and PostgreSQL-backed classroom, parent, enrollment, announcement and delivery workflows. Phase 4 adds optional Gemini and keyless deterministic extraction. Phase 5 adds multilingual translation/manual review and labelled audio preparation. Phase 6 adds persistent delivery jobs, a keyless phone simulator and signed optional Twilio endpoints. Production authentication and verified real calling remain unfinished. All demonstration contacts are fictional and have no dialable phone number.

## Demonstration session

The opaque session token is sent as an `HttpOnly`, `SameSite=Lax` cookie named `audire_demo`, valid for 8 hours. Only its SHA-256 hash and expiry are stored in `demo_sessions`. The token grants access to the seeded `AUDIRE-DEMO` school/teacher only while demo mode is enabled. This is deliberately separate from any future production identity provider.

Every application endpoint below except operations and demo-summary routes requires a valid session. The separate Phase 6 provider callbacks authenticate with Twilio signatures; signed media uses expiring per-call tokens instead of demo sessions. Missing, expired or inactive-teacher sessions return `401 demo_session_required`.

### POST /api/v1/demo/session

Creates a session and sets the cookie.

```json
{
  "demo": true,
  "teacher": {"id": "uuid", "name": "Demo Teacher Asha"},
  "school": {"id": "uuid", "name": "Audire Demonstration School"},
  "expiresAt": "2026-11-27T18:00:00+00:00"
}
```

Returns 404 `demo_disabled` when demo mode is off and 503 `demo_not_initialized` when fixtures are absent.

### GET /api/v1/demo/session

Returns the same shape for the current valid cookie. Used by workspace server layouts before rendering.

### DELETE /api/v1/demo/session

Deletes the stored session row and expires the cookie. Returns 204.

## Classrooms

Classroom reads and writes are scoped to the session school and teacher. Archived classrooms remain readable and keep their enrollments and announcement history, but cannot be edited, newly selected for an announcement, or used for a new enrollment.

### GET /api/v1/classrooms?search=&archived=

`search` matches the classroom name; `archived` is an optional boolean. Returns an array ordered by name:

```json
[
  {
    "id": "uuid",
    "name": "Grade 1 · A",
    "academicYear": "2026-27",
    "room": "Room 101",
    "isArchived": false
  }
]
```

### POST /api/v1/classrooms

Body: `{ "name": "Grade 4 · B", "academicYear": "2026-27", "room": "204" }`. Returns 201 with the classroom. `name` is 1–80 characters, `academicYear` 1–20, `room` 0–80. Duplicate `(school, name, academicYear)` returns 409 `conflict`.

### PATCH /api/v1/classrooms/{id}

Same body. Returns the updated classroom. Archived classrooms return 409 `classroom_archived`; another school/teacher's classroom returns 404 `not_found`.

### POST /api/v1/classrooms/{id}/archive

Marks the classroom archived. Idempotent. Returns the classroom.

## Parents and enrollments

Parent profiles are demonstration contacts with `phone: null` and a non-dialable `demo:` contact reference. A profile can have zero or more active classroom enrollments. Consent is `unknown`, `granted` or `revoked`; `granted` requires non-empty consent source, which is stored with a timestamp. Revocation records its own timestamp and cancels any `pending`/`queued` deliveries and their queued call attempts for that contact.

### GET /api/v1/parents?search=&classroomId=&language=&consent=

`search` matches parent or student name. Filters are optional. Returns an array ordered by name:

```json
[
  {
    "id": "uuid",
    "name": "Fictional Parent 01",
    "studentName": "Fictional Student 01",
    "language": "en",
    "consent": "granted",
    "consentSource": "Fictional demonstration consent",
    "classroomIds": ["uuid"],
    "phone": null,
    "contactReference": "demo:parent-001"
  }
]
```

### POST /api/v1/parents

Body:

```json
{
  "name": "Fictional Added Parent",
  "studentName": "Fictional Added Student",
  "language": "kn",
  "consent": "granted",
  "consentSource": "Fictional teacher-entered demonstration consent",
  "classroomIds": ["uuid"]
}
```

Returns 201 with the profile. `name`/`studentName` are 1–120 characters, `consentSource` 0–200, and up to 100 classroom IDs are accepted. `language` is `en`, `hi` or `kn`. Granting consent without a source returns 422 `consent_source_required`. Assigning a new enrollment to an archived classroom returns 422 `classroom_archived`; an existing archived enrollment may be retained when editing.

### PATCH /api/v1/parents/{id}

Same body. Replaces the active enrollment set, updates the student name on enrollments, records consent evidence changes, and returns the profile.

## Announcements

Announcement content, audience, priority and language are revisioned. Mutations that change any of those fields require the expected `revision`; a stale revision returns 409 `revision_conflict`. An edit increments the revision, snapshots the previous revision in `announcement_revisions`, returns the record to `draft`, clears the current manual review and approval, and requires a fresh process/review/approve cycle.

### Wire shapes

Draft body (create):

```json
{
  "title": "Notebook reminder",
  "text": "Bring a notebook on 30 November 2026 at 10 AM in Room 101.",
  "classroomIds": ["uuid"],
  "audience": "all",
  "recipientIds": [],
  "priority": "important",
  "language": "en"
}
```

- `title` 1–120 characters, `text` 1–5000.
- `classroomIds` 1–100 active classrooms owned by the session teacher.
- `audience` is `all` or `selected`; `recipientIds` applies only to `selected` and may contain up to 1000 IDs.
- `priority` is `standard`, `important` or `urgent`.
- `language` is `en`, `hi` or `kn`.

Announcement response:

```json
{
  "id": "uuid",
  "title": "Notebook reminder",
  "text": "Bring a notebook on 30 November 2026 at 10 AM in Room 101.",
  "classroomIds": ["uuid"],
  "audience": "all",
  "recipientIds": [],
  "priority": "important",
  "language": "en",
  "revision": 1,
  "savedAt": "2026-11-27T12:00:00+00:00",
  "status": "draft",
  "isArchived": false,
  "recipientCount": 10,
  "review": null
}
```

`recipientCount` is the current server-side eligible recipient count, not a client estimate.

### Lifecycle

```text
draft → processing → review_required → approved → dispatching → completed
             ↓              ↓              ↓            ↓
           failed         failed        cancelled     failed
             ↓              ↓
        draft/cancelled  draft/cancelled
```

`completed` and `cancelled` are terminal. Invalid transitions return 409 `invalid_transition`. This phase exposes `draft → processing`, `review_required → approved`, `→ cancelled`, and content-edit return to `draft`. `failed`, `dispatching` and `completed` are reserved for later asynchronous processing/dispatch; no dispatch endpoint exists.

### Routes

| Method and path | Behaviour |
| --- | --- |
| `GET /api/v1/announcements?search=&archived=` | List the session teacher's announcements, newest first |
| `POST /api/v1/announcements` | Create a draft; 201 |
| `GET /api/v1/announcements/{id}` | Read one announcement |
| `PATCH /api/v1/announcements/{id}` | Update draft/review_required/approved/failed content using `{...draft, revision}` |
| `POST /api/v1/announcements/{id}/process` | `{revision}`; requires an eligible recipient; moves to `review_required` with extracted suggestions and processing evidence |
| `PUT /api/v1/announcements/{id}/review` | `{revision, review}`; saves partial manual verification while `review_required` |
| `POST /api/v1/announcements/{id}/approve` | `{revision, review}`; validates and stores approval, moves to `approved` |
| `POST /api/v1/announcements/{id}/duplicate` | Creates a fresh draft copy; 201 |
| `POST /api/v1/announcements/{id}/archive` | Archives a `completed` announcement; 409 otherwise |
| `POST /api/v1/announcements/{id}/cancel` | `{revision}`; moves a cancellable announcement to `cancelled` |

Only active drafts, `review_required`, `approved` and `failed` records are editable. `processing`, `dispatching`, `completed`, `cancelled` and archived records are locked; completed records can be duplicated into a new draft.

### Manual review and approval

`review` stores teacher-corrected values alongside persisted extraction evidence:

```json
{
  "revision": 1,
  "mode": "manual",
  "event": "Notebook activity",
  "date": "2026-11-30",
  "time": "10:00",
  "location": "Room 101",
  "numbers": "30 November 2026 · 10 AM · 101",
  "checks": {"details": true, "numbers": true, "audience": true, "language": true},
  "approvedAt": null
}
```

Saving a partial review does not require every field. Approval requires all of:

- the review revision matches the current announcement revision;
- status is `review_required` and the record is not archived;
- `event`, `location` and `numbers` are non-empty;
- `date` is a real `YYYY-MM-DD` calendar date and `time` is a valid `HH:MM`;
- all four teacher checks are true;
- at least one currently eligible recipient remains.

Failures return 422 `approval_requirements` or 422 `no_eligible_recipients`. Approval writes one `announcement_verifications` row per field (`event`, `date`, `time`, `location`, `numbers`, `source_text`) for the current revision, stores `approved_at` and `verified_text`, and moves the record to `approved`. It creates no deliveries, calls or provider jobs.

### Recipient eligibility

A parent is eligible only when all of the following hold at read/process/approve time:

- the parent belongs to the session school and is a demonstration contact;
- `consent_status = 'granted'`;
- the parent has an active enrollment in a selected classroom;
- that classroom is active (not archived) and owned by the session teacher.

`audience = 'all'` uses every eligible parent in the selected classrooms. `audience = 'selected'` intersects that set with `recipientIds`; a selection containing an ineligible parent returns 422 `ineligible_recipient`. Unknown and revoked consent are never eligible, and selecting them explicitly cannot bypass the predicate.

## Deliveries

### GET /api/v1/deliveries

Returns stored delivery records for the session teacher's announcements. No live call is running and no dispatch route exists.

```json
[
  {
    "id": "uuid",
    "parentId": "uuid",
    "parentName": "Fictional Parent 01",
    "language": "en",
    "call": "answered",
    "response": "acknowledged",
    "attemptedAt": "2026-11-27T09:00:00+00:00",
    "detail": "Stored demonstration delivery. No live call is running.",
    "announcementTitle": "Parent meeting"
  }
]
```

`call` is `pending`, `dialling`, `answered`, `unanswered` or `failed`. `response` is `awaiting`, `acknowledged` or `callback_requested`. Call state and acknowledgement state remain independent; an answered call never implies acknowledgement.

## Operations

### GET /healthz

Liveness only; does not access PostgreSQL.

```json
{"status":"ok","service":"audire-backend"}
```

### GET /readyz

Executes a database query and compares `alembic_version` with the installed migration head. Success is HTTP 200:

```json
{"status":"ready","database":"ok","migration":"0002_workflows"}
```

Unreachable database or missing migration tables: 503 `database_unavailable`. A readable but outdated schema: 503 `schema_not_ready`.

### GET /api/v1/demo/summary

Read-only aggregate of the fictional `AUDIRE-DEMO` school used by the welcome page and dashboard diagnostics:

```json
{
  "demo_mode": true,
  "school": {"name": "Audire Demonstration School", "timezone": "Asia/Kolkata"},
  "teacher_name": "Demo Teacher Asha",
  "classrooms": 3,
  "parent_contacts": 30,
  "announcements_count": 3,
  "deliveries": 30,
  "answered_calls": 20,
  "acknowledged_deliveries": 10,
  "language_preferences": {"en": 10, "hi": 10, "kn": 10},
  "announcements": [
    {"title": "Parent meeting", "classroom": "Grade 1 · A", "status": "completed"}
  ]
}
```

Counts reflect current stored data and include records created through the Phase 3 APIs. No parent names, phone numbers, student details, credentials or provider tokens are returned.

## Same-origin browser proxy

Browser clients call `/api/backend/<path>` on the Next.js origin. The route handler:

- allows only `demo/session`, `classrooms`, `parents`, `announcements` and `deliveries` paths with safe segments;
- forwards only the `audire_demo` cookie to `${BACKEND_URL}/api/v1/<path>`;
- requires the request `Origin` scheme and host to match the request protocol and `Host` for non-GET/HEAD mutations (requests without an `Origin`, such as CLI probes, are allowed);
- accepts JSON bodies up to 1 MB, rejects other content types, disables redirects and caching, and uses a 15-second timeout;
- preserves upstream status, JSON body, `X-Request-ID` and `Set-Cookie`, and returns a sanitized 502 `backend_unavailable` on connection failure.

## Errors and correlation

Every response has an `X-Request-ID`. Errors use the stable envelope:

```json
{
  "error": {
    "code": "invalid_transition",
    "message": "Cannot transition from approved to processing.",
    "details": null,
    "request_id": "generated-uuid"
  }
}
```

| HTTP | Code | Meaning |
| --- | --- | --- |
| 401 | `demo_session_required` | Missing, expired or invalid demonstration session |
| 404 | `not_found` | Record absent or outside the session school/teacher |
| 404 | `demo_disabled` | Demonstration access disabled |
| 404 | `demo_not_initialized` | Demonstration fixtures absent |
| 404 | `http_404` | Unknown route |
| 405 | `http_405` | Unsupported HTTP method |
| 409 | `invalid_transition` | Status does not permit the requested transition or edit |
| 409 | `revision_conflict` | Expected announcement revision is stale |
| 409 | `conflict` | Unique record conflict or invalid reference |
| 409 | `classroom_archived` | Archived classroom cannot be edited |
| 409 | `announcement_archived` | Archived announcement cannot be processed |
| 422 | `validation_error` | Invalid body/query input; sanitized field details |
| 422 | `consent_source_required` | Granted consent lacks recorded evidence |
| 422 | `ineligible_recipient` | Explicit recipient is not currently eligible |
| 422 | `approval_requirements` | Approval fields, checks or date/time are incomplete |
| 422 | `no_eligible_recipients` | No consenting, actively enrolled recipients remain |
| 422 | `classroom_archived` | New enrollment/announcement targets an archived classroom |
| 500 | `internal_error` | Unexpected server failure |
| 503 | `database_unavailable` | Database operation unavailable |
| 503 | `schema_not_ready` | Installed migration head differs from database |

Validation `details` is an array of `{ "location": [...], "message": "...", "type": "..." }`; raw submitted input is omitted. Internal exception strings and connection credentials are omitted.

## Reserved for later phases

Production identity and authorization, dispatch queues and workers, telephony, provider callbacks, call retries, parent-response ingestion and production operations remain unimplemented. Phase 5 translation/speech routes are documented below. No endpoint schedules or places a call.


## Phase 4 extraction and verification additions

Existing process/review/approval paths and same-origin proxying remain unchanged. `POST /api/v1/announcements/{id}/process` accepts `{revision}` and returns `AnnouncementOutput` synchronously. Provider mode is reported from the actual attempt, never inferred by the client. No credentials are required.

`processingData` is nullable for unprocessed or legacy manual records. Processed records contain:

```json
{
  "revision": 1,
  "provider": "local",
  "fallbackReason": null,
  "reference": "2026-11-27T06:00:00+00:00",
  "timezone": "Asia/Kolkata",
  "extracted": {
    "title": "Meeting", "eventType": "meeting", "targetClassroom": null,
    "eventDate": "2026-11-28", "eventTime": "10:00", "venue": "Room 101",
    "deadline": null, "numbers": ["10", "101"], "amounts": [],
    "parentAction": null, "priority": null,
    "missing": ["targetClassroom", "deadline", "parentAction", "priority"],
    "ambiguous": []
  },
  "checks": [{"name": "time", "status": "passed", "message": "Matches source.", "source": "deterministic"}],
  "aiAssessments": []
}
```

Extraction schema forbids extra keys and coercion, requires every listed key, permits explicit null unknowns, validates actual ISO calendar dates and 24-hour times, and limits editable string lengths. `provider` is `local` or `gemini`; fallback reason is sanitized. `missing` describes the original extraction rather than the corrected review. `checks` statuses are `passed`, `warning`, `failed` or `not_applicable`. `aiAssessments` is deliberately empty; deterministic findings are never labelled AI assessments.

Review adds optional `extractedTitle`, `eventType`, `targetClassroom`, `deadline` (ISO date or empty), `amounts`, `parentAction` and nullable extracted `priority`. These are editable suggestions; operational title/priority/recipient selection remain the draft's fields, editable in the studio with normal revision invalidation. Existing `event`, `date`, `time`, `location`, `numbers`, `checks`, `revision` and `mode: "manual"` retain their contract. Numbers and amounts permit up to 10,000 characters to preserve all numerical tokens from a 5,000-character source.

Saving review recalculates deterministic checks and persists partial corrections. Approval recalculates again; any failed check returns HTTP 422 `critical_verification_failed` in the standard error envelope, without approving. Correcting supported source conflicts requires matching the original, or editing the original and reprocessing. Date/time ambiguity cannot be overridden by ticking a checkbox. Unknown supported values warn and rely on the existing explicit teacher checks. All prior revision/consent/required-field safeguards still apply. Edits to approved content clear approval and processing evidence for the new revision while preserving the previous snapshot.

The local parser covers limited English templates, ISO dates, day/full-month/year dates, unambiguous day/month/year numeric dates, today/tomorrow/day-after-tomorrow, 12/24-hour times and digit-based INR amounts. Month-first dates, spelled-out numbers, unrestricted Hindi/Kannada and contextual multi-event prose require manual correction; absence of a deterministic failure does not certify those expressions. Explicit invalid/ambiguous supported expressions fail closed. The extraction engine never creates calls. Phase 5 adds keyless language/sample-audio initialization alongside processing, documented below.


## Phase 5 language preparation and media

All routes require the scoped demonstration teacher session and use the existing same-origin proxy. Mutations require announcement `revision`; per-language mutations also require `version` (the language content version). Stale values return 409. Approved/archived/completed records reject language/audio mutations with `language_revision_locked`; source edits create a new revision and retain old language rows.

| Route | Body / response |
| --- | --- |
| `GET /api/v1/announcements/{id}/translations` | Read language preparation, no write/provider call |
| `POST /api/v1/announcements/{id}/translations/prepare` | `{revision}`; idempotently prepare source/exact samples/missing-language rows, no external request |
| `PUT /api/v1/announcements/{id}/translations/{en|hi|kn}` | `{revision, version, text, reviewed:false}`; save manual text (up to 5,000 characters). `reviewed:true` explicitly confirms the teacher's language review after critical checks |
| `POST .../translations/{language}/generate` | `{revision, version}`; explicit live Sarvam translation and attempted back-translation. Missing credentials require manual translation; forward failures preserve saved text |
| `POST .../translations/{language}/back-translate` | `{revision, version}`; back-translate saved text with live Sarvam, clearing language review |
| `POST .../translations/{language}/audio` | `{revision, version}`; prepare/reuse configured Sarvam WAV, or reattach an exact bundled sample without keys. Clears language review for another listen |
| `GET .../translations/{language}/audio?revision=N&version=N&cache=hash` | Private WAV bytes, supports Range/206. `cache` makes browser source URLs change with content/provider settings; revision/version are validated. No public filesystem path is exposed |

Preparation returns:

```json
{
  "revision": 1,
  "sourceLanguage": "en",
  "original": "Original dictated text",
  "requiredLanguages": ["en", "hi", "kn"],
  "liveTranslationConfigured": false,
  "liveSpeechConfigured": false,
  "speechModel": "bulbul:v3",
  "versions": [{
    "language": "hi", "version": 1, "text": null,
    "provider": "manual_required", "status": "pending",
    "backTranslation": null, "backTranslationProvider": null,
    "checks": [{"name": "translation", "status": "failed", "message": "Translation is missing.", "expected": [], "actual": []}],
    "reviewedAt": null, "approvedAt": null,
    "audioUrl": null, "audioProvider": null, "audioDuration": null,
    "audioSettings": null, "error": null
  }]
}
```

`live*Configured` reports credential presence, not validated connectivity. Translation providers are `source`, `authored_sample`, `manual_required`, `manual`, `sarvam`; `demo-fixture` (and legacy `demo`) remain readable for historical seed rows. Back-translation provider `sarvam` means an actual returned live back-translation; `authored_sample_reference` means a predefined reference, never a live result. Audio providers are `bundled_espeak_ng` or `sarvam`; a compatible browser voice is client-only and never stored as either. `audioDuration` is measured WAV duration in seconds; missing audio/duration is null. Predefined assets are licensed CC0-1.0 and mechanical synthetic speech.

Critical checks return `passed`, `warning`, `failed`, `not_applicable`, with expected/actual normalized values for visible differences. Missing language text and supported numeric/date/time/INR mismatches prevent language confirmation (`translation_critical_mismatch`). Missing live back-translation is a warning requiring teacher review; no semantic accuracy percentage is fabricated. Editing text clears stale back-translation/review/audio and increments content version. Regenerating or changing audio also clears its language review. Manual corrections are preserved on provider errors; successful live regeneration explicitly replaces that saved language and clears review/audio.

Final `POST .../approve` additionally rechecks all required language versions against current eligible recipient languages. Missing/unreviewed versions return 422 `translation_review_required`; critical mismatches return 422 `translation_critical_mismatch`. Required versions receive `approvedAt` alongside the announcement approval. Optional languages are not approved implicitly. Existing approval/consent/revision gates remain active. Approval still creates no calls/jobs.

Provider errors use the standard envelope: `provider_unconfigured`, `provider_unavailable`, `provider_invalid_response`, `provider_invalid_audio`, `translation_input_limit`, `speech_input_limit`, `speech_provider_required`, `audio_storage_unavailable` or `invalid_audio`. A transient forward failure leaves saved text intact; a back-translation failure after a successful forward request stores the translation with `error` and no fabricated back-translation. Retry controls are explicit in the UI; one bounded automatic retry is limited to transient HTTP rejection.


## Phase 6 delivery contract (application 0.6.0)

These endpoints use the existing demonstration-session cookie and same-origin `/api/backend` proxy. JSON uses camelCase and unknown request fields are rejected. A demo session is school-scoped; it cannot authorize a production tenant. Earlier descriptions of absent dispatch/callbacks are historical. Approval still creates no jobs: dispatch is a separate explicit action.

| Method and `/api/v1` path | Request / result |
| --- | --- |
| `POST /announcements/{id}/dispatch` | `{ "revision": 1, "mode": "simulation" }`; returns `{created, deliveries}`. `live` is accepted only after all server safety gates, and never for demo contacts. Repeating a dispatch returns `created: 0` and existing rows. A revision cannot mix modes. |
| `GET /deliveries?announcementId={uuid}` | Teacher-scoped delivery list; filter optional. Includes historical fixtures, explicitly labelled by mode. |
| `GET /deliveries/{id}` | Delivery plus numbered `attempts` and newest 50 persisted `events` (action, accepted, reason, createdAt). |
| `GET /delivery-summary?announcementId={uuid}` | Live database-derived count snapshot, defined below. |
| `POST /deliveries/{id}/events` | `{eventId, attemptId, expectedSequence, action}`. UUID event/attempt IDs, nonnegative sequence; actions `answer`, `decline`, `acknowledge`, `repeat`, `callback`, `end`, `no_answer`, `fail`. Simulation only. |
| `POST /deliveries/{id}/retry` | `{attemptId}` for the latest completed eligible attempt. Cooldown and total-attempt limit enforced. Returns updated delivery. |
| `POST /deliveries/{id}/cancel` | No body. Cancels simulation work; live active termination is best effort. Historical fixtures reject mutations. |
| `GET /deliveries/{id}/audio?attemptId={uuid}` | Private WAV/Range response only for the current eligible answered simulation call; unavailable before answering or after ending. |

A delivery contains `id`, `announcementId`, `revision`, `parentId`, `parentName`, `language`, `mode` (`fixture/simulation/live`), `call`, `response`, `status`, `callbackRequested`, `answeredBefore`, `attemptedAt`, `detail`, `announcementTitle`, `attempt`, `jobState`, `nextAttemptAt`, `error`, `text`, `audioUrl`, `audioProvider`, `canRetry`. Latest `attempt` is null before worker pickup, otherwise `{id, number, state, sequence, repeatCount, answeredAt, endedAt}`. Nullable fields remain explicit. Media provenance is actual bundled or generated audio; browser speech is not deliverable audio.

`call` distinguishes pending/dialling/ringing/answered/no_answer/declined/failed/cancelled. `response` is independently `awaiting`, `acknowledged` or `callback_requested`. `status` prefers a saved response for display; always inspect both call and response for transport facts. Key 1 creates a ParentResponse and acknowledged timestamp; key 2 increments repeat count without acknowledging; key 3 saves a callback response and ends the attempt. Answer/end/decline alone never acknowledge. Callback requests may remain historical follow-up evidence after a later acknowledgement.

Event responses are `{delivery, deduplicated, ignored, reason}`. Reusing the same event UUID with identical call/action returns the authoritative current delivery without applying twice. Reusing it for another call/action returns 409 `event_key_conflict`. Stale attempt/sequence or invalid call transition is a persisted ignored event with a reason, not an invented UI state. An ignored event returns 200 so clients can refresh and explain it. Distinct late/duplicate events cannot remove acknowledgement. Expected sequence must come from the most recent delivery snapshot. Worker sequence changes during a click can cause an ignored stale action; refresh and retry with a new event UUID. Repeat is capped at ten per attempt.

Dispatch checks approval/revision, source verification, reviewed and approved required-language content, available stored audio, current consent/enrollment/selected classrooms and duplicate records. Failures return the standard request-ID error envelope with codes such as `approval_required`, `verification_required`, `translation_review_required`, `delivery_audio_required`, `no_eligible_recipients`, `revision_conflict`, `delivery_mode_conflict`, `demo_live_call_forbidden` and `live_calling_disabled`. No partial batch is committed. Retry rejects stale attempts, acknowledged/cancelled/active/reconciliation jobs, total-attempt exhaustion or current policy failure. Controlled retry may reopen `completed → dispatching` without editing the approved content/revision. A finished notice is completed even when some recipients remain unacknowledged.

Summary keys are `eligibleRecipients`, `total`, `answered`, `acknowledged`, `answeredUnacknowledged`, `unanswered`, `failed`, `callbackRequests`, `pending`, `pendingFollowups`. Eligibility is current, not a historical delivery snapshot. Across all notices it counts distinct currently eligible parent IDs; outcome counts are delivery rows. `answered` includes any attempt with answer evidence; answered-unacknowledged includes callback requests. Unanswered includes no-answer/declined latest calls. Pending counts queued/waiting/submitting jobs; follow-ups include callback requests, reconciliation and ended/unacknowledged records. Counts overlap intentionally and are not a disjoint funnel. Poll every two seconds, with no-store and last-data error handling.

### Optional Twilio public callbacks

Public origin is configured by `PUBLIC_BASE_URL`. Provider URLs use the fixed Next.js `/api/telephony/twilio` proxy, internally routed to FastAPI `/api/v1/telephony/twilio`. This is separate from the demo-cookie proxy. It accepts only bounded URL-encoded forms and media reads, never arbitrary upstream hosts or demo session cookies.

| Public suffix | Provider input / behaviour |
| --- | --- |
| `POST /status/{attemptId}` | Signed `AccountSid`, bound `CallSid`, `CallStatus`, numeric `SequenceNumber`; handles initiated/ringing/in-progress/completed/busy/no-answer/failed/canceled. Sequence deduplication prevents stale regression. |
| `POST /voice/{attemptId}/{round}` | Signed account/call form; returns TwiML Gather/Play/Say/Hangup for current eligible call. |
| `POST /digits/{attemptId}/{round}` | Signed account/call and `Digits`; key 1 acknowledges, 2 repeats (next round), 3 requests callback. Empty/unsupported input ends. Round is bounded to prevent endless repeat. |
| `GET /media/{attemptId}?expires={unix}&token={hex}` | Fifteen-minute HMAC-bound approved-language WAV; current answered-call/policy check. No teacher cookie is needed. |

Callbacks require live configuration, the documented default Twilio HMAC-SHA1 signature over the exact configured public URL and all form values, matching account and bound CallSid. Authentication failure returns 403; invalid signatures including non-ASCII input fail closed. Callback event references derive from call/status/sequence or keypad round. A valid late current-attempt keypad response may be accepted after transport completion; an old attempt cannot mutate a newer one. No callbacks are accepted for simulator or fixture attempts.

REST submissions use the official Calls endpoint and return a CallSid; Gather handles DTMF and Play serves stored native-language audio. The English keypad prompt, public reachability, account provisioning, Indian telecom approval and actual outbound/keypad behaviour are **unverified** without a live account. `Record=false` requests no recording. A timed-out/uncertain submission is not replayed; `reconcile` needs operator inspection. Existing-call termination is best effort, and queued/ringing provider cancellation races remain unverified. No production auth or live dispatch path is exposed in the demonstration UI.

Sources: [Calls API](https://www.twilio.com/docs/voice/api/call-resource), [Gather](https://www.twilio.com/docs/voice/twiml/gather), [Play](https://www.twilio.com/docs/voice/twiml/play), [signature validation](https://www.twilio.com/docs/usage/security).


## Phase 7 guided demo, analytics and integration status

All new endpoints require the existing school-scoped demonstration session and the fixed same-origin application proxy. No database migration, new worker or provider activation is introduced. Response schemas validate camelCase fields; errors keep the existing request-ID envelope.

| Method and `/api/v1` path | Contract |
| --- | --- |
| `POST /demo/workflow` | Create or resume an exact sample draft with selected fictional consented recipients (up to one per en/hi/kn language) in an active classroom. Returns `AnnouncementOutput`. Teacher row locking serializes repeated starts. Resumes unarchived draft/review-required/approved/dispatching sample records; a completed/cancelled or source-edited sample starts a fresh record. Never overwrites teacher content, grants consent, processes, approves or dispatches automatically. No eligible contacts returns 422 `no_demo_recipients`. |
| `GET /communication-analytics?mode=simulation&announcementId={uuid}` | Mode is `simulation` (default), `fixture` or `live`; no mixed/all mode. Optional notice is validated against the session teacher and school; unknown IDs return 404. Returns the snapshot defined below. |
| `GET /integration-status` | Array of `{id,label,mode,detail}` for extraction, translation, speech, simulation and telephony. Modes are configured/demo/unavailable. Configured means settings exist, not connectivity verified. No secrets or provider network requests. |
| `GET /delivery-summary?mode={mode}&announcementId={uuid}` | Existing contract gains optional mode filter. Omitting it preserves Phase 6 behaviour. Simulator and tracker specify a source. |

Analytics returns `mode`, `summary` (Phase 6 count fields), `uniqueRecipients`, `uniqueAcknowledged`, `unresolvedRecipients`, nullable `acknowledgementRate`, `answeredAttempts`, `startedAttempts`, nullable `answerRate`, nullable `meanAcknowledgementSeconds`, `timedAcknowledgements`, and `classrooms` / `languages` arrays. Breakdown rows contain `{id,name,deliveries,acknowledged,rate}`. Rates are percentages rounded to one decimal. No denominator produces null, not a fabricated zero.

Metric definitions are the source of truth:

- **Eligible recipients**: distinct currently consented, actively enrolled parents in selected notice audiences. Without a notice filter, only notices with a delivery in the chosen mode contribute. Simulation eligibility requires fictional demo contacts; live eligibility also applies non-demo, activation and destination safety gates, so demo contacts never appear as live-eligible. This is current eligibility, not a rate denominator.
- **Unique recipients / unique acknowledged**: distinct stored parent IDs across scoped deliveries / scoped acknowledged deliveries. Multiple notices or retries never inflate unique people.
- **Acknowledgement rate**: acknowledged delivery records divided by all scoped delivery records, including failed/cancelled records. Across notices one parent can contribute several deliveries. This metric is intentionally separate from unique acknowledged people.
- **Call answer rate**: attempts with answer timestamps divided by attempts with start timestamps, including retries. A queued job without a started attempt is excluded. No answer event establishes acknowledgement.
- **Mean acknowledgement time**: mean nonnegative duration between a delivery's first started attempt and its explicit acknowledgement timestamp. Records missing either timestamp are excluded; `timedAcknowledgements` reports the valid sample count. One valid sample is permitted and labelled; this is descriptive, not an SLA or pilot improvement.
- **Callback requests**: scoped deliveries with retained callback evidence, including a request before a later acknowledgement. **Unresolved recipients**: distinct parents with at least one scoped unacknowledged delivery. Counts can overlap with unique acknowledged people who have another unresolved notice.
- **Classroom breakdown**: each delivery attributed once to its announcement's primary classroom, not a reconstructed historic enrollment. A multi-classroom announcement therefore does not multiply outcomes across classes. Labels state this limitation. **Language breakdown** uses the language pinned on the delivery, not a parent's changed preference.

Analytics and tracker poll every two seconds. Counts are live database reads, not materialized pilot results; concurrent activity can change a subsequent snapshot. The tracker refines records by target classroom snapshot, language, call/response status and search. Header progress uses source and notice only; row-filter scope is explained separately. Filtering for answered includes acknowledged answered calls. Detail timelines refresh while open, show timestamped accepted/ignored events and preserve independent call/response state. Retry remains bounded by the existing server policy. CSV exports exactly the filtered rows with explicit mode, quoted UTF-8 values and spreadsheet-formula escaping; no phone fields or secrets are exported.


## Private four-phone pilot (opt-in)

These routes use the existing fixed local-host `/api/backend` proxy, bounded JSON and error envelope. `POST /api/v1/pilot/session` takes `{accessToken}` (server-configured random token, minimum 32 characters); disabled mode returns 404, rejected credentials 401. It issues a distinct `audire_pilot` HttpOnly/SameSite=Strict expiring cookie and clears the demo cookie. `GET /pilot/session` requires that pilot cookie, returns masked contact summaries, classroom ID and configuration-only readiness categories. Demo and pilot sessions cannot read each other's tenant records. Normal application routes also accept a validated pilot cookie, preserving teacher/school scoping. Entering demo clears the pilot cookie.

`PUT /pilot/contacts` takes exactly four `{phone,language}` E.164 contacts plus literal-true `consentConfirmed` and `twilioVerifiedConfirmed`, and `consentSource` (5–200 chars). The unique phone set must exactly equal the server's four-number allowlist; repeat enrollment is idempotent, changing that set through this endpoint is rejected. Verification is operator attestation, not a live Twilio lookup. No call is created.

Existing draft/process/review/translations/approve APIs handle pilot notices and enforce revision/approval/language/audio checks. Existing dispatch requires `mode:live`; pilot contacts cannot use simulation. Pilot dispatch adds exactly-four eligibility, one-attempt activation and current 09:00–18:00 IST checks. Outside hours returns `pilot_quiet_hours` and creates no jobs. Required live gates are rechecked by the worker. All response-state, deduplication, signature, account/CallSid and uncertainty/reconciliation contracts remain unchanged. Full phone numbers are not added to existing output schemas. This is local prototype operator access, not production authentication.

## Frontend-only preview boundary (29 November 2026)

The explicit `npm run build:preview` build has **no public backend API contract**. Existing HTTP endpoints above remain the contract of the normal Docker application. Preview `apiRequest` calls are internal browser commands handled by `lib/preview`, with a compatible subset of UI shapes; they never reach FastAPI and must not be described as server-validated writes. The server-rendered starting identity is fictional, not an authenticated demo-session cookie.

For this build `/api/backend/*`, `/api/telephony/twilio/*` and `/pilot` return 404. Provider keys cannot enable live behavior. Supported browser commands cover roster CRUD, drafts/revisions/history, exact-sample/manual review, predefined/manual language preparation, approval, simulated dispatch/events/retries, scoped summaries and analytics. Unsupported provider operations fail explicitly; arbitrary text never receives fabricated translations/audio. `processingData.provider` additionally permits the presentation-only discriminator `preview` in frontend types; FastAPI responses still use their existing `local`/`gemini` schema.

`audire:browser-preview:v1` stores each browser’s fictional workflow. Separate active/preference keys use the `audire:preview:` prefix. Stored approval is editable browser presentation state, not security evidence. Analytics use the existing documented denominators and empty live/fixture datasets. No browser-only endpoint or state may be used by backend services as approval, consent, identity or delivery authority. See `VERCEL_PREVIEW.md` for bounds, provenance and reset/failure behavior.
