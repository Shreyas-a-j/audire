# Working on AUDIRE

## Scope and architecture

This repository contains the Phase 1 foundation, Phase 2 interface Phase 3 persistent demo workflows, Phase 4 extraction/verification and Phase 5 multilingual/audio preparation and Phase 6 persistent delivery/simulation and Phase 7 guided demo/analytics of a nine-phase plan. Implement only the phase requested in the current task. Read `docs/PROGRESS.md` before changes to determine completed scope and open work. Read `docs/ARCHITECTURE.md` before changing persistence, state transitions, service boundaries, or provider contracts; read `docs/API_CONTRACT.md` before API changes.

The frontend is a Next.js App Router application with strict TypeScript. Fetch backend data from server components via `BACKEND_URL`. FastAPI routes delegate behavior to services; repositories encapsulate database queries. SQLAlchemy models define the domain, Alembic owns schema changes, and PostgreSQL is the integration-test authority. Services own write transactions; dependency-provided sessions close after each request.

## Conventions

- Use typed Python functions, SQLAlchemy 2 typed mappings, Pydantic request/response schemas, and explicit TypeScript types. Keep modules focused by domain boundary.
- Use UUID identifiers, timezone-aware UTC timestamps, and `en`, `hi`, `kn` language codes. Convert time for display using the school's timezone.
- Assign foreign-key IDs explicitly when creating school-scoped records. Composite foreign keys enforce tenant consistency; services must still authorize reads and writes when authentication is introduced.
- Add a new explicit, reversible Alembic revision for schema changes. Treat released migrations as immutable. Review generated SQL and constraint names. Application startup must apply migrations; runtime `metadata.create_all()` is not a migration strategy.
- Separate call transport state from acknowledgement state. Only an explicit parent response may acknowledge an announcement; an answered/completed call alone leaves acknowledgement pending.
- Verification, translation, and delivery records refer to an announcement revision. Content edits must invalidate verification and derived content for the new revision while preserving history.
- Preserve consent source, timestamp and revocation evidence. Future dispatch must enforce current consent and verification before using a provider.
- Keep audit payloads minimal and free of credentials, raw audio, and unnecessary parent details. Preserve historical records; audit events should be appended through services.
- Return the documented error envelope with a request ID; sanitize validation and database errors. Keep provider credentials server-side.

## Safety boundaries

Demo mode is the startup default. Keep optional provider variables optional. Preserve `docker compose up --build` without `.env` or external services. Demo profiles must have NULL phone numbers and non-dialable `demo:` references. Demo fixtures and placeholders must never contact a live provider. A credential alone must never enable live calls. The optional Phase 6 Twilio adapter requires explicit activation, onboarding confirmation, HTTPS callbacks, a destination allowlist and a non-demo tenant/contact. Never enable it merely because a credential exists.

Phase 3 permits scoped database writes through the demonstration-session APIs. Demo access is explicitly separate from production authentication. Treat the opaque session cookie as server-validated access to the demo school only. Browser requests must use the fixed same-origin server proxy. Persist drafts and manual approvals through services; local storage is not approval authority. Use expected revisions to reject stale edits, and invalidate approval when content or targeting changes. Recheck active enrollment/classroom and granted consent for eligible recipients. Enable only explicitly requested simulated dispatch in the demonstration workspace. Production identity and production deployment remain unfinished; the live adapter is unverified against a real account. Temporary UI examples must remain isolated and must not replace available API records. Never commit `.env`, credentials, database files, generated build trees, or virtual environments.

Phase 4 extraction uses the strict schema in `backend/app/processing/engine.py`. Preserve creation-time Asia/Kolkata date resolution, explicit unknowns, deterministic source checks, safe Gemini failure fallback, revision evidence and server-side approval blocking. Run `python scripts/evaluate_extraction.py` in the backend dependency environment when changing parsing; record measured results and unsupported cases. Provider assessments never replace deterministic checks. The legacy demo provider bundle is separate from the processing engine.

Phase 5 language versions use `en`, `hi`, `kn` internally and map to BCP-47 only in provider/browser adapters. Preserve revision and content-version checks, exact-match sample provenance, teacher language reviews, critical-value approval gates and private audio access. Sample assets and their licence live under `backend/assets`; provider settings/content/language determine audio cache keys. Keep optional Sarvam credentials server-side, send only notice text/language/settings, and retain keyless samples/manual editing plus compatible-voice detection. Approved language versions are immutable; new source revisions retain historical translation/audio evidence. Translation text/review fixtures must be explicit in approval tests.

Phase 6 delivery is owned by `DeliveryService`, `DeliveryRepository` and the separate PostgreSQL queue worker in `app/delivery/worker.py`. Keep jobs, attempts, accepted/ignored call events and responses persistent. Recheck current revision approval, reviewed language/audio, consent and active enrollment before dispatch, attempts and events. Lock announcement before delivery/job and refresh already-loaded ORM rows after acquiring locks. Unique delivery/event keys, attempt IDs and expected sequences prevent duplicate/stale writes; acknowledgement is monotonic and requires an explicit response. Never retry an uncertain live outbound submission: retain `reconcile` for operator inspection. Controlled transport retries may reopen completed → dispatching without editing content/approval. Preserve HMAC-authenticated Twilio callbacks, bound account/CallSid, short-lived signed media, 09:00–18:00 IST live hours and `Record=false`. The simulator must use backend events and native stored audio, never local mock statuses or browser speech as call audio.

When changing analytics or tracker filters, read the Phase 7 metric definitions in `docs/API_CONTRACT.md`. Preserve separate simulation/fixture/live scopes, explicit delivery-versus-attempt denominators, distinct-parent counts and null no-data rates. Start Demo may create/resume a draft but must never overwrite teacher content, alter consent, auto-approve or auto-dispatch. Configuration status must expose categories only, not credentials or claims of verified connectivity.

## Verification and completion

Run `./scripts/test.sh` for backend, model, migration, or infrastructure changes. It uses a dedicated tmpfs test database and rollback-scoped fixtures. Test seed idempotency, tenant/relationship constraints, response-state separation, and provider isolation when changing these behaviors. Add tests for observable behavior and failure paths.

Before changing frontend components, tokens, navigation, preview data or local workflows, read `docs/DESIGN_SYSTEM.md`. For frontend changes, run `npm ci --prefix frontend`, `npm run test --prefix frontend`, `npm run typecheck --prefix frontend`, and `npm run build --prefix frontend`. Check semantic headings, keyboard focus, responsive layout, and readable status text.

For startup or Compose changes, run `docker compose config --quiet`, `docker compose up --build -d --wait`, and `./scripts/smoke.sh`. Run `./scripts/check_persistence.sh` when volume, initialization, or seed behavior changes; it briefly recreates the local stack without removing volumes. Never run tests against the persistent demonstration database. Preserve user data and never use `down -v` as routine cleanup.

Update `docs/PROGRESS.md` with actual commands/results, remaining limitations and architectural decisions before finishing. Report failed or unavailable verification explicitly, with the cause. Make a focused Git commit when the user's task permits it; leave unrelated work intact.
