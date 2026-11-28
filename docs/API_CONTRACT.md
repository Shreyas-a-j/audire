# API contract — v0.5 / Phase 5

The FastAPI service is available at `http://backend:8000` inside the Compose application network. No backend host port is published. Next.js reaches it server-side through `BACKEND_URL`; browsers use the same-origin proxy at `/api/backend/*`. Swagger UI (`/docs`) and OpenAPI (`/openapi.json`) remain available inside that network.

Phase 3 adds a password-free demonstration teacher session and PostgreSQL-backed classroom, parent, enrollment, announcement and delivery workflows. Phase 4 adds optional Gemini and keyless deterministic extraction. Phase 5 adds multilingual translation/manual review and labelled audio preparation. There is no production authentication, dispatch worker or telephony endpoint. All demonstration contacts are fictional and have no dialable phone number.

## Demonstration session

The opaque session token is sent as an `HttpOnly`, `SameSite=Lax` cookie named `audire_demo`, valid for 8 hours. Only its SHA-256 hash and expiry are stored in `demo_sessions`. The token grants access to the seeded `AUDIRE-DEMO` school/teacher only while demo mode is enabled. This is deliberately separate from any future production identity provider.

Every endpoint below except the operations and demo-summary routes requires a valid session. Missing, expired or inactive-teacher sessions return `401 demo_session_required`.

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
