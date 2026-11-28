# AUDIRE

Voice-first school-to-parent communication for Indian schools. **Phases 1–8 of 9:** a persistent, multilingual local demonstration with a parent phone simulator, stored communication analytics and independently repeated quality/security checks. Live providers remain optional and unverified.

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

Only frontend port **3000** is published, bound to **127.0.0.1**. Open `http://localhost:3000`; the password-free shared demo is intentionally unavailable to other machines. The demonstration API also rejects non-local Host headers. This is not production authentication: use fictional records only. The backend listens on 8000 inside Compose; PostgreSQL uses an internal, isolated data network and a named volume. Inspect backend operations with:

```sh
docker compose exec backend python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8000/readyz').read().decode())"
docker compose exec db psql -U audire -d audire -c 'SELECT version_num FROM alembic_version;'
docker compose logs backend
```

The backend waits for PostgreSQL, takes a startup advisory lock, applies Alembic migrations, and transactionally seeds demonstration data before serving. Startup errors stop the process; readiness checks the database and schema revision.

## Persistent demonstration application

Press **Start Demo** on the welcome page for a persisted sample and step-by-step guide, or choose **Teacher dashboard** for the normal workspace. All main screens are available through desktop or mobile navigation: Overview, Announcement studio, Verification, Classrooms, Parents, History, Delivery tracker, Parent phone simulator, and Settings.

Try the judge’s sample in the studio, process it, confirm the review checks, and save a demo approval. Processing extracts supported details with a local deterministic parser by default. Review every field, correct missing details, save verification to rerun checks, and confirm teacher approval. The language panel offers predefined translations and playable audio for the exact judge’s sample. Review and confirm English, Hindi and Kannada before final approval. Use the installed Wispr Flow app to dictate into the normal text field; AUDIRE does not record audio or use a Wispr API.

Start the password-free demonstration teacher session from the welcome screen. Classrooms, parent profiles, enrollments, announcement drafts and manual approvals are stored in PostgreSQL and survive refreshes/restarts. Display preferences remain browser-only. Unknown or revoked consent is excluded from eligible recipients. Approval does not place calls. Available roster/history/delivery records come from the backend; keyless samples/manual language preparation and durable simulated calls are available. The simulator uses saved backend events; real calling is disabled by default. See [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) for routes, components and interaction boundaries.

## What is included

- Next.js App Router with strict TypeScript, a complete responsive teacher interface, design tokens, reusable components and server-rendered backend statistics.
- FastAPI routes, configuration, database sessions, service/repository boundaries, consistent errors and request IDs.
- SQLAlchemy models and a reversible, explicit initial Alembic migration for School and all eleven requested communication entities.
- One fictional school, one teacher, three classrooms, thirty parents and enrollments, three announcements, nine translations, thirty deliveries/call attempts, ten responses, and one initialization audit event.
- Ten parent language preferences each for English (`en`), Hindi (`hi`) and Kannada (`kn`). Twenty sample calls were answered; only ten announcements were acknowledged.
- Strict announcement extraction, deterministic verification and optional Gemini REST adapter, with local fallback. Multilingual preparation adds optional Sarvam translation/back-translation and speech, explicitly labelled samples, teacher editing, private WAV playback and compatible browser voice previews. A PostgreSQL worker drives persistent simulated calls, keypad responses and dashboard progress. An optional Twilio adapter is implemented behind explicit safety gates; real calling remains unverified.

Every demo parent's `phone_e164` is **NULL**. Contact references such as `demo:parent-001` cannot be dialed. Fictional consent does not represent consent by any real person. Repeated startup preserves existing fixture IDs and edits.

## Verify

```sh
./scripts/test.sh
./scripts/smoke.sh
./scripts/check_persistence.sh
```

`test.sh` validates Compose, builds the test image, runs integration tests against a separate PostgreSQL `audire_test` database on tmpfs, checks migration drift and downgrade/upgrade, and runs Ruff lint/format checks. It does not touch the persistent demo database. `smoke.sh` checks the rendered frontend, backend health/readiness, seeded counts, and absent phone numbers; it needs host Python 3 and the running default demo stack.

`check_persistence.sh` briefly stops and recreates the local stack. Separately committed database and audio-volume markers must survive; both are removed afterward. This proves volume persistence independently of automatic seeding. It also runs a full create/process/language-review/approve/dispatch workflow, exercises English/Hindi/Kannada call audio and keypad events, verifies those records after recreation, and reruns smoke checks. These probes create clearly fictional test records in the local demo; tests themselves use the separate tmpfs database. Normal `docker compose down` preserves data; **`docker compose down -v` destroys it**.

Frontend checks (Node 24 is used in Docker):

```sh
npm ci --prefix frontend
npm run test --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
```

For the isolated Phase 8 release rehearsal, with Docker Compose, Git, host Python 3, Node 24 and npm installed:

```sh
python3 scripts/audit_repository.py
./scripts/qa_fresh.sh
```

The rehearsal archives the committed `HEAD` into a private temporary directory, starts a fresh independent database/audio volume, installs Playwright Chromium, exercises the judge/roster/security workflows on port 3000, recreates containers, checks saved records and tests database-outage recovery. It temporarily stops only the existing frontend to free port 3000, restores it on exit and never removes existing volumes. First execution requires internet access for dependencies and the browser. Logs, screenshots and session evidence are private local artifacts; do not publish session files or failure traces. QA volumes are retained for inspection. During development, `AUDIRE_QA_TREE=$(git write-tree) ./scripts/qa_fresh.sh` tests the staged snapshot instead. Browser write tests refuse to run without `AUDIRE_QA_ISOLATED=1`; use the wrapper to supply an isolated stack.

See [QA_REPORT](docs/QA_REPORT.md) for independently executed results, the historical credential incident, security boundaries and remaining release limitations. Provider credentials previously committed in `.env.example` were removed in Phase 8; their revocation was confirmed by the project owner. Historical Git objects were preserved. Never reuse historical values or put new credentials in tracked examples.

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
| `SARVAM_API_KEY` | Unset | Optional live translation/back-translation and speech on explicit user action |
| `SARVAM_SPEECH_MODEL` / `SARVAM_SPEAKER` | `bulbul:v3` / `shubh` | Optional model and matching speaker, included in the audio cache key |
| `AUDIO_STORAGE_PATH` | `/var/lib/audire/audio` | Persistent generated audio directory; Compose mounts `audio_data` here |
| `TELEPHONY_PROVIDER` | `simulation` | Only explicit `twilio` can select the optional live adapter |
| `LIVE_CALLING_ENABLED` / `LIVE_ONBOARDING_CONFIRMED` | `false` / `false` | Both required for live calls, alongside all remaining gates |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_VOICE_NUMBER` | Unset | Optional, backend/worker only |
| `PUBLIC_BASE_URL` / `LIVE_ALLOWED_NUMBERS` | Unset | HTTPS public root origin and comma-separated approved non-demo E.164 destinations |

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

Production authentication and operational deployment remain later work. Phase 6 adds a persistent queue, interactive phone simulation, signed optional Twilio callbacks and controlled retries. The demonstration UI cannot make live calls, even when credentials are configured. This stack uses local development credentials and serves a fictional demonstration application with scoped writes; production deployment and real parent data require those later controls.

For isolated smoke verification against a temporary Compose port override, set `AUDIRE_BASE_URL` when running smoke/persistence probes. This option changes the test target only; the application’s default Compose port remains 3000.


## Extraction limits and evaluation

Local mode makes no external request. It supports common English notice templates, explicit calendar/clock values, creation-time IST relative dates and digit-based INR amounts. Unknowns stay blank. Teachers inspect/correct every extracted field; unresolved critical source conflicts block approval and must be corrected in the original notice. Ambiguous weekday/numeric dates are never silently resolved. The parser does not support unrestricted natural language, month-first dates or spelled-out amounts. Ordinary fee reminders still need the existing required event/date/time/location fields confirmed manually before approval.

To use optional Gemini extraction, set `EXTRACTION_PROVIDER=gemini` and `GEMINI_API_KEY` in the backend environment (the optional Compose `.env` mechanism can supply them). Keys stay server-side. Selection sends announcement text to Gemini; network/schema failures fall back locally. No setting enables live calls.

Run the labelled local evaluation with backend dependencies installed:

```sh
python scripts/evaluate_extraction.py docs/EXTRACTION_EVALUATION.json
```

The committed report records measured field exact-match results, including unknown/null labels and unsupported cases. It is a small development corpus, not general-language accuracy or Gemini performance. See [PROGRESS](docs/PROGRESS.md) for actual results and remaining work.


## Multilingual preparation and audio

1. Enter the demonstration teacher session. Load the judge’s sample in the studio, choose a classroom with eligible parents and process it.
2. In verification, inspect the extracted facts and original text. Select each required language in **Languages & listening**. The exact sample has predefined English/Hindi/Kannada text, an authored reference and playable bundled WAVs. The historical seed notices also have labelled audio under History → announcement details → **View languages & audio**.
3. Listen with the native player. Correct translation text if needed and save; changes clear language review, back-translation and obsolete audio. Inspect numerical differences and explicitly confirm each required language.
4. Confirm the announcement checks and final teacher approval. Missing required text, missing language review or unresolved supported critical mismatches block approval. No calls are placed.

For arbitrary new notices without keys, enter Hindi/Kannada translations manually. There is no fabricated or approximate template translation. A matching browser/OS voice can preview saved text; voice availability is detected separately for each language. When none exists, the interface explains that a configured speech provider is needed. Browser voices are not saved or labelled as Sarvam output.

Four predefined notice sets have twelve offline synthetic sample WAVs. Their [CC0-1.0 licence and provenance](backend/assets/demo-audio/LICENSE.md) accompany the files. Mechanical eSpeak NG pronunciation is suitable for a labelled demonstration, not a claim of native-speaker quality. The judge’s fully dated sample is the complete editable approval example; historical short seed notices remain read-only and require explicit source clarification when duplicated.

For live preparation, set `SARVAM_API_KEY` in the backend environment or optional Compose `.env`, then recreate the backend with `docker compose up -d`. Press **Translate with Sarvam**, **Run live back-translation** or **Prepare Sarvam audio / reuse cache** in the language panel. Credential presence is labelled configured, not connected/verified. Each explicit action sends only the saved notice text, languages and provider settings; no parent roster/contact fields are included. Errors preserve prior committed versions and expose retry/manual alternatives.

The adapter follows the current official [translation API](https://docs.sarvam.ai/api-reference/text/translate-text) and [speech API](https://docs.sarvam.ai/api-reference/text-to-speech/convert). Translation uses `sarvam-translate:v1` with a 2,000-character input limit; speech uses WAV at 22,050 Hz with a 2,500-character limit. The default `bulbul:v3`/`shubh` is supported; selecting `bulbul:v4-flash` also requires a matching persona speaker. A maximum of one automatic retry is limited to transient HTTP 429/502/503/504 responses; timeouts and authentication errors require an explicit retry.

Generated WAV files persist in the private `audio_data` volume. Cache keys include announcement revision/content, language, translation content version and provider settings. Identical preparation reuses cached audio; content changes invalidate current access while retaining historical files. Back up both PostgreSQL and audio volumes together. Browser speech is not part of this server cache. Audio garbage collection and background language preparation remain later work; delivery jobs now use the persistent worker.

Numerical verification supports Unicode digits, selected English/Hindi/Kannada month/date/time forms and INR amounts. It is deterministic source comparison, not semantic translation certification. Spelled-out numbers, unsupported formats and meaning require a fluent teacher; unavailable live back-translation is explicitly warned. No live Sarvam credentials were used during repository verification; HTTP shapes, retry/failure paths, binary WAV handling and caching are tested with mocks, while bundled playback and persistence are tested on the actual Docker stack.


## End-to-end judge workflow: simulated phone calls

1. Start the stack, enter the demonstration teacher session and open **Announcement studio**. Choose **Try the judge’s sample** (confirm **Load sample** if a draft exists), keep the exact sample text, choose Grade 1 · A (or another eligible classroom), and process it.
2. Review the extracted facts. Under **Languages & listening**, listen to and confirm every required language version, then confirm the four source checks and approve. English/Hindi/Kannada sample WAVs work offline, without keys.
3. Choose **Prepare simulated delivery**. In Delivery tracker select the approved notice and press **Queue simulated calls**. This commits revision-pinned deliveries/jobs. A separate PostgreSQL worker starts each attempt; repeated dispatch does not duplicate jobs.
4. Open **Parent phone simulator**, select the notice and a fictional parent in the desired language. Answer while ringing, press Play, then **2 Repeat**, **1 Acknowledge**, **3 Request callback**, or **End without acknowledging**. Answer/Decline and no-answer/failure controls also generate backend events. Keys 1/2/3 work while the phone panel has keyboard focus.
5. Open Overview or Delivery tracker and filter by the notice. Counts refresh every two seconds. Answered/unacknowledged, explicit acknowledgement, callback, unanswered and failed are different facts. Refreshing or recreating containers preserves attempts, events and responses.

The complete phone interface is labelled **SIMULATION**. No telephone network, microphone or recording is used. A ringing call times out after 60 seconds; unanswered calls have up to three attempts with backoff. Other unacknowledged outcomes can be retried explicitly within the same limit. Repeat never acknowledges, and only key 1 does. A call workflow may finish with parents still awaiting follow-up.

For arbitrary notices, manually prepared translations remain supported, but delivery requires stored WAV audio in each required language. A compatible browser voice is a preview, not a persisted call asset. Configure optional Sarvam speech before approval if arbitrary call audio is needed. Editing a source requires renewed review; dispatching/completed content cannot be silently changed.

Inspect the worker with `docker compose logs worker` or `docker compose ps`. Its health check tests a fresh database-cycle heartbeat. It shares the backend image, internal database network and persistent `audio_data` volume. No Redis is needed. For direct development, run `python -m app.delivery.worker` separately after migrations and the API.

### Optional live telephony: implemented, unverified

The Twilio adapter follows the documented [Calls API](https://www.twilio.com/docs/voice/api/call-resource), [Gather DTMF](https://www.twilio.com/docs/voice/twiml/gather), [Play audio](https://www.twilio.com/docs/voice/twiml/play) and [signature validation](https://www.twilio.com/docs/usage/security). It submits outbound calls, serves approved audio/TwiML, handles signed status/keypad callbacks and requests `Record=false`. The keypad instruction uses English; local-language prompts need further work. Calls defer outside 09:00–18:00 Asia/Kolkata.

Real calling requires explicit enablement and onboarding confirmation, Twilio account/token/caller, a reachable HTTPS root `PUBLIC_BASE_URL`, an explicit `LIVE_ALLOWED_NUMBERS` allowlist and a non-demo school/contact with valid consent. Every seeded/demo profile is permanently excluded. The current demo session cannot authorize a production tenant; no live toggle or real-phone entry is exposed. Credentials alone cannot place calls. Production identity and verified real-contact onboarding must be implemented before a live workflow is usable.

The public proxy forwards provider forms to signature-checked backend handlers without a teacher cookie. CallSid/account/sequence binding, unique events and short-lived signed media protect callbacks and audio. Timeouts, lost receipts or uncertain submissions become `reconcile`, never an automatic outbound POST replay. Existing-call termination is best effort; provider cancellation races and reconciliation tooling remain unfinished.

No live account, callback hosting or telecom onboarding was available for this phase. HTTP request shapes, HMAC validation, DTMF events, safety gates and recovery were tested locally with mocked provider calls. Actual live outbound calls, Indian carrier acceptance, callback reachability and real keypad/audio behaviour are **unverified**. The keyless simulator and startup do not depend on them.


## Guided demo and communication insights

**Start Demo** opens a saved sample with up to three consented fictional recipients, one per supported language. It resumes an unfinished unchanged sample and never overwrites your own draft. In the guide: open studio → Process → review extracted facts and all required language/audio versions → teacher approval → queue simulation → answer on the parent phone → press 1 to acknowledge. Nothing is approved or dispatched automatically. If every demo contact has been opted out or all classrooms archived, AUDIRE explains that an eligible fictional contact is needed; it never resets consent for convenience.

Overview measures stored activity with selectable **Simulated calls**, **Historical demo fixtures** and **Live provider calls**. The default simulated view cannot include the seed fixtures. Empty live activity shows unavailable rates, never invented pilot results. Denominators and sample counts accompany acknowledgement/answer rates and mean acknowledgement time; expand **How these metrics are counted** for details. Classroom bars attribute each delivery once to its notice's primary classroom; language bars use the pinned delivery language.

Delivery tracker adds announcement, classroom-targeting, language, call/response and follow-up filters, live event timelines and filtered UTF-8 CSV export. The source is included in every export; formula-like spreadsheet values are escaped. Header progress and row-filter scope are labelled separately. Settings reports actual server configuration without returning keys or implying successful live connectivity. Real calling retains all Phase 6 restrictions and remains unverified.
