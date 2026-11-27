# API contract — v0.1 / Phase 1

The FastAPI service is available at `http://backend:8000` within the Compose application network. No backend host port is published. Next.js fetches its summary server-side. Swagger UI (`/docs`) and OpenAPI (`/openapi.json`) are available inside that network. All product endpoints are read-only and unauthenticated fictional demo operations.

## Operations

### GET /healthz

Liveness only; does not access PostgreSQL.

```json
{"status":"ok","service":"audire-backend"}
```

Returns 200 while the HTTP service can respond. Does not establish database readiness.

### GET /readyz

Executes a database query and compares `alembic_version` with the installed migration head. Success is HTTP 200:

```json
{"status":"ready","database":"ok","migration":"0001_foundation"}
```

Unreachable database or missing migration tables: 503 `database_unavailable`. A readable but outdated schema: 503 `schema_not_ready`. Readiness is independent of optional demo data and provider credentials.

### GET /api/v1/demo/summary

Returns 200 with an aggregate of the fictional `AUDIRE-DEMO` school:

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
    {"title": "Parent meeting", "classroom": "Grade 1 · A", "status": "completed"},
    {"title": "Reading activity", "classroom": "Grade 2 · A", "status": "completed"},
    {"title": "Sports activity", "classroom": "Grade 3 · A", "status": "completed"}
  ]
}
```

Announcement order is by creation timestamp then ID and is not a user-facing ordering guarantee; at most three are returned. Counts reflect current stored data. `answered_calls` counts attempts with an answer timestamp, including subsequently completed attempts; `acknowledged_deliveries` counts explicitly acknowledged deliveries. Future retries can make the call count exceed the delivery count.

No parent names, phone numbers, student details, credentials or provider tokens are returned. Demo mode disabled: 404 `demo_disabled`. Demo mode enabled but fixtures absent: 503 `demo_not_initialized`.

## Errors and correlation

Every response has a generated `X-Request-ID`. Errors use a stable JSON envelope:

```json
{
  "error": {
    "code": "demo_not_initialized",
    "message": "Demo data has not been initialized.",
    "details": null,
    "request_id": "generated-uuid"
  }
}
```

| HTTP | Code | Meaning |
| --- | --- | --- |
| 404 | `http_404` | Unknown route |
| 405 | `http_405` | Unsupported HTTP method |
| 422 | `validation_error` | Invalid path/query/body input |
| 500 | `internal_error` | Unexpected server failure |
| 503 | `database_unavailable` | Database operation unavailable |
| 503 | `schema_not_ready` | Installed migration head differs from database |
| 404 | `demo_disabled` | Demo endpoint disabled |
| 503 | `demo_not_initialized` | Demo fixtures not present |

Validation `details` is an array of `{ "location": ["query", "field"], "message": "...", "type": "..." }`; raw submitted input is omitted. Other errors currently use `null`. Internal exception strings and connection credentials are omitted. Provider interfaces can raise `provider_unavailable` (503) or `demo_target_required` (400) when later services call them; no provider execution endpoint exists in this phase.

## Reserved for later phases

Teacher authentication, classroom/contact CRUD, dictation intake, extraction, verification updates, translation, dispatch, provider callbacks and parent response handling have **no routes in Phase 1**. Future routes should use `/api/v1`, the same error envelope, explicit response schemas, school-scoped authorization and idempotency where writes can be retried.
