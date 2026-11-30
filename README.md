# AUDIRE

**A sent message is not necessarily a received message.**

AUDIRE helps Indian school teachers turn dictated announcements into reviewed multilingual phone messages and track explicit parent acknowledgements. Teachers retain control over the facts, translations, audience and approval. Answering a call never counts as acknowledgement.

**Online product preview:** [audire.vercel.app](https://audire.vercel.app/) — public HTTPS workflow checked on 29 November 2026.

> Two modes: the full local Docker application and a separately labelled **frontend-only Vercel preview**. The preview uses fictional browser-local records, predefined sample language/audio and simulated responses. It has no backend, live AI or real calls. See [Vercel preview setup](docs/VERCEL_PREVIEW.md).

## Submission files

- [Pitch deck PDF](output/pdf/AUDIRE_Pitch_Deck.pdf): eight pages of selectable text covering problem/solution, users, dependencies and launch plan.
- [Voiceover for the supplied two-minute MP4](docs/VIDEO_VOICEOVER_2_MIN.md): 188 words, matched to actual screen changes and sample-audio pauses.
- [Alternative longer narration](docs/DEMO_PITCH_3_MIN.md): 289 words for a separate 2:45 recording.
- [Submission audit](docs/SUBMISSION_AUDIT.md) and [final checklist](docs/SUBMISSION_CHECKLIST.md): actual checks and remaining owner actions.
- A captioned 120.04-second MP4 is prepared locally at `output/video/AUDIRE_Demo_Submission.mp4` and excluded from Git. **The owner still needs to upload a reviewed video to YouTube as Public or Unlisted and provide its actual link.** No YouTube upload is claimed.

## Start the demonstration

Requires Git and Docker Engine/Desktop with Docker Compose v2 or later. The first build needs internet access to download images and locked dependencies. No host Node/Python installation, external database, `.env` or API key is required.

```sh
git clone https://github.com/Shreyas-a-j/audire.git
cd audire
docker compose up --build
```

Open http://localhost:3000

Wait for the services to become healthy, then select **Start Demo**. Keep the terminal running. This creates or resumes an unapproved sample with fictional recipients; use **Teacher dashboard** for the normal workspace. See the [three-minute demo guide](docs/DEMO_GUIDE.md) and [release validation](docs/RELEASE_NOTES.md).

The frontend listens on **0.0.0.0:3000 inside Docker**. Host port 3000 is published on **127.0.0.1** because this shared, password-free demo is intended for local judging. The application API accepts localhost/loopback Host names. Backend and database ports are not published. Do not expose this demo publicly or enter real school data.

## Deploy the frontend-only preview on Vercel

Push local `main`, import this repository into Vercel and set **Root Directory** to `frontend` with **Next.js** as the framework. The committed `frontend/vercel.json` selects **`npm run build:preview`** and `npm ci`. Leave the output directory at its framework default. No environment variables, API keys, database or tunnel are needed.

Select **Start Demo**, keep the provided sample unchanged, process its predefined hints, review English/Hindi/Kannada and bundled audio, approve, queue simulated calls and press 1 on the parent phone. Responses and dashboard counts come from this browser’s preview records. **Reset preview data** starts a fresh walkthrough. Each browser/device has a separate dataset; use fictional information only.

This is a shareable product walkthrough, not a hosted version of the persistent backend. The normal Docker build still uses FastAPI/PostgreSQL and never substitutes preview data when its backend is unavailable. Deployment steps, local production tests and limitations: [VERCEL_PREVIEW.md](docs/VERCEL_PREVIEW.md). Recording narration: [three-minute pitch](docs/DEMO_PITCH_3_MIN.md).

## The problem and the people

A school can send a message without knowing whether a parent understood it. Notices may compete with busy work schedules, unfamiliar written language and long chat histories. AUDIRE is designed for teachers managing classroom updates, school staff following up on unresolved messages, and parents who prefer listening in a familiar language.

Voice offers a practical alternative to requiring every parent to read a long notice or install another app. English, Hindi and Kannada preparation illustrates that direction for Indian schools. This is a design rationale, not a claim of measured adoption, literacy coverage or pilot improvement.

## From words to acknowledgement

1. Select classrooms and consented recipients. Type, paste or dictate into the announcement editor.
2. Save a persistent draft and process supported notice details. Review absolute dates/times in Asia/Kolkata, amounts, venue, deadlines and missing information.
3. Inspect and correct structured fields. Review one version per required language, compare critical values and listen to available audio.
4. Confirm the teacher checks and explicitly approve the current revision. Approval creates no calls by itself.
5. Queue **simulated calls**, choose a fictional parent, answer and play the stored language audio.
6. Press **1** to acknowledge, **2** to repeat or **3** to request a callback. Observe saved responses and source-separated dashboard analytics.

### Wispr Flow

Wispr Flow is an external dictation application. Click the normal text field and use the shortcut configured in your installed Wispr Flow app. AUDIRE receives the resulting text like ordinary typing; it does not record microphone audio, use a Wispr API or require Wispr to start. Typing and the exact provided sample work without that external app. Actual device-level Wispr dictation has not been independently exercised in the automated suite.

## What works in the Docker application, and what is simulated

| Capability | Docker application status |
| --- | --- |
| Classroom/parent management, enrollment, consent, search and archive | Implemented with PostgreSQL persistence |
| Drafts, history, duplication, revision checks and teacher approval | Implemented; edits invalidate prior approval |
| Extraction and date/number checks | Keyless deterministic English templates; editable, limited-format parsing |
| English/Hindi/Kannada sample translations | Explicitly predefined for exact catalogue notices; never described as dynamically generated |
| Arbitrary notice translations without keys | Manual editing/review; no fabricated translation |
| Multilingual sample audio | Twelve bundled synthetic CC0 WAVs; not live Sarvam output |
| Parent phone and keypad | Simulation using real backend jobs/events, attempts and responses persisted in PostgreSQL; no real phone call |
| Analytics, follow-ups and CSV | Derived from stored records; simulation, historical fixtures and live activity remain separate |
| Gemini, Sarvam and Twilio | Optional adapters implemented/tested with doubles; **no live integration verified** |

<details>
<summary>Actual demonstration welcome screen</summary>

![AUDIRE demonstration welcome screen](docs/screenshots/welcome-mobile.png)

</details>

[Verification screen](docs/screenshots/verification.png) · [Simulated parent phone](docs/screenshots/parent-phone.png). These are actual local demonstration screenshots, not live-provider results or pilot evidence.

## Architecture and technology

```mermaid
flowchart LR
    Teacher[Teacher browser / external dictation] --> Next[Next.js / TypeScript :3000]
    Next --> API[FastAPI / Python]
    API --> Services[Revision, verification, language and delivery services]
    Services --> DB[(PostgreSQL / SQLAlchemy)]
    Worker[Persistent job worker] --> DB
    Worker --> Simulator[Parent phone simulation events]
    Services -. optional .-> Providers[Gemini / Sarvam / Twilio]
    Alembic[Alembic startup migrations and idempotent seed] --> DB
```

Next.js App Router provides the paper-like responsive interface and same-origin server proxy. FastAPI routes delegate policy to services and queries to repositories. SQLAlchemy typed models and five reversible Alembic migrations define tenant relationships, consent, revisions, language evidence and distinct transport/response states. A PostgreSQL queue worker provides durable delivery without Redis. Docker Compose orchestrates four services, internal database networking, health/readiness dependencies and named database/audio volumes. Application containers run unprivileged; the frontend runtime contains standalone output rather than its build toolchain.

`frontend/package-lock.json` locks frontend dependencies; backend requirements files pin runtime/development versions. Container base tags remain version-family tags, not immutable digests; OS image builds are not bit-for-bit locked. Runtime does not install a speech synthesizer or browser. [Architecture](docs/ARCHITECTURE.md) · [API contract](docs/API_CONTRACT.md) · [design system](docs/DESIGN_SYSTEM.md).

## Demonstration data and persistence

A fresh database automatically migrates and seeds one fictional school/teacher, three classrooms, thirty parents, English/Hindi/Kannada preferences and labelled historical notices/deliveries. Historical answered calls and acknowledgements are deliberately different counts. Repeated startup preserves existing edits and fixture identifiers. Current consent and active membership are checked before approval, dispatch and call actions.

All demonstration phone fields are NULL; `demo:` references cannot be dialled. Your new records persist through browser refresh and container recreation. PostgreSQL and generated audio use separate named volumes. Stop with Ctrl+C or `docker compose stop`; `docker compose down` preserves named volumes. **Do not use `docker compose down -v` unless intentionally deleting all local data.**

## Four-phone live prototype (opt-in)

For the controlled real-phone trial, use the separate [live trial setup](docs/LIVE_TRIAL.md) and `/pilot` operator page. It enrolls exactly four consented/verified allowlisted phones, retains teacher review and uses real Twilio jobs/keypad callbacks. Default startup remains simulation. Live account/handset success remains unverified until the actual test; a trial key alone is insufficient.

## Optional provider configuration

Default judging needs none of these settings. [.env.example](.env.example) contains blank credential placeholders. If intentionally testing optional integrations, copy it to an ignored `.env` and supply your own server-side settings, then recreate the services. Never commit credentials. Settings displays configuration status, not successful connectivity.

| Provider | Explicit settings / boundary |
| --- | --- |
| Gemini extraction | `EXTRACTION_PROVIDER=gemini`, `GEMINI_API_KEY`, optional `GEMINI_MODEL`. Missing/failed/malformed responses fall back locally; review remains mandatory. |
| Sarvam translation/back-translation/speech | `SARVAM_API_KEY`, optional speech model/speaker. Explicit UI requests only; errors preserve saved work. Browser voices are separate previews and depend on installed language-compatible voices. |
| Twilio telephony | Adapter only; disabled default. Requires `TELEPHONY_PROVIDER=twilio`, both live activation/onboarding flags, account/token/voice number, HTTPS `PUBLIC_BASE_URL`, `LIVE_ALLOWED_NUMBERS`, non-demo tenant/contact and permitted calling hours. Demo contacts are always blocked; there is no production onboarding UI. Do not enable this for judging. |

No provider credentials reach the browser, and parent contact information is not sent to extraction/translation/speech providers. [API provider contracts](docs/API_CONTRACT.md) document request limits, signed callbacks, media and error behavior. Live connectivity, telecom onboarding and real calls remain unverified.

## Testing and troubleshooting

For a running stack:

```sh
docker compose config --quiet
docker compose ps
./scripts/smoke.sh
```

Smoke checks require host Python 3. Backend integration tests use a separate tmpfs PostgreSQL database:

```sh
./scripts/test.sh
```

Frontend development checks require Node 24/npm:

```sh
npm ci --prefix frontend
npm run test --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
```

The isolated release rehearsal requires Git, Docker, host Python 3, Node 24/npm and Playwright Chromium system libraries. It temporarily stops/restores only the original frontend to free port 3000, tests separate fresh database/audio volumes, runs the browser judge workflow, recreates containers and checks database-outage recovery. It never removes original volumes. First browser installation needs internet.

```sh
python3 scripts/audit_repository.py
AUDIRE_QA_NO_CACHE=1 ./scripts/qa_fresh.sh
```

This tests committed HEAD. During development, add `AUDIRE_QA_TREE=$(git write-tree)` to test staged source. Private logs, screenshots and session traces remain under the printed temporary evidence path; do not publish cookies/traces. `check_persistence.sh` runs inside that isolated rehearsal; running it directly creates fictional probe records and recreates the normal stack.

If port 3000 is occupied, stop the competing process and retry. Inspect `docker compose logs backend worker frontend`; readiness checks both database access and migration head. First-build registry/network failures require restoring internet access and retrying. Missing keys are expected, not a startup failure. For unavailable custom-notice audio, use the exact sample rather than presenting browser speech as stored call audio.

## Privacy, consent and limitations

The password-free teacher session is a shared fictional workspace, not production authentication. Consent source/time/revocation, active enrollment, revision approval and reviewed language/audio are enforced server-side. Revocation prevents outbound work; explicit parent responses are required for acknowledgement. Minimal audit events, private media, no default call recording and non-dialable fixtures reduce unnecessary exposure. No regulatory certification or production privacy-readiness claim is made.

The local parser has limited English coverage. Its development evaluation matched 63/66 labelled fields across 25 notices, with three retained misses; this is not unrestricted NLP accuracy. Exact sample translations and mechanical speech require human review. Arbitrary keyless notices need manual language preparation, and stored speech for simulated delivery requires bundled exact-match or configured provider audio. Browser Hindi/Kannada voices are not guaranteed. Production identity, retention, backups/restore, rate limits, monitoring, load testing and verified live onboarding remain unfinished. See [QA findings](docs/QA_REPORT.md).

The owner confirmed revocation of previously committed provider keys during Phase 8. After GitHub rejected the release push, those values were removed from all unpublished history; current tracked examples are blank. Old local reflogs/unreachable objects may retain the revoked values and must not be republished. No project-wide license has been selected; this release does not change that decision. [Third-party licensing inventory](docs/THIRD_PARTY_NOTICES.md) records dependency and bundled-asset terms.

## Future scope and submission

Next steps include authenticated school/teacher roles, real consent onboarding, richer parser/language evaluation, native-language keypad prompts, operational reconciliation, monitoring/retention/backups and controlled live-provider validation. No pilot results are claimed. A captioned browser-preview recording is now prepared locally; its YouTube upload remains an owner action.

[Demo guide and narration script](docs/DEMO_GUIDE.md) · [release notes/results](docs/RELEASE_NOTES.md) · [submission checklist](docs/SUBMISSION_CHECKLIST.md) · [phase history](docs/PROGRESS.md).
