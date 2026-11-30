## Push-protection remediation — latest addendum

## Final requirements audit and submission artefacts - 30 November 2026

Reviewed the owner's explicit prototype/GitHub/Docker/video/PDF/live-link rules. **Application/build requirements pass; the final submission is incomplete until the owner uploads a reviewed video to YouTube and supplies its real watch URL.** No portal submission or YouTube upload occurred. Current checklist: SUBMISSION_CHECKLIST.md; detailed actual-command evidence and failures: SUBMISSION_AUDIT.md; machine-readable artefact hashes/status: SUBMISSION_MANIFEST.json.

### Verified now

- GitHub metadata plus anonymous REST/clone confirm public `Shreyas-a-j/audire`, default `main`. Published functional revision `2593a15e9963f4047e75f2283a35b1d8aaaa63fb` was cloned into `/tmp/audire-submission-public-9WK3lg` with no `.env`. It has 116 production source files, **19,185 physical / 18,503 nonblank lines**, excluding dependencies/generated/lock/test/doc/asset/utility files. Optional credential examples are blank; no old credential locations were reported by the existing full-local-history guard. No history or lines were manufactured.
- `COMPOSE_PROJECT_NAME=audire_submission_tests ./scripts/test.sh`: **140 passed in 38.05s**, migration drift/round trip and Ruff passed (64 files formatted). `npm run test --prefix frontend`: **54 passed**. `npm run typecheck --prefix frontend` and `npm run build --prefix frontend`: passed. Docker Compose configuration passed in the workspace and clean public checkout.
- Public-preview browser suite at https://audire.vercel.app/: **4 passed in 24.6s**, unchanged assertions. Actual media playback, review/approval, phone responses/analytics, persistence, mobile/keyboard, error states and disabled backend/pilot paths passed. Evidence: `/tmp/audire-submission-live-tests.log`, `/tmp/audire-submission-live-results.json`.
- Fresh public-checkout Docker build/startup: four healthy services, automatic migrations/demo initialization, no `.env`/keys, internal frontend `0.0.0.0:3000` confirmed. **7 Docker browser tests passed in 25.6s**. The original occupied host port 3000 still served AUDIRE HTTP 200; the isolated check remapped its host port to 3300. Root Compose is unchanged.

### New deliverables / script change

- **Eight-page text-readable PDF:** `output/pdf/AUDIRE_Pitch_Deck.pdf`, 794 extracted words, 47,165 bytes. It covers problem/solution, users and sourced national school context, voice/AI/telephony/hosting dependencies with cost/outage fallbacks, and a proposed launch plan. All pages rendered and layouts inspected; pypdf checks confirm selectable text and required subject coverage. Source content: docs/PITCH_DECK.md; optional generator: scripts/build_pitch_deck.py. Market source: PIB Research UDISE+ 2025-26 (17 Aug 2026); targets/assumptions are explicitly not actual traction.
- **Actual local demo video:** `output/video/AUDIRE_Demo_Submission.mp4`, **120.04 seconds**, 3,563,877 bytes, H.264/AAC. Actual isolated Chromium recording of public preview actions, with captions and brief matching CC0 English/Hindi/Kannada WAV excerpts at their recorded playback cues. No presenter narration, real call, microphone capture or actual Wispr dictation is claimed. Captured one explicit acknowledgement with **zero backend API requests**. Full video decode, selected-frame review, ffprobe length/streams and nonzero audio samples for all three languages passed. Capture/timing evidence stays in ignored output/video; capture/package scripts are committed. Owner must review the full clip and upload it as Public/Unlisted to YouTube; it is not yet a YouTube deliverable.
- **Narration updated:** docs/DEMO_PITCH_3_MIN.md shortened from **359 to 289 words**, with a **2:45 target** and 15-second contest-limit buffer. The script is for an optional human-narrated recording and is not a timed voiceover for the shorter MP4. Existing links remain stable.
- Corrected stale branch/publication/video checklist statements. Added README deliverable links and Lato font licensing notice. Project license unchanged. Video/raw capture files stay out of Git; output artefacts stay out of Docker build context. Application services/models/schema/frontend behavior are unchanged.

### Unavailable verification / remaining owner steps

The unmodified Docker rehearsal could not stop the original host-3000 container (`permission denied`). A separate-port rerun passed fresh startup and seven browser tests, then the same daemon stop error blocked container recreation, database-outage testing and cleanup. Whole runner exited nonzero (143); **today's restart/outage rechecks are not claimed as passed**. Evidence: `/tmp/audire-phase8-clean-0fry4S/evidence`; initial blocked run: `/tmp/audire-phase8-clean-7en1m0/evidence`. Isolated `audire_qa_1796048233` / `audire_submission_tests` containers remain until the operator fixes Docker permissions. Original user volumes were preserved. No host privilege/security/volume changes were attempted.

A first recording attempt timed out on an unnecessary final navigation and was discarded; the successful recording uses DOM-ready navigation and holds the dashboard at closing. A first live-test invocation referenced an expired temporary config and collected no tests; recreating it produced the four passes above. These are harness/network limitations, not hidden successful test claims.

Owner actions: review the PDF and MP4, upload the chosen <=180-second video to YouTube, verify signed-out playback, push local `main`, then enter GitHub URL + actual YouTube URL + PDF (optional live URL) in the one final submission before the supplied deadline. Real provider/carrier validation, production authentication and actual school adoption remain outside this keyless prototype. The only missing mandatory external deliverable is a usable YouTube link; PDF attachment/final form submission remain owner actions.


## Public Vercel preview verified — 29 November 2026

The owner deployed **https://audire.vercel.app/**. Independent HTTP probes returned root **200** with AUDIRE and the Browser-only preview banner; `/pilot` and `/api/backend/classrooms` returned **404**. Ran the existing four preview browser tests against this public HTTPS origin, using a temporary Playwright config with that `baseURL`, no local web server, one worker, fresh isolated browser contexts and unchanged assertions:

```sh
node frontend/node_modules/@playwright/test/cli.js test --config=/tmp/audire-vercel-preview.config.mjs
```

Result: **4 passed in 25.4s, 0 failed/skipped**. Verified Start Demo, sample hints and date correction gate, native English/Hindi/Kannada audio playback, individual language reviews, explicit approval, simulated queue/answer/repeat/acknowledgement/callback/no-answer, actual browser-record analytics and reload persistence. All nine mobile workspace routes fit without horizontal overflow; keyboard reset/Escape/focus, roster/draft persistence and blocked-storage feedback passed. Direct backend reads/writes, Twilio callback proxy and private pilot returned 404. The complete workflow made **zero `/api/` requests**. Public pages were accessible without a Vercel login.

Evidence: `/tmp/audire-vercel-preview-browser.log`, `/tmp/audire-vercel-preview-results.json`, `/tmp/audire-vercel-preview-playwright` (actual deployed review/phone/dashboard screenshots), and temporary `/tmp/audire-vercel-preview.config.mjs`. Test state existed only in fresh test-browser storage; no shared server records, teacher content, Docker data or real telephone destinations were modified. The web reader could not fetch the URL, so verification used direct HTTPS probes and real Chromium instead; those checks passed.

README, deployment guide and pitch report now link the verified public preview. No application code/configuration changed during this public-URL check; prior backend/build results below were not rerun. This establishes the **frontend-only presentation** at the tested URL/time. Vercel account/project settings, live AI, real calling, production authentication/backend hosting, device-level Wispr dictation and a recorded demo video remain unverified or outside this check. The owner created the deployment; this agent verified its observable behavior. Earlier pending-deployment entries below describe their original pre-deployment state.


## Frontend-only preview addendum — 29 November 2026

**Assessment:** local production preview workflow and original Docker regression checks pass. This is a separately labelled browser presentation, not deployment of the persistent backend. An actual Vercel deployment/public-URL smoke check remains outstanding; do not infer cloud readiness from a build alone.

| Command actually executed | Actual result |
| --- | --- |
| `npm ci --prefix frontend` | Passed; npm reported 0 vulnerabilities |
| `npm run test --prefix frontend` | 54 passed, 0 failed/skipped |
| `npm run typecheck --prefix frontend` | Passed |
| `npm run build --prefix frontend` | Passed, normal backend mode |
| `npm run build:preview --prefix frontend` | Passed, explicit frontend-only mode |
| `npm run test:preview:e2e --prefix frontend` | 4 passed in 11.1s; no API requests during complete workflow |
| `./scripts/test.sh` | 140 passed in 68.10s; migrations and Ruff passed |
| `docker compose config --quiet`, `docker compose up --build -d --wait`, `./scripts/smoke.sh` | Passed in original workspace; all required services healthy, user volumes retained |
| `AUDIRE_QA_TREE=$(git write-tree) AUDIRE_QA_PILOT=1 ./scripts/qa_fresh.sh` | Fresh keyless Docker build/startup, 7 browser tests (33.3s), 1 post-recreation test (1.4s), persistence and DB-outage recovery passed |

New browser coverage plays all three native sample WAVs, reviews languages, blocks wrong sample times, approves, queues local simulated calls, repeats/acknowledges/requests callback/simulates no answer, verifies actual local metrics and refresh persistence, creates a classroom/draft, checks nine mobile routes for overflow and keyboard reset focus, and confirms backend/Twilio/pilot routes return 404. Standalone production startup does not receive backend/provider settings or a runtime preview flag. Normal Docker tests prove its real API/session/worker/audio/persistence workflows remain operational; no live carrier call occurred.

Initial preview test failures were test-fixture/selector mistakes (required-label star and missing notice text), corrected without weakening assertions. A blocked localStorage getter is guarded both during command access and summary rendering so a privacy policy produces an actionable error instead of an error boundary. During implementation, preview metrics were aligned to documented delivery/attempt denominators, unresolved-person overlap and first-attempt timing; translation edits clear derived audio/review and storage failures cannot return successful saves. Final tests pass.

**Security boundary:** preview identity/approvals/consent are editable local presentation records. They cannot authenticate a user or authorize backend calls. The opt-in build cannot access the backend, pilot or Twilio proxies and ignores provider credentials; normal builds retain localhost Host/same-origin/session protections. No existing public backend restriction was relaxed. Only fictional CC0 sample audio is public; no parent phones/private generated audio/keys are copied. Browser speech remains separately labelled and may use a browser/OS voice service. This is not a renewed claim of production security.

Remaining findings for this mode:

- **Medium / intended limitation:** browser-local data/approvals are neither secure nor shared/durable across devices. Use fictional information, never real school contacts; this mode is unsuitable for production.
- **Medium / integration unavailable:** arbitrary notices need manual details/translations and have no bundled call audio. No live AI, Sarvam or telephony is connected in the preview.
- **Low / validation outstanding:** actual Vercel project, deployment URL, judge access settings and HTTPS workflow have not been verified; follow VERCEL_PREVIEW.md after importing.
- **Low / operational limit:** use one browser tab for recording; blocked/full/corrupt browser storage requires enabling storage, freeing space or explicit reset. Limits are documented and errors are visible.

Evidence: `/tmp/audire-preview-{unit-tests,typecheck,build,browser,backend-tests}.log`, `/tmp/audire-preview-results.json`, `/tmp/audire-preview-playwright`, and `/tmp/audire-phase8-clean-HrHCzp/evidence`. The Docker regression snapshot is `189a1747623e73099c335041d6a981d4b5802434`; later preview-only metric/doc edits are covered by final preview checks. User data volumes were preserved. Earlier phase evidence below remains historical, not a new live-provider verification.


After the Phase 9 merge, GitHub rejected the owner's push because a revoked credential remained in unpublished commit history. Both Gemini and Sarvam values were removed from credential-bearing unpublished commits and all descendants/local phase branches were updated, preserving original authors, timestamps, messages, merge topology and all published commits. No GitHub bypass, force push, remote mutation or history fabrication was performed.

Verification before moving refs: both exact former values were absent from **every outgoing blob**, the final release tree was byte-for-byte identical to the tested tree, and origin/main was unchanged and remains an ancestor of local main. The repository credential guard now reports no historical credential-bearing example in reachable main history. Documentation was then updated to record remediation. Runtime source was unchanged, so prior build/browser evidence still applies. Old SHA references in the dated audit ledger below describe the pre-remediation history; local reflogs/unreachable objects can retain the old objects but are not part of a normal branch push. Do not push old SHAs or restore those values.

# Phase 8 — independent QA and security review

Audit date: **28 November 2026**. Baseline: `9fcf051`. Scope: local fictional demonstration, feature frozen. Results below come from commands executed during this audit, rather than inherited progress claims. No live provider or real telephone destination was used.

## Release assessment

**Ready for a local, keyless judge demonstration after the fixes in this phase. Not ready for production school data or public deployment.** No known unresolved critical/high defect remains within the localhost fictional-demo boundary. Production identity, provider onboarding and operational hardening remain release gates for any wider deployment.

The complete tested path is welcome → demonstration teacher → saved sample/draft → local extraction → deterministic correction/recheck → three language/audio reviews → explicit teacher approval → persistent queue → parent phone simulation → repeat/acknowledgement/callback/no-answer → stored analytics. An answered call remained unacknowledged until an explicit parent response. Refresh and full container recreation retained the records.

## Submission requirements checked directly

| Requirement | Evidence |
| --- | --- |
| Root Compose file | Tracked `docker-compose.yml`; `docker compose config --quiet` passed. Four default services: database, backend, worker and frontend. |
| Port 3000 and root AUDIRE page | Fresh Compose published `127.0.0.1:3000->3000`; root HTTP 200 contained AUDIRE. Localhost binding is an intentional security correction for shared password-free access. |
| No external keys or `.env` | No root `.env`; fresh rehearsal explicitly emptied optional credentials, disabled live calling and used local/simulation providers. Database initialization, browser workflow and restart checks succeeded. |
| `.env.example` | Exists; every API-key/auth-token example is now empty. See the credential incident below. |
| Original implementation exceeds ~300 lines | Baseline `9fcf051`: **105 production source files, 16,596 physical lines / 15,975 nonblank lines**, before Phase 8 additions. Count includes only `backend/app/**/*.py` and `frontend/{app,components,lib}/**/*.{ts,tsx,css}`. Excludes dependencies, generated files, lockfiles, tests, migrations, assets, documentation and scripts. This is a physical/nonblank count, not a logical-statement count or authorship attestation. |
| Meaningful history | Inspected eight pre-audit commits: Phase 1 `bf79c60`, Phase 2 `d2a6cb5`, Phase 3 `ad6c61d`, consent/persistence correction `bd131a1`, Phase 4 `90a3727`, Phase 5 `7a75dd8`, Phase 6 `8c03a0d`, Phase 7 `9fcf051`. No historical commits were fabricated or rewritten. |

`python3 scripts/audit_repository.py` reproduces the current source count and reports credential field names/commit locations without printing credential values. Its commit count is mechanical; the history assessment above also inspected subjects and changes.

## Defects discovered and corrected

| Finding | Severity at discovery | Correction and proof |
| --- | --- | --- |
| Nonempty Gemini and Sarvam keys were committed in `.env.example` at `8c03a0d` and remained in the audited HEAD | **High** | Removed both current values, added a blank-example regression test and location-only audit guard. The project owner confirmed **both old keys were revoked** during this audit. Revocation is owner-attested, not independently checked with provider credentials. Historical Git objects remain recoverable; never reuse those values. No history rewrite was attempted. |
| Shared demo published on every host interface, with no real user authentication; application proxy lacked a local Host restriction | **High if reachable with sensitive data** | Bind Compose to 127.0.0.1 and require localhost/loopback Host names on the application proxy. Browser tests reject remote/rebinding Host and cross-origin writes with 403. This reduces local-demo exposure; it does not implement production identity. |
| Backend could not initialize from a restrictive-permission source archive | **High demo blocker** | A clean archive under umask 077 produced root-owned 600 Python files; runtime UID 10001 failed with `ModuleNotFoundError: app.db`. Docker now grants source read/traverse permissions while retaining root ownership and no application-user write access. The restrictive archive startup then passed. |
| Refreshing a saved classroom-linked draft could rerun new-draft initialization and clear the editor | **Medium** | A repeated browser run exposed the defect at `/studio?classroom=...`; the saved database row still existed. A successful save now replaces that initializer URL with `/studio?id=<saved-id>` using the authoritative API record. Regression requires the canonical URL before refresh and the persisted title after refresh. Earlier passing runs alone did not prove this timing-sensitive case. |
| Proxy size limits were checked after buffering the full request body | **Medium** | Shared bounded stream reader cancels input at the byte limit (1 MB application JSON; 64 KB callback forms), rejects invalid UTF-8 and avoids reading the rest. Unit tests exercise chunked cancellation/Unicode; browser/API tests reject oversized requests. |
| Missing basic browser framing/content/permission restrictions | **Low** | Added frame denial, nosniff, same-origin referrer policy and camera/microphone/geolocation restrictions. CSP covers frame ancestors, objects and base URLs; it is not a strict script CSP. Real rendered responses asserted in browser tests. OS-level Wispr dictation still uses ordinary fields. |
| No reproducible isolated browser release rehearsal | **Medium verification gap** | Added Playwright tests, guarded write-test configuration, a private clean-archive/fresh-volume wrapper, post-recreation checks and database-outage recovery. User data is preserved. |

Additional build hygiene excludes nested dotenv files and private QA evidence from Docker contexts; evidence/session artifacts and generated browser reports are ignored by Git. No schema, announcement state machine, provider activation or product redesign was introduced.

## Commands and final results

Host: Linux, Node **24.21.0**, Python **3.14.4**, Docker Compose **5.8.1**. Backend tests run inside Python 3.13 containers against PostgreSQL 17.9, not host Python/SQLite. Browser: Playwright **1.65.1**, bundled Chromium build **1255**. Counts below are test cases, not individual assertions.

| Command actually executed | Actual result |
| --- | --- |
| `./scripts/test.sh` — initial independent baseline | **127 passed in 29.00s**; migration drift, downgrade/upgrade and Ruff passed. |
| `./scripts/test.sh` — expanded final backend suite | **135 passed in 38.68s**, 0 failed. No migration drift; full downgrade/base/upgrade and Ruff passed; 59 files already formatted. |
| `npm ci --prefix frontend` | Passed; lockfile install. Also executed in the clean archive. |
| `npm run test --prefix frontend` | **35 passed**, 0 failed, 0 skipped. Includes four new security tests. Some legacy tests inspect helpers/source; real browser behavior is covered separately below. |
| `npm run typecheck --prefix frontend` | Passed (`next typegen` and strict `tsc --noEmit`). |
| `npm run build --prefix frontend` | Passed; all application/proxy routes compiled. Also built in the fresh Docker rehearsal. |
| `docker compose config --quiet` | Passed without `.env`. |
| `docker compose up --build -d --wait --wait-timeout 180` | Passed on the existing stack after fixes; all four services healthy. Existing database/audio volumes retained. |
| `./scripts/smoke.sh` | Passed after final default-stack startup and on the isolated stack; root/workspace routes, sessions, analytics/no-data separation, ranged WAVs, health/readiness and NULL demo phone checks passed. |
| `AUDIRE_QA_TREE=$(git write-tree) ./scripts/qa_fresh.sh` | Passed with an isolated staged-tree archive, independent fresh database/audio volumes, no `.env`, blank credentials and port 3000. Detail below. After committing, `./scripts/qa_fresh.sh` uses committed HEAD by default. |
| `npm run test:e2e --prefix <clean>/frontend` inside the wrapper | Final repeated run: **6 passed in 20.8s**, 0 failed, 0 skipped, retries disabled; includes saved-draft URL, screenshots and mobile menu keyboard regression. |
| `./scripts/check_persistence.sh` inside the isolated project | Passed full workflow, independent committed database/WAV markers, container removal/recreation, saved session/roster/draft/review/approval/language/audio/call evidence and smoke checks. No volume deletion. |
| `AUDIRE_QA_RESTART=1 npm run test:e2e --prefix <clean>/frontend -- tests/e2e/restart.spec.ts` | Final repeated run: **1 passed in 1.4s** after recreation, using saved cookie/record IDs rather than a newly seeded substitute. |
| Stop QA database → HTTP/readiness probes → `docker compose up -d --wait --wait-timeout 120` | Root remained HTTP **200**; backend readiness returned **503** during outage; all four services became healthy after database recovery and smoke passed. |
| `.venv/bin/python scripts/evaluate_extraction.py /tmp/audire-phase8-extraction.json` | **25 notices**, **63/66 exact labeled-field matches (95.45%)**, **25/25 warning-detection matches**. Three real extraction misses, documented below. |
| `npm audit --prefix frontend --json` | **0 known advisories**, including test/dev dependencies at audit time. |
| `.venv/bin/pip-audit -r backend/requirements.txt --no-deps --disable-pip --format json` | **0 known advisories across 22 locked runtime dependencies** at audit time. Scanner warned that the requirements are not hash-locked. No OS-image scan was performed. |
| `python3 scripts/audit_repository.py`; `git diff --cached --check`; `sh -n scripts/qa_fresh.sh`; `python3 -m py_compile scripts/audit_repository.py` | Passed. Guard still reports the historical credential locations, as intended. A location-only scan of tracked text for provider-key/private-key patterns found no current matches. This is not an exhaustive secret-detection guarantee. |

### Functional/failure coverage

| Area | Directly executed evidence |
| --- | --- |
| Entry/navigation | Real Start Demo and Teacher dashboard entry, saved sample resume; all eleven screens reached at 360 and 1280px, route assertions and no document horizontal overflow. Mobile menu Enter, Shift+Tab/Tab wrapping, Escape and trigger focus restoration passed. Saved welcome/dashboard/parent/settings, populated verification and phone screenshots inspected; no obstructing layout overlap observed. |
| Classroom/parent operations | Browser create/edit classroom, add/edit fictional parents, enroll, search, persist/reopen; backend archive, validation, duplicate/tenant constraints and filters. |
| Consent | Granted/unknown/revoked eligibility, approval and dispatch rechecks, active-call revocation, enrollment/classroom membership. Browser audience excluded revoked profile. |
| Drafts/lifecycle | Browser save/reload draft; backend required fields, expected revisions, duplicate/archive/cancel, invalid transitions and approved-edit invalidation. |
| Extraction/source checks | Local processing and exact date/time assertions; browser deliberately changed 10:00 to 11:00, saved failed evidence and saw approval disabled, then corrected it. Backend relative IST dates, ambiguous/conflicting/invalid calendar dates, amounts, venue and source evidence. |
| AI trust/failures | Mock HTTP 401, unavailable URL, malformed response and timeout all fell back locally without approval/jobs. Strict schema rejected injected `approvedAt`/`dispatch` fields; forged review timestamp could not approve or dispatch. No real invalid key was sent to a provider. |
| Translation/audio | Three language reviews, actual WAV playback (`play()`, positive playback time and measured duration), ranged binary proxy/media; manual mismatch, stale version, cache invalidation, missing audio, unsupported language, traversal rejection and bounded retries. Forward/back-translation failures and malformed audio/payloads exercised with test doubles. |
| Delivery/response separation | Real PostgreSQL worker ringing, answer still awaiting acknowledgement, key 2 repeat, key 1 explicit acknowledgement, key 3 callback, no answer. Backend additionally decline/end/fail/cancel, opted-out recipients and max-attempt limits. |
| Callback/idempotency | Browser reused event UUID, then submitted a new UUID with stale sequence; persisted deduplication/stale rejection. Backend signed/unsigned callbacks, wrong account/CallSid, delayed status, stale attempt and acknowledgement monotonicity. Actual provider-originated callbacks not tested. |
| Analytics/tracker | Browser observed 1 acknowledged of 3 stored deliveries, 1 unique acknowledged, 2 unresolved; live source had no activity/eligible demo recipients. Actual CSV download filename and four CRLF rows verified. Unit CSV formula-neutralization tests passed. Backend validates people/delivery/attempt denominators and measured acknowledgement time. |
| Security/UI failures | Browser stored markup remained literal text, no image/script execution; SQL-like search did not broaden results; cross-origin/Host/unsigned/oversized requests rejected; unavailable session API displayed error/retry feedback while welcome loaded. Backend sanitized validation/database/unexpected errors. |
| Initialization/persistence | Real fresh migrations/seed and later full recreation; idempotent seeds tested against PostgreSQL. Delayed-connect initialization and bounded timeout additionally exercised by unit doubles. Root remained usable during real QA-database outage. |

Screenshots, traces and cookies are local evidence, not committed test fixtures. Chromium DOM/keyboard/audio checks do not certify every browser, assistive technology or the actual installed Wispr Flow application. No unrestricted-NLP, human translation-quality or real-world pilot improvement claim is made.

### Failed attempts retained honestly

These failures preceded the passing rehearsal; no test was skipped or assertion removed to obtain a pass.

| Attempt | Actual outcome and resolution |
| --- | --- |
| Fresh run 1 | Docker frontend `npm ci` timed out reaching the registry. No successful startup claimed. Registry reachability was checked; retry succeeded without dependency/assertion changes. |
| Fresh run 2 | Startup/seed passed; browser **2 passed / 4 failed**. Harness issues: required-label asterisk/accessibility-name mismatch, parent API fixture before asynchronous session creation, and ambiguous alert locator including the route announcer. Corrected selectors and awaited session/navigation. |
| Fresh run 3 | Genuine backend startup failure under restrictive source permissions. Fixed Dockerfile source readability; kept restrictive umask. Browser suite did not run. |
| Fresh run 4 | Startup passed; browser **3 passed / 3 failed**. Remaining exact-label/Edit-name selectors and a fixture inserted after client cache initialization required correct selectors and a fresh workspace load. |
| Fresh run 5 | Startup passed; browser **5 passed / 1 failed**. Security fixture reloaded before client navigation committed, leaving the test on dashboard. Replaced this setup race with full navigation to Parents after the API insert. Literal markup/no-script/SQL assertions retained. |
| Fresh run 6 | Startup, **6/6 browser tests**, persistence, **1/1 restart test**, outage and recovery passed. |
| Fresh run 7, expanded keyboard/screenshot coverage | Startup passed; browser **4 passed / 2 failed**. Repetition exposed the saved classroom-linked draft refresh defect, fixed with a saved-record URL. The new keyboard check pressed a server-rendered button before hydration; it now waits for the workspace API response before testing Enter/Tab/Escape and focus restoration. Assertions remain in place. |
| Fresh run 8, final functional tree | **6/6 browser tests** and **1/1 post-recreation test** passed with the draft fix and keyboard assertions. Fresh seed, persistence and real database-outage probes passed. |

The extraction evaluation also contains **three failures**: picnic event type not recognized, month-first `December 3, 2026` date not extracted (both case 23), and spelled-out five hundred rupees not converted to `INR 500` (case 24). They remain known local-parser limitations. The 95.45% result includes explicit null labels on a small English development corpus; it is not Gemini accuracy or unrestricted-language accuracy.

## Security review of existing boundaries

Inspected routes, services/repositories, models and all five migrations, Next.js proxies/rendering, configuration/Dockerfiles, initialization/seeding, provider adapters, private audio and delivery worker/state handling. Existing critical safeguards were exercised rather than replaced:

- SQLAlchemy bound expressions and foreign-key/tenant constraints; no caller-supplied SQL. React text rendering without an untrusted HTML sink. Sensitive error input is sanitized.
- Opaque hashed demo tokens with expiry and school-scoped queries. Missing/expired/inactive access rejected; no registration/password production identity exists.
- Untrusted announcement text stays data in a constrained extraction request. Pydantic rejects extra/malformed AI fields. Deterministic checks and explicit service-level teacher approval remain authoritative. Provider responses have no call/approval tool access.
- Current revision, language review/audio and consent are rechecked at approval, dispatch and call events. Row locks, attempt/sequence binding, unique keys and durable accepted/ignored events prevent stale regression. An acknowledgement cannot be downgraded by transport events.
- External requests have input/response bounds and timeouts. Sarvam auth failures are not retried; limited transient rejection retry does not become an unbounded loop. Uncertain live outbound submissions enter reconciliation rather than being replayed.
- Real calls require explicit activation, onboarding flag, HTTPS callback origin, allowed destination, non-demo tenant/contact and 09:00–18:00 Asia/Kolkata policy. Seeded phones remain NULL and `demo:` references non-dialable even with configured credentials. No recording by default (`Record=false`).
- Twilio signatures bind configured URL/all form parameters and account/CallSid; private live media uses expiring signed tokens. Teacher media requires session/revision checks and validated private file paths. Parent contact information is not sent to extraction/translation/speech providers.

This was a source review and focused regression/security exercise, not an exhaustive penetration test, static-analysis certification or regulatory compliance audit.

## Remaining findings and provider limitations

| ID / severity | Remaining issue / Phase 9 or production gate |
| --- | --- |
| R1 — **Medium, local demo** | Anyone with local browser/host access can enter the same fictional teacher workspace and edit its records. HttpOnly demo cookie is not identity, roles, per-person isolation or production authorization. Loopback/Host checks reduce exposure. **Public deployment/real school data is blocked** until real authentication, tenant authorization, TLS/cookie policy and abuse controls are implemented. |
| R2 — **Medium, optional live mode** | Gemini, Sarvam and Twilio credentials/connectivity were not exercised; invalid-key/failure behavior used doubles. Carrier delivery, keypad callbacks, public HTTPS/media access, Indian telecom onboarding and provider account restrictions remain unverified. Configuration labels mean configured, not verified. Real calling stays disabled. |
| R3 — **Medium, optional live mode** | Live cancellation is best effort; ringing/queued cancellation races and uncertain-submission reconciliation need real-account testing/operator tooling. Keypad instructions are English. Signed media URLs contain short-lived bearer tokens; default access logging may retain query strings if live media is enabled. Redact those before enabling live traffic. |
| R4 — **Medium, production operations** | No production rate limiting, retention/erasure policy, backup/restore drill, append-only audit permissions or production monitoring/alerting. Current analytics/serialization is appropriate to demo scale and not load tested. Default local database password is a public development credential on an unexposed internal network, not a production secret. |
| R5 — **Low** | Deterministic parser has the three measured misses above and limited English/template coverage. Language checks normalize supported numbers/dates but cannot certify semantics or arbitrary translations. Missing/ambiguous data still needs teacher review. Bundled synthetic samples are explicitly authored/mechanical; arbitrary keyless notices require manual translations and a compatible browser voice preview or configured stored speech for calls. |
| R6 — **Low** | Full cross-browser/screen-reader/actual Wispr device checks and OS-container vulnerability scanning were not performed. Base image tags are not digest locked. The CSP is partial. Advisory scans describe only known package advisories at audit time. |
| R7 — **Low** | Legacy `providers/demo.py` placeholders and old frontend local-preview helpers remain isolated from active persistent workflows; their placeholder receipt/audio URI must never be mistaken for real delivery/audio. `get_providers` has no active application caller. Bare `/demo` without an ID displays an instruction notice rather than an h1; the normal Start Demo route supplies an ID. |

Historical credential strings are a retained exposure record, not a still-valid credential claim: owner-confirmed revocation is documented above. No remaining issue is hidden behind a fabricated success state. Phase 9 should prioritize submission packaging/reproducible CI and explicit demonstration limitations; production/live enablement requires a separate security and operational readiness effort.

### Provider documentation checked

Adapter request/signature shapes were compared with current primary documentation; this is not an account connectivity test: [Twilio Calls API](https://www.twilio.com/docs/voice/api/call-resource), [Twilio request security](https://www.twilio.com/docs/usage/security), [Sarvam translate text](https://docs.sarvam.ai/api-reference/text/translate-text), [Sarvam speech conversion](https://docs.sarvam.ai/api-reference/text-to-speech/convert). Current implementation uses Calls REST/Gather/Play with signed callbacks and Sarvam REST translation/base64 WAV speech. No undocumented provider endpoint was added during this audit.

## Evidence locations and reproduction safety

Final functional-tree rehearsal evidence: `/tmp/audire-phase8-clean-8UtGSw/evidence/` (source tree `f8c39c13953abbbc67ec80d36376b5e90705f7da`). Earlier passing run 6 is retained at `/tmp/audire-phase8-clean-TmfZsQ/evidence/` (tree `74778050e292d219b4ba31300fa86141e9a0e8f1`, project `audire_qa_1795867356`). Evidence includes startup/health/service snapshot, fresh counts, screenshots, browser JSON/logs, restart results, persistence/outage/recovery logs and private saved session/IDs. Other attempts remain in separate `/tmp/audire-phase8-clean-*` directories. Host logs use `/tmp/audire-phase8-*.log` and dependency audit JSON. Temporary artifacts are machine-local and may be removed by the OS; reproduce with the committed wrapper rather than relying on these paths. Subsequent documentation changes do not alter the tested functional tree.

The wrapper archives source without `.env`, uses independent named database/audio volumes and dedicated QA image tags, temporarily frees port 3000 by stopping only the original frontend, then restores it on exit. It preserves the original database/audio volumes and never executes `down -v`. QA evidence directories use umask 077 because browser state/traces may contain session tokens. Failed/successful QA volumes are retained for deliberate inspection, not silently pruned. The default application stack was rebuilt, smoke checked and left healthy after the audit.


---

# Phase 9 — final release validation addendum

**28 November 2026. Local keyless release candidate passed mandatory startup and core demonstration checks. Publication to GitHub main remains outstanding.** No production/live readiness is claimed. Phase 8 findings and failed-attempt ledger above are preserved; this addendum records the new release run rather than inheriting its results.

## Actual release commands/results

| Executed command/check | Result |
| --- | --- |
| `./scripts/test.sh` | **135 passed in 32.38s**, zero failed; PostgreSQL tmpfs tests, migration drift, full downgrade/base/upgrade, Ruff lint and formatting passed (59 files). |
| `npm ci --prefix frontend` | Passed using committed lockfile. |
| `npm run test --prefix frontend` | **35 passed**, zero failed/skipped. |
| `npm run typecheck --prefix frontend`; `npm run build --prefix frontend` | Both passed. |
| `AUDIRE_QA_NO_CACHE=1 AUDIRE_QA_TREE=$(git write-tree) ./scripts/qa_fresh.sh` | Passed: explicit `docker compose build --no-cache`, then `docker compose up --build -d --wait --wait-timeout 240`, independent fresh volumes, no .env, all provider keys empty, local/simulation modes, four healthy services. |
| Frontend binding probe in clean stack | `HOSTNAME=0.0.0.0`; HTTP 200/AUDIRE via the container's non-loopback IPv4 address on port 3000. Host mapping remains 127.0.0.1:3000 for shared-demo safety. |
| Playwright judge/roster/security/responsive/keyboard suite | **6 passed in 24.6s**, zero failed/skipped, retries disabled. Includes three-language real WAV playback, wrong-time approval blocking, explicit approval/dispatch, repeat, acknowledgement, callback, no-answer, duplicate/stale events, dashboard/source isolation, CSV and draft refresh. |
| Isolated `./scripts/check_persistence.sh` | Passed full workflow and independently committed database/audio markers surviving container removal/recreation; saved session, roster/draft/review/approval/language/audio/call records verified. No user volumes deleted. |
| Post-recreation Playwright saved-state check | **1 passed in 1.5s**, using saved cookie/record IDs. |
| Real isolated database outage | Root HTTP 200, readiness 503 while database stopped; all services recovered healthy and smoke passed after restart. |
| Default `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 180`; `./scripts/smoke.sh` | Passed at handoff: four default services healthy, root HTTP 200/AUDIRE, health/readiness and scoped API/audio smoke passed; no .env/keys required. |
| `.venv/bin/python scripts/evaluate_extraction.py /tmp/audire-phase9-evaluation.json` | Repeated actual result: **63/66 labeled fields (95.45%) over 25 notices**, warning-presence 25/25. **Three retained extraction misses** (picnic, month-first date, spelled-out INR amount), not hidden or described as unrestricted accuracy. |
| Runtime dependency inspection | Isolated `docker run --rm --network none --entrypoint node ...` confirmed frontend runtime excludes Playwright, TypeScript and build cache. Docker reported image sizes 300,027,208 frontend / 278,100,473 backend bytes (local uncompressed size, not download size). |
| Asset/license/hygiene checks | Twelve WAVs decoded with positive duration. Asset CC0 notice retained, installed dependency metadata inventoried (33 frontend / 22 runtime Python). No project license changed. No forbidden tracked credentials/database/build/cache artifacts found. Markdown local links, shell syntax, source guard and diff whitespace checks passed at final staging. |
| GitHub inspection | Connector GET repository metadata: public, default main. GET main commit/tree: f530b30028a764985542724ea8b6c3a1ebc9eee9; missing .env.example and QA/demo/release/checklist deliverables. No push/merge/visibility change performed. Owner must publish the tested branch and verify the final SHA/default-branch clone. |

No required automated release test failed. The parser evaluation misses and Phase 8 known limitations remain. No live API keys were supplied; provider failures continue to be tested with doubles, not actual accounts. No recorded video exists. Real Wispr device input, production authentication, provider onboarding/live calls, OS-image scanning and exhaustive license/legal review remain unverified.

## Evidence and final boundary

Release functional snapshot tree: `b66c1a4c862187767a8635bb7de5de0a6fa637ef` (staged archive before result-documentation/screenshots were added). Application source, Dockerfiles, Compose and lockfiles match the final candidate; later changes are documentation/screenshots only. Evidence: `/tmp/audire-phase8-clean-xQtKN4/evidence/`, project `audire_qa_1795868908`; the wrapper retains its historical Phase 8 directory naming. Includes clean-build/startup/binding/seed/services logs, 6-test JSON/logs/screenshots, persistence, 1-test restart and database-outage recovery. Host rerun logs: `/tmp/audire-phase9-{backend,ci,unit,types,build,fresh,startup,smoke}.log`. Private cookies/traces remain outside Git. Only selected fictional UI screenshots were copied into docs/screenshots. Existing default database/audio volumes were preserved and original frontend restored.

Current original source guard: **106 production files; 16,686 physical / 16,064 nonblank lines**. Dependency/generated/lock/test/migration/asset/docs/script files are excluded. Original code was not inflated and history was not fabricated. Current example credentials are blank; historical owner-confirmed revoked keys remain in Git objects as documented above.

The local release is validated for the fictional hackathon demonstration. The public repository's default branch does not yet contain it, so the submission itself remains pending publication and a published-revision recheck. See SUBMISSION_CHECKLIST.md for exact owner steps and licensing/video checks.


## Controlled real-phone prototype verification — 29 November 2026

New scope explicitly authorized after release: private `/pilot`, four consented allowlisted non-demo contacts, operator-token access, explicit source/language/teacher approval and live dispatch through the existing worker/Twilio callbacks. Actual carrier operation is **not verified**. The owner reports a Twilio trial with preset scenarios; account support for the custom Voice API path must be established. No keys or real contacts were used by the tests.

Actual new checks: backend **140 passed in 34.12s**, migration reversal/drift and Ruff/64-file format pass; frontend **35 passed**, npm install/typecheck/build pass. Final isolated browser run **7 passed in 23.1s** plus **1 post-recreation test in 1.4s**, including pilot approval/cookie/contact persistence with real calling disabled, full original demo, database/audio markers and outage recovery. Base/optional Compose startup and smoke passed. Nginx callback-only gateway probes: teacher/root paths 404, unsigned callback 403, private local page 200. Backend protocol tests create four real-mode jobs and persist an authenticated keypad acknowledgement using local fixtures, not a live provider.

Evidence: `/tmp/audire-phase8-clean-8ZiMBj/evidence/`, functional tree `6d6b9a148c9c767814ed893ae9308099e3bf6089`; host logs `/tmp/audire-pilot-*`. Failure/correction ledger is in the latest PROGRESS.md section: missing approval payload, obsolete global NULL-phone smoke assumption, and Docker address-pool exhaustion. Final required checks passed; no assertion was loosened to permit demo phones or unapproved calls. Unused QA-only networks were removed, original user volumes preserved, and future QA cleanup retains evidence/volumes while removing its own containers/networks.

`PILOT_ENABLED` defaults false; optional credentials remain optional. New teacher access is a strong local operator token, not production identity. Exactly four phones and one attempt are enforced; no blind replay of uncertain live submissions. Access/error logging for callback ingress and backend access logging are disabled to avoid retaining signed query tokens. Only the callback gateway should be tunneled; never the teacher UI. Follow LIVE_TRIAL.md. Actual four-handset success, trial-specific caller/custom-TwiML acceptance, public HTTPS reachability and provider credentials remain external prerequisites, not reported test successes.
