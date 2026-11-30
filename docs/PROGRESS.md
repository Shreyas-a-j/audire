# AUDIRE implementation progress

## Voiceover aligned to the actual two-minute MP4 - 30 November 2026

The owner requested narration specifically for the existing 120.04-second video. Added docs/VIDEO_VOICEOVER_2_MIN.md with **188 narration words**, 18 spoken cues from 0:00 to 2:00 and pauses matching the recorded English/Hindi/Kannada samples around 0:40, 0:47, 0:54 and 1:22. Timings come from output/video/capture-evidence.json. Updated README, the longer script's header and submission manifest so the correct script is easy to find. The older 289-word script remains an explicitly separate 2:45 alternative.

Checked cue ordering, total word count and per-cue target speech rates (all below 151 words/minute), original MP4/PDF hashes, local links and whitespace. No presenter voiceover has been recorded or measured; rehearsal against the clip is required. No application/audio/video asset changed, so runtime/build tests were not rerun for this documentation-only update.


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


## Frontend-only Vercel preview — 29 November 2026

### Completed and architectural decision

The owner chose a **frontend-only preview**, superseding the earlier hosted-backend/tunnel proposal. Added `frontend/vercel.json` and an explicit `build:preview` script; Vercel Root Directory is `frontend`, Node 24.x and the committed lockfile are used, and no environment variables/provider keys/backend are required. Normal `npm run build` and Docker retain their API-backed behavior; failed API requests never silently turn into preview records.

The isolated `frontend/lib/preview` model/storage adapter powers the existing screens with 3 fictional classrooms, 30 non-dialable fictional parents and **zero invented initial outcomes**. Roster management, consent filtering, draft/history/revision operations, sample/manual verification, language confirmation, approval, bounded simulated queue/attempts/events/retries and analytics operate on versioned browser storage. Source edits invalidate review/derived language evidence; language edits clear audio/review. Answer is not acknowledgement; explicit key 1, repeat, callback, declined/no-answer/end and duplicate/stale events remain distinct. Analytics preserve delivery/attempt denominators, overlapping unique-person counts and null no-data rates.

Only the exact meeting notice receives labelled predefined hints, authored English/Hindi/Kannada translations/references and three byte-identical CC0 bundled WAVs with measured durations. Arbitrary notices require manual details/translations; no fake translation, extraction, back-translation or audio is generated. Live operations, `/pilot`, backend proxy and Twilio proxy are disabled in this build. Preview identity and approval are presentation state, not production authentication or server authority. The banner, reset dialog, status/provider messages and separate storage keys identify the mode throughout the existing responsive interface.

Added `docs/VERCEL_PREVIEW.md`, updated README/architecture/API/design/asset notices and the pitch/report. The revised three-minute narration has **359 words** and explicitly describes browser-local events/predefined hints rather than PostgreSQL or live AI. Timing requires rehearsal; no video or cloud deployment is claimed. `.vercel/` metadata is ignored. Backend code, schema/migrations and Compose topology are unchanged.

### Actual verification

- `npm ci --prefix frontend`: passed; 0 reported npm vulnerabilities. `npm run typecheck --prefix frontend`: passed.
- `npm run test --prefix frontend`: **54 passed, 0 failed** (35 existing + 19 preview tests); includes consent, revision/approval/translation/audio guards, separate call/response events, numeric/date checks, analytics denominators, corrupt/full storage failures and exact audio/metadata parity.
- `npm run build --prefix frontend` and `npm run build:preview --prefix frontend`: both passed. The standalone preview starts without a runtime preview flag or backend/provider settings; `NEXT_PUBLIC_PREVIEW_MODE` is embedded by the build script.
- `npm run test:preview:e2e --prefix frontend`: final run **4 passed in 11.1s**, 0 failed/skipped. Complete exact-sample flow with actual native English/Hindi/Kannada WAV playback → review/approval → local simulated queue → answer/repeat/acknowledge/callback/no-answer → local analytics → refresh persistence; no `/api/` requests occurred. Nine mobile routes had no horizontal overflow, reset/Escape/focus worked, and backend/Twilio/pilot routes returned 404. Classroom creation, custom draft persistence and a deliberately blocked localStorage getter also passed without crashing or claiming a successful save. Evidence: `/tmp/audire-preview-playwright`, `/tmp/audire-preview-results.json`, `/tmp/audire-preview-browser.log`.
- `./scripts/test.sh`: **140 passed in 68.10s**, migration drift/round trip and Ruff checks passed; 64 Python files formatted. Dedicated test database only. Evidence: `/tmp/audire-preview-backend-tests.log`.
- `AUDIRE_QA_TREE=$(git write-tree) AUDIRE_QA_PILOT=1 ./scripts/qa_fresh.sh`: passed on an isolated fresh checkout/database with all provider keys empty. Compose validation/build/startup/automatic migrations and seed, frontend `0.0.0.0:3000`, **7 browser tests in 33.3s**, **1 post-recreation test in 1.4s**, database/audio/workflow persistence, health/readiness and database-outage/recovery passed. Private pilot remained isolated and made no real calls. Original user volumes were untouched and original frontend restored. Evidence: `/tmp/audire-phase8-clean-HrHCzp/evidence`, private-mode regression source tree `189a1747623e73099c335041d6a981d4b5802434`; subsequent changes were preview-only metrics/tests and documentation, covered by final preview checks.
- Initial new browser tests failed because exact `getByLabel` included a required-marker star and one draft fixture omitted required announcement text. The added storage-denial test initially used an exact text matcher against a message wrapper containing a retry button; its final assertion verifies the full message in the main landmark. Corrected selectors to accessible textbox roles and supplied valid text plus a save-confirmation assertion; final assertions remain intact. Preview metric review also corrected unique-people versus delivery denominators, overlapping unresolved people and first-attempt timing before final verification.
- `docker compose config --quiet`, `docker compose up --build -d --wait` and `./scripts/smoke.sh` also passed in the original workspace; frontend/backend/database/worker healthy on port 3000, user volumes retained. Logs: `/tmp/audire-preview-default-{startup,smoke}.log`.
- New/updated preview and pitch links resolve; narration count and whitespace checks passed. Source licenses retained; project license unchanged.

### Remaining limitations / deployment status

Ready to **import as a frontend-only Vercel preview**, not yet deployed or verified at a public URL. The owner will push local `main`, import the repository, choose Root Directory `frontend`, verify `npm run build:preview`, leave environment variables empty, deploy and run the actual-URL checklist in VERCEL_PREVIEW.md. Live Gemini/Sarvam/Twilio and physical-phone delivery remain unverified/unavailable in this preview. Browser storage is editable, removable, quota-limited and device-local; use fictional data and one tab. It cannot establish production identity/consent/approval or backend persistence. Only the unchanged provided sample has a complete keyless audio-call walkthrough. No unresolved critical/high preview defect was observed in final checks.


## Three-minute website pitch and hosting report — 29 November 2026

Created `docs/DEMO_PITCH_3_MIN.md`: eight contiguous 00:00–03:00 segments, **370 narration words**, screen cues, short audio holds and rehearsal instructions for the existing keyless simulated-call website. At 140 words/minute the speech estimate is 2:39, leaving approximately 21 seconds for pauses/clicks; no recording timing or video is claimed. Wispr is external text entry; sample language/audio and local extraction are identified accurately. No verified real-phone or deployed-cloud claim is included.

Created `docs/DEMO_PITCH_REPORT.md` and linked both files from the demonstration guide. Code inspection found that current localhost-only API Host enforcement rejects Vercel hostnames; frontend deployment alone also does not provision the Docker FastAPI/worker/PostgreSQL/audio topology. The report identifies public-demo security/origin adaptation, a hosted backend URL and persistent services, then actual deployed workflow checks as outstanding work. No host policy was relaxed, application/deployment configuration changed or deployment performed in this documentation task.

Verification actually executed: narration word count and eight ordered contiguous time-marker checks, new-document local-link checks and `git diff --check`. No runtime tests/builds were rerun for documentation-only changes. The report distinguishes earlier prototype regression results from checks performed now. Current working local demonstration is the recording path until an interactive deployment is implemented and verified.

## Controlled four-phone prototype — 29 November 2026

Implemented at the owner's explicit request after the nine-phase local release. The owner selected Twilio, reported a trial account and confirmed the four phone owners agreed. The owner currently sees only preset trial scenarios; actual custom Voice API eligibility remains unverified. No API credentials/real phone values were supplied to this implementation run and **no real call was placed**. Trial keys alone do not prove custom webhook/caller capability; the account may need provider enablement or an eligible upgraded configuration if it rejects custom calls.

### Implemented

- Separate localhost `/pilot` operator page; optional strong `PILOT_ACCESS_TOKEN` exchange, distinct expiring HttpOnly cookie and non-demo `AUDIRE-PILOT` tenant/operator/classroom. Public demo access cannot enter this tenant. Legacy session storage is reused with tenant-bound resolvers, not treated as production identity. No migration or seed reclassification.
- Exactly four distinct phones must match the explicit server allowlist. Operator records consent and attests Twilio destination verification; this is not an automated provider verification claim. Anonymized participant labels, masked read responses, minimal audit payloads and no client provider keys. Normal demo contact creation cannot add real phones; pilot enrollment is a separate endpoint/service/repository.
- Real persistence, English-source compose/save/reopen/process, editable structured source review and recalculated checks; reused three-language translation/back-translation/audio controls and explicit per-language/final teacher approval. Bundled exact samples remain honestly labelled; arbitrary language/audio preparation needs manual/provider work.
- An explicit confirmation queues **live** jobs for the approved current revision only. Pilot dispatch requires four eligible contacts, one maximum attempt, current consent/enrollment, reviewed language/audio and open 09:00–18:00 IST hours. Existing worker/account/CallSid/signature/deduplication/revision safeguards remain authoritative. Demo profiles are still categorically non-dialable. No-answer is not automatically retried in this one-attempt configuration.
- Pilot page polls saved live call/response outcomes, with bounded non-overlapping reads, error feedback and cancellation controls. Answering never acknowledges; explicit signed keypad 1/2/3 events retain the existing persistent reducer. Preset Twilio calls do not substitute for this workflow.
- Optional `compose.live.yml` callback-only Nginx gateway on localhost:8080 for an operator-run HTTPS tunnel. Root, pilot UI and teacher API paths return 404; Twilio routes keep signature/media gates. Backend access logs and gateway access/error logs omit signed URL tokens. Default keyless Docker and simulator are preserved. Detailed setup, trial restrictions, shutdown and recording instructions: LIVE_TRIAL.md.

### Actual verification

- `./scripts/test.sh`: **140 passed in 34.12s**, no migration drift; full downgrade/base/upgrade, Ruff and formatting passed (64 files). Five new pilot tests cover disabled/bad operator access, tenant isolation/masking/demo preservation, exactly-four allowlist/consent/verification validation and idempotency, full approval/live-job creation/signed keypad acknowledgement without network calls, and one-attempt/Indian-caller restrictions.
- `npm ci --prefix frontend`, `npm run test --prefix frontend`, `npm run typecheck --prefix frontend`, `npm run build --prefix frontend`: passed; **35 frontend unit tests**.
- `AUDIRE_QA_PILOT=1 AUDIRE_QA_TREE=$(git write-tree) ./scripts/qa_fresh.sh`: final functional snapshot **7 browser tests passed in 23.1s**, **1 post-recreation test passed in 1.4s**, fresh keyless initialization, three-language WAV playback, explicit pilot approval, no accidental live dispatch, source-separated demo workflows, database/audio markers and real database-outage/recovery all passed. Restart assertions include the private pilot cookie, four contacts and saved approval; original user volumes were untouched. Evidence: `/tmp/audire-phase8-clean-8ZiMBj/evidence`, source tree `6d6b9a148c9c767814ed893ae9308099e3bf6089`.
- Base and optional Compose config checks passed; base `docker compose up --build -d --wait --wait-timeout 180` and `./scripts/smoke.sh` passed. Optional stack also started. Actual Nginx config/reload and HTTP probes passed: callback gateway `/`, `/pilot`, `/api/backend/pilot/session` → **404**, unsigned Twilio callback → **403**, localhost:3000/pilot → **200**. No public tunnel or carrier call was tested.
- Repository credential guard found no current/reachable historical credential values; shell syntax and diff whitespace checks passed. Prototype data was tested on isolated databases, never against the persistent user's database.

Failed attempts retained: first new browser test exposed a missing required approval review payload (6 passed/1 failed); fixed and rerun. A later persistence smoke assumed all database contacts were fictional and rejected intentional non-demo trial fixtures; its zero-phone assertion now remains strict for all demo contacts/demo-school records, and pilot persistence is checked separately. Another fresh run hit Docker's exhausted address pool after earlier QA stacks; removed **22 unused QA-only networks**, no volumes or normal application networks. The rehearsal now captures private runtime logs and removes its isolated containers/networks on exit while retaining volumes/evidence. Final checks passed without weakening approval, consent, status or live gates.

### Remaining live-test prerequisites

Configure own current Twilio credentials, eligible caller, four verified destinations and HTTPS callback origin in ignored .env; set explicit pilot/live flags and one attempt. Verify account-specific custom Voice API acceptance—current preset-only UI is not evidence of support for AUDIRE's callbacks. Actual carrier acceptance, handset audio/DTMF and live Gemini/Sarvam connectivity are unverified until the physical run. No success recording, production authentication or account upgrade is claimed. After the trial, stop active calls/tunnel and disable the pilot/live flags. Contact values are private local database data without app-level encryption/retention tooling; this remains a small operator prototype, not a production school deployment.

## Post-release push-protection correction

The owner's push was rejected by GitHub for a revoked key in an earlier unpublished commit. Removed both Gemini/Sarvam credential values from the unpublished history and updated local Phase 6–9/main branch refs while preserving published history, authors/timestamps/messages and merge topology. The final release tree was verified identical before documentation updates, and every outgoing blob was checked against both exact former values without printing them. Main still descends from origin/main, permitting normal `git push origin main`; no bypass, force push or remote write was performed. Old local reflogs/unreachable objects may retain revoked material; do not republish old SHAs. Earlier audit commit IDs refer to the pre-remediation history. Application source and test assertions are unchanged. Verification: repository guard found no current or reachable historical credential values; 35 frontend tests passed, zero failures; diff whitespace and origin/main ancestry checks passed.

## Phase 9 — final release engineering and submission validation

Completed locally on **28 November 2026**. No new product feature, migration, live activation or license change. README rewritten for judges with the required tagline, clone/start instructions, workflow, external Wispr role, capability/provenance table, real screenshots, architecture/stack, optional settings, privacy and limitations. Added DEMO_GUIDE.md with exact keyless sample, alternate outcomes and narration script (no recorded video), RELEASE_NOTES.md, SUBMISSION_CHECKLIST.md, third-party notices and installed dependency license inventory.

Inspected/preserved four-service Compose, frontend 0.0.0.0:3000 internal binding with localhost host exposure, database readiness, automatic migrations/idempotent seed and persistent PostgreSQL/audio volumes. npm lockfile and pinned Python requirements retained; standalone frontend runtime excludes Playwright, TypeScript/build cache, and neither runtime needs a browser/synthesizer. Added optional no-cache release rehearsal and actual container-network binding probe. Expanded ignore rules for credentials/private keys/local database artifacts; no unnecessary tracked temporary artifacts found; all twelve licensed demo WAVs retained.

Actual new results: **135 backend tests passed in 32.38s**, migrations/drift/reversal/Ruff passed; **35 frontend tests passed**, npm install/typecheck/build passed; explicit no-cache isolated Docker build/startup without .env/keys passed, all four services healthy; **6 Playwright tests passed in 24.6s**, **1 saved-state test passed in 1.5s** after full container recreation. Multilingual audio/keypad/approval/dashboard, consent, duplicate/stale events, canonical draft refresh, keyboard/responsive, independent database/audio markers and real database-outage recovery passed. Repeated extraction evaluation: **63/66 fields, 25 notices, 25/25 warning matches, three retained misses**. Commands, source-tree identity and evidence paths are in the Phase 9 QA_REPORT.md addendum. Original user volumes preserved; final default Compose validation/startup/smoke passed with all four services healthy.

Current production source count: **106 files / 16,686 physical / 16,064 nonblank lines**, excluding dependencies, generated files, lockfiles, tests, migrations, assets, docs and scripts. No code/history inflation. Dependency review covers installed package metadata, not an exhaustive OS-image/legal audit. No project-wide license selected; owner must confirm submission terms.

**Local fictional demo release validated; publication remains outstanding.** GitHub metadata verified the origin repository public, but remote main at inspection was f530b30028a764985542724ea8b6c3a1ebc9eee9 and lacked .env.example plus QA/demo/release/checklist documents. No push, merge or visibility change was made. Publish/review/merge the release branch, verify its published SHA, repeat the README clone/start/guide and submit the URL/SHA. Optional video must actually be recorded/uploaded if required. The checklist records these owner actions explicitly.

All Phase 8 production/live limits remain: shared demo access is not production identity, optional Gemini/Sarvam/Twilio connectivity/real calling and Wispr device input are unverified, arbitrary keyless languages/audio are limited, and production consent onboarding/retention/backups/rate limits/monitoring are unfinished. Historical credentials were owner-confirmed revoked; examples stay blank. Verified live integrations: **none**. No pilot improvement or production-ready claim is made.

## Phase 8 — independent quality and security audit

Audited on **28 November 2026**, starting at `9fcf051`. Feature scope remains frozen. The earlier phase records below are historical; the independently repeated evidence, failures, severity classifications and provider limits are recorded in [QA_REPORT.md](QA_REPORT.md).

### Corrections and verification infrastructure

- Removed committed Gemini/Sarvam values from `.env.example`. The owner confirmed both old keys were revoked; provider-side revocation was not independently checked. Historical objects remain in Git and must never be reused. Blank credential tests and a value-free repository audit guard prevent accidental example reuse.
- Restricted the password-free shared workspace to localhost: Compose binds `127.0.0.1:3000`, and the application proxy rejects remote/rebinding Host names and cross-origin mutations. Added bounded streamed request reads, invalid UTF-8 rejection and basic framing/MIME/referrer/permission headers. No production authentication claim is made.
- Fixed startup from a restrictive-permission checkout: root-owned Python files now receive read/traverse permissions for the unprivileged runtime, without granting source write access. Kept the QA archive under umask 077 so this remains tested.
- Fixed saved drafts opened through classroom composition links: after a successful database save, the studio URL identifies the saved announcement instead of retaining the new-draft classroom initializer. Refresh must reopen that record, not clear the editor.
- Added eight backend security/failure test cases, four frontend unit security tests, and Playwright coverage for real teacher/roster/draft/verification/audio/delivery/analytics/security workflows. Kept explicit answer/acknowledgement separation, duplicate/stale-event assertions, consent filtering and measured WAV playback.
- Added `scripts/qa_fresh.sh`: private source archive, independent project/images/database/audio volumes, no `.env`, empty credentials, real port 3000, full container recreation, saved browser-session/record checks and database-outage recovery. Only the original frontend is briefly stopped/restored; original persistent volumes are untouched. E2E writes require the isolated-test flag. Evidence/session files and nested dotenv files are excluded from source/build artifacts.

### Actual results

| Verification | Result |
| --- | --- |
| Initial independent backend baseline | `./scripts/test.sh`: **127 passed in 29.00s**. |
| Expanded backend regression | `./scripts/test.sh`: **135 passed in 38.68s**, no migration drift, downgrade/base/upgrade and Ruff passed; 59 files already formatted. Dedicated tmpfs PostgreSQL only. |
| Frontend install/unit/types/build | `npm ci --prefix frontend`, `npm run test --prefix frontend`, `npm run typecheck --prefix frontend`, `npm run build --prefix frontend`: passed; **35 unit tests**, zero failures/skips. |
| Keyless fresh-stack browser and persistence rehearsal | Final repeated rehearsal: **6 passed in 20.8s**, then **1 saved-state test passed in 1.4s after full container recreation**; fresh 1-school/1-teacher/3-class/30-parent seed, three-language WAV/keypad flow, consent-filtered roster/draft refresh, saved-record URL, mobile keyboard focus, database/audio markers and database-outage HTTP 200/readiness 503/recovery passed. Exact evidence paths and earlier failures are in QA_REPORT.md. |
| Default-stack startup/smoke | `docker compose config --quiet`, `docker compose up --build -d --wait --wait-timeout 180`, `./scripts/smoke.sh`: passed without `.env` or keys; four services healthy, schema still `0005_delivery`. No schema migration was needed. |
| Extraction evaluation | **25 notices; 63/66 exact labeled-field matches (95.45%); 25/25 warning-detection matches. Three extraction misses remain**: picnic type, month-first date and spelled-out INR amount. Small English corpus including null labels, not general NLP accuracy. |
| Dependency/advisory checks | `npm audit --prefix frontend --json`: zero known advisories including dev dependencies. `pip-audit -r backend/requirements.txt --no-deps --disable-pip`: zero known advisories across 22 runtime dependencies. No OS-image scan or full penetration test. |
| Submission/history/source inspection | Root Compose/env example and localhost AUDIRE verified. Baseline already contained **15,975 nonblank production lines** across 105 files, excluding dependencies/generated files/lockfiles/tests/migrations/assets/docs/scripts. Eight meaningful pre-audit commits inspected; history not manufactured or rewritten. |

Failures were retained rather than hidden: an initial registry timeout, a genuine restrictive-permission startup defect and several browser harness selector/navigation/hydration races preceded passing checks. An added refresh assertion later exposed the classroom-initializer defect described above. The complete attempt/results ledger is in QA_REPORT.md; no failed test was skipped or weakened.

### Remaining limitations / Phase 9

Local fictional demonstration readiness is the target. Production school data/public exposure is blocked on real authentication/tenant roles, deployment TLS/security controls, consent onboarding, rate limits, monitoring, backups/restore, retention policy and operational review. Shared demo access is deliberately not production identity.

Optional Gemini/Sarvam/Twilio connectivity, live calls, public signed callbacks/media and Indian telecom onboarding remain **unverified**. Live submission/cancellation reconciliation, English keypad prompts and signed-media token log redaction need separate attention before live use. Credentials alone never enable calling; seeded contacts remain non-dialable. Keyless samples/manual translations are honestly labelled, arbitrary announcements still require manual/live language preparation and stored audio before calls, and the parser has the measured unsupported cases above. Cross-browser/screen-reader/actual Wispr device checks and load/OS-image scans remain outside the demonstrated results. Legacy placeholder helpers are isolated from active persistent workflows.

For Phase 9, package the local judge instructions and reproducible QA/CI around the existing workflow. Retain metric denominators, sample provenance, consent/revision safeguards and explicit simulation labels. Do not enable production/live traffic as a submission shortcut.

## Phase 7 — guided experience, UI refinement and communication analytics

Implemented on 28 November 2026. The paper/forest identity and existing teacher, roster, extraction, language/audio and delivery workflows are preserved. There is no new deployed service, schema migration or Compose topology change. Live calls remain disabled by default and unverified.

### Completed improvements and UI audit

| Screen | Audit result and changes |
| --- | --- |
| Welcome | Replaced stale interface/Phase 1 copy with a concrete teacher-to-parent explanation, external Wispr instructions, multilingual preparation and keypad acknowledgement. Primary **Start Demo**, separate **Teacher dashboard**, explicit fictional/simulation labels. |
| Guided demo (new `/demo?id=...`) | Saved sample, recipient selection and four linked steps into existing studio, verification, tracker and phone. Current saved stage gets the primary action. No automatic processing, approval or dispatch. |
| Dashboard | Replaced repeated mixed-source statistics with one defined analytics view, source/notice filters, no-data states, count/time denominators and labelled classroom/language bars. Guided entry remains available. |
| Studio | Consistent teacher-approval step label, readable next-action spacing, dated sample/audience already loaded through the guide. Existing native dictation editor/save/process validation retained. |
| Verification | Failed source checks remain visible; full deterministic evidence is progressively disclosed. Original/extracted facts, translation comparisons, native audio and explicit language/final review remain intact. |
| Classrooms / Parents / History | Inspected existing loading/error/empty states, labelled controls, filters, dialogs, archival/history actions and responsive rows. Working components retained; all three passed final width checks. |
| Delivery tracker | Explicit source and announcement scope, classroom targeting/language/search/call-or-response filters, saved source/translation detail, live timestamped event timeline, next follow-up guidance, bounded retry feedback and filtered UTF-8 CSV export. Answered filtering includes acknowledged answered calls. |
| Parent phone | Incoming/connected/ended header reflects saved call state, always labelled simulation. Summary restricted to simulation. Keypad/audio backend behaviour unchanged. |
| Settings | Server-derived provider categories, no secrets or connectivity claims. Larger readable provider metadata, wrapping statuses and stacked profile fields on narrow screens. |
| Shared navigation/accessibility | Guided-page breadcrumb, updated phase labels, sensible loading/error feedback, spacing and native semantic controls. Fixed async-detail trigger disabling so Escape restores focus; retry errors display inside the open modal. Mobile navigation remains keyboard usable. |

Start Demo creates/resumes a teacher-scoped exact sample under a row lock. It selects up to one currently consented fictional parent per available supported language in an active classroom. Repeated starts return the same unfinished sample. Edited/completed/cancelled samples remain historical; a subsequent start creates a new draft. If all eligible contacts are absent, an actionable error replaces any consent-reset shortcut. No credentials or configuration are needed on the normal seeded stack.

Analytics uses persisted deliveries, attempts and explicit acknowledgement timestamps. `simulation`, `fixture` and `live` are separate datasets; there is no mixed mode. Unique acknowledged people, delivery acknowledgement rate, attempt answer rate, mean acknowledgement duration with sample count, callbacks, unresolved people and primary-classroom/language breakdowns are implemented. Exact denominators, overlapping-count semantics and classroom attribution limits live in `API_CONTRACT.md`; zero denominators return null. Live eligibility also enforces non-demo/activation/destination gates; selecting a simulated notice in live mode cannot label its demo parents as live-eligible. No pilot/improvement percentages are invented. New read-only analytics/configuration endpoints and an idempotent sample endpoint follow the existing route → service → repository boundaries and typed response schemas.

### Actual verification results

| Check | Executed command / method | Actual result |
| --- | --- | --- |
| Backend regression, analytics and sample tests | `./scripts/test.sh` | **127 passed in 23.63s**; migration drift check and full downgrade/upgrade passed; Ruff passed, 58 files formatted. Six new tests cover known fixture denominators, source isolation/null rates, real answer-versus-ack timing, distinct people across notices, scoped reads, sample persistence/idempotency/non-overwrite and secret-free status. |
| Frontend dependency installation | `npm ci --prefix frontend` | Passed; zero reported vulnerabilities. |
| Frontend behaviour | `npm run test --prefix frontend` | **31 passed**, zero failures; no-data presentation, CSV quoting/formula protection and source/proxy policy added. |
| Type checking | `npm run typecheck --prefix frontend` | Passed. |
| Production build | `npm run build --prefix frontend` | Passed, including the guided demo and all existing routes. |
| Compose configuration/startup | `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 180` | Passed without `.env` or keys; four application services healthy on port 3000, schema remains `0005_delivery`. |
| HTTP smoke | `./scripts/smoke.sh` | Passed: session/API reads, source-separated analytics/no-data semantics, configuration status, ten workspace routes plus welcome, ranged WAVs, health/readiness and NULL demo phones. |
| Complete workflow and recreation | `./scripts/check_persistence.sh` | Passed: create/process/language-review/approval/dispatch, three-language call audio, repeat/ack/callback/end events, independent database/audio markers and saved records surviving full container recreation. No volumes removed. |
| Browser guided workflow | Start Demo → studio sample → process → review/play en/hi/kn samples → teacher checks/approval → dispatch → Hindi answer/audio → keyboard 1 → Overview notice filter | Passed. Saved notice showed **1 unique acknowledged / 3 recipients**, **33.3% delivery acknowledgement**, **1 answered / 3 started attempts**, **2 unresolved** and **one timed acknowledgement (about 12 seconds)** at the observed snapshot. Subsequent unanswered retries can change attempt rate; this is measured simulation, not a pilot result. |
| Browser source/filter/detail behaviour | Simulated notice → live source; tracker announcement/Hindi filter; open evidence | Live scope showed no-data rates rather than fixture substitution. Filter returned the correct one of three rows. Timeline showed dialling/ringing/answer/acknowledge timestamps and disabled acknowledged redial. |
| Desktop / mobile audit | All eleven screens at observed client widths **1650px**, **417px**, and final **360px** | Document client/scroll widths matched on every screen. Desktop dashboard and narrow settings screenshots inspected. Profile values stack fully; no horizontal overflow. Available Chromium console capture reported no errors. |
| Keyboard | Native inputs/audio, language select, phone key 1, async detail Enter, Shift+Tab, Escape, mobile-menu Enter/Escape | Passed. Dialog focus wrapped to Done and restored to the exact originating delivery button after Escape. |
| CSV verification | Unit serialization/formula tests and UI export action | Passed serialization and visible export feedback. Browser automation's download-completion wait timed out; the downloaded file/save location was not independently verified. |

The first full backend run passed 127 tests but failed the new test's Ruff import grouping because the host invocation omitted the backend config. Imports were corrected with the repository config and the full script rerun successfully. Browser inspection exposed a missing section gap, truncated narrow profile fields and an async trigger focus loss; all were corrected and final builds/keyboard/width checks repeated. Final mode-safety review also excluded demo contacts from live eligibility, with a regression assertion and another passing full backend run. A post-recreation HTTP probe confirmed the browser-created sample still had three deliveries and its saved acknowledgement, while the same notice had zero live-eligible recipients. No required test/build/runtime failure remains. CSV download capture is a tooling verification limitation, recorded above.

### Remaining limitations and next phase

- Analytics is computed on demand for demonstration scale, with no date-range warehouse, historical enrollment snapshots or production throughput claim. Classroom outcomes use a single primary classroom; tracker classroom filters use the stored selected-target list. Those are different labelled views.
- Current eligibility can change independently of past delivery rates. Unique acknowledged and unresolved people may overlap across notices. Mean time may have only one valid sample; the count is explicit, not statistically significant evidence of improvement.
- Provider status reports configuration only. Real Twilio/Sarvam/Gemini connectivity, live calling, public callbacks and telecom onboarding remain unverified without approved external accounts; no provider was activated for this UI phase.
- Bundled speech is labelled synthetic sample audio. Arbitrary notices still require manual/live translations and stored provider speech for calls; Wispr device dictation itself was not exercised. Native text entry remains supported.
- If a teacher removes all eligible demo contacts, Start Demo explains the missing audience instead of mutating consent/enrollments. The normal seed has all three languages. Demo probing adds clearly fictional records to local history and preserves user data.
- Browser checks cover the available Chromium environment, not full screen-reader or cross-browser certification. CSV file-save completion should be manually checked in the target judging browser.

For Phase 8, follow the agreed scope and retain the keyless regression workflow. Useful next work includes reproducible CI/browser automation, richer operational follow-up/reconciliation, production identity/consent onboarding and deployment observability before enabling live traffic. Keep metric definitions stable or version changes explicitly.

### Changed areas

Frontend welcome/entry and guide; dashboard analytics; tracker filters/details/export; verification/studio/phone/settings refinements; shared typography/spacing and navigation; typed analytics/CSV helpers and tests. Backend insight repository/service/routes, response schemas, optional summary mode filter and tests. README, architecture, API/design documentation, AGENTS guidance and expanded smoke checks. Git records the exact file manifest.


## Phase 6 — persistent delivery, parent phone simulator and optional telephony

Implemented on 28 November 2026. Prior teacher access, design, CRUD, extraction, verification and multilingual/audio preparation are preserved. This phase completes the keyless end-to-end demonstration. **Real telephone calling remains disabled by default and unverified.**

### Completed functionality

- Revision-pinned delivery orchestration revalidates current teacher approval, deterministic source checks, reviewed/approved required-language versions, stored audio, current granted consent, active classroom/enrollment and recipient selection. All batch checks precede commit; duplicate dispatch returns the same records. Demo contacts can only enter simulation and have no dialable phone numbers.
- Persistent PostgreSQL `DeliveryJob` queue and separate worker service; no Redis. Migration `0005_delivery` adds job/event tables, composite tenant/attempt constraints, delivery modes, callback evidence and attempt sequence/repeat counters. Four-service Compose starts without `.env` or keys, with shared persistent audio and worker database-cycle heartbeat health checks.
- Distinct pending/dialling/ringing/answered/acknowledged/callback/no-answer/declined/failed/cancelled presentation, with transport and acknowledgement stored separately. Individual attempts retain chronology. Answer/end never acknowledge. Explicit key 1 saves a ParentResponse; key 2 saves repeat evidence; key 3 saves callback evidence without acknowledgement.
- Mandatory interactive **Parent phone simulator**: select actual queued notice and fictional parent, answer/decline, play the saved English/Hindi/Kannada language WAV, use keypad or keyboard 1/2/3, end unacknowledged, or exercise no-answer/failure paths. All actions use backend events, not local status animation. Provenance and simulation labels remain explicit.
- Two-second polling on dashboard, tracker and simulator, with bounded non-overlapping requests and last-data error notices. Eight progress measures cover current eligible recipients, acknowledgements, answered/unacknowledged, unanswered/declined, failure, callback, follow-up and active work. Tracker provides per-attempt/event detail and bounded retry.
- Transactional row locks, refreshed ORM reads, unique event IDs, expected sequences, provider sequences and attempt binding protect duplicate/stale events and acknowledgement monotonicity. Accepted and ignored events persist. Current consent/enrollment/language policy is rechecked before attempts/events; ineligible active work is cancelled. Audit actions avoid credentials and parent details.
- Controlled no-answer retry/backoff and explicit retries, with at most three attempts. Ten repeats per attempt and a ten-minute active-call ceiling bound simulation work. Explicit transport retry can reopen completed → dispatching while preserving approved content/revision. Completion never means all parents acknowledged.
- Optional documented Twilio REST/TwiML adapter: outbound submission, progress callbacks, Gather DTMF, Play stored audio, default form HMAC authentication, account/CallSid binding, short-lived signed media and `Record=false`. It requires explicit flags, onboarding attestation, HTTPS origin, allowlisted non-demo destination and non-demo school/contact. Demo access never authorizes live dispatch. Live quiet hours are 09:00–18:00 Asia/Kolkata.
- Live submission commits an uncertainty marker before network I/O; crash/timeout/lost callback becomes `reconcile`, never blind outbound POST replay. Existing-call termination is best effort. Callback handlers are separate from the cookie proxy, disabled by default and bounded in size. Provider/proxy errors preserve the request-ID envelope.

### Actual verification results

| Check | Command / method | Actual result |
| --- | --- | --- |
| Backend, constraints, API, event and adapter tests | `./scripts/test.sh` | **121 passed in 21.67s**, no warnings; no migration drift, downgrade to base/upgrade to head passed, Ruff passed, 54 files formatted |
| Frontend dependencies | `npm ci --prefix frontend` | Passed |
| Frontend behaviour | `npm run test --prefix frontend` | **28 passed**, zero failures; keypad eligibility, attempt/sequence event payload and proxy isolation covered |
| Type checking | `npm run typecheck --prefix frontend` | Passed |
| Production build | `npm run build --prefix frontend` | Passed, including simulator and both proxy routes |
| Default Compose/startup | `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 180` | Passed without `.env` or keys; frontend on port 3000, PostgreSQL/backend/frontend/worker healthy at migration `0005_delivery` |
| Complete Docker workflow and recreation | `./scripts/check_persistence.sh` | Passed: complete three-language call workflow, duplicate-event/dispatch checks, full container recreation, independent database/audio markers, draft/language evidence and call/response persistence |
| HTTP smoke | `./scripts/smoke.sh` (also executed by the persistence script) | Passed: all nine workspace routes including simulator, sessions/API reads, ranged WAV playback, health/readiness and NULL demo phones |
| Browser workflow | Actual Chromium UI: queue sample, select Hindi parent, answer, native WAV playback, keyboard 2 then 1, refresh, filter Overview | Passed: repeat confirmed and audio playing at 3.21s of 17.64s, answered/awaiting changed only after key 1 to answered/acknowledged; refresh retained it and dashboard filter reported one acknowledged out of ten deliveries |
| Responsive/console check | Phone screen at narrow viewport override, restored to desktop | Document client/scroll widths both 417px; no horizontal overflow. No captured console errors. Native controls and keyboard keypad exercised; this is not full assistive-technology/cross-browser certification |

The new delivery tests cover answered without acknowledgement, acknowledgement and duplicate response, repeat, callback, declined calls, opt-out, membership/language changes, stale sequences/attempts, invalid approval, missing audio/review, bounded retries and completed-notice transport retry. Telephony tests cover documented HTTP fields/no recording/no replay, published HMAC example, signed keypad/status events, media/account/CallSid binding, late completion/response ordering, malformed signatures/configuration and uncertain-submission recovery. A lock-race regression test confirms a cached CallSid cannot overwrite a newer database binding. Another regression test prevents a cached delivery from overwriting a concurrent acknowledgement.

A complete Docker probe creates three fictional recipients in English/Hindi/Kannada, creates/processes/reviews/approves the exact sample, queues deliveries idempotently, waits for worker attempts, answers all three, reads their actual WAVs, repeats/acknowledges English, ends Hindi without acknowledgement and requests Kannada callback. Its measured summary is total 3, answered 3, acknowledged 1, answered-unacknowledged 2, callback requests 1, follow-ups 2 and active jobs 0. The probe verifies records/session after full container recreation, alongside independent database/audio markers and the prior draft/extraction/language workflow. Probe records are intentionally fictional and remain visible in the demonstration history; marker files/rows are removed. Integration tests run only against the separate tmpfs test database.

Verification exposed test-clock fixtures with future attempt starts versus API wall time; fixtures now use realistic past starts. An old Phase 3 assertion expected dispatch to be absent and now checks real approval rejection. Final race review added explicit post-lock refresh of callback binding. These failures were fixed and the complete suite rerun; all final required checks passed.

### Limitations and remaining work

- **No live account/call was exercised.** Actual outbound carrier acceptance, Indian telecom onboarding, public callback reachability, DTMF/audio delivery and provider-side cancellation races are unverified. HTTP mocks and authenticated local callback tests establish adapter behaviour, not live connectivity. The adapter's spoken keypad prompt is English; localized prompts remain needed.
- Current access is a scoped demo session, not production authentication. All seeded/demo contacts are categorically blocked from live calls. A production session/contact onboarding path does not exist; configuring credentials cannot turn this demo into real calling.
- Provider side effects cannot be atomic with consent updates. Immediate policy rechecks and best-effort existing-call cancellation reduce the window; no assertion of guaranteed provider cancellation is made. Uncertain submissions require operator reconciliation; no reconciliation UI/automatic provider lookup is included.
- Arbitrary notices need manual/live translations and stored speech before dispatch; browser voice previews cannot supply persistent call audio. Bundled sample pronunciation remains mechanical eSpeak NG, clearly labelled.
- Worker serialization per announcement and two-second polling suit demo scale. High-volume scheduling/rate limits, production monitoring, protected append-only audit storage, backup/retention and audio garbage collection remain unfinished. Callback requests are tracked follow-ups, not automated teacher callbacks.
- Eligibility and outcome counts have different scopes; outcome measures overlap. Across all announcements, eligibility is unique current parents and outcomes are delivery records. Filter by notice for a recipient-level view.

### Changed areas and Phase 7 recommendations

Changes span migration/models; delivery repository/service/worker/policy/Twilio adapter; scoped simulation and signed provider routes; Compose/config; simulator/navigation/dispatch/progress/polling and tracker/dashboard integration; backend/frontend tests; smoke/full-workflow/persistence scripts; README, agent instructions, architecture, API and design documentation. Git records the exact manifest.

For Phase 7, start from the next agreed specification. Prioritize a follow-up/reconciliation interface, production identity/contact consent onboarding and operational visibility before enabling any real calls. Validate the adapter with an approved provider account, controlled allowlisted test contacts and HTTPS callback host, including delayed-event order, revocation during submission and localized prompts. Keep the keyless simulator as the regression path.


## Phase 5 — multilingual preparation and audio generation

Implemented on 28 November 2026. Existing styling, demonstration access, CRUD, extraction, consent rules, revision evidence, transport/acknowledgement separation and keyless Docker startup are retained. No telephony was enabled.

### Completed capabilities

- English (`en`), Hindi (`hi`) and Kannada (`kn`) throughout database/API/frontend, with BCP-47 mapping confined to Sarvam/browser adapters. Existing unique announcement/revision/language records deduplicate preparation across recipients.
- Optional Sarvam translation (`sarvam-translate:v1`, formal) and actual back-translation, with typed response validation. A single explicit per-language request replaces repeated per-parent work. No parent roster, contact identifiers or phone fields are sent to providers.
- Keyless exact-match catalogue containing the fully dated judge’s sample and three original historical notices. Authored translations and sample reference text are labelled predefined, never dynamically generated. Arbitrary text remains missing until entered manually or returned by a configured live provider.
- Editable manual translations, content-version conflict rejection, explicit teacher language review and fresh required-language checks at final announcement approval. Missing/unreviewed required text or unresolved supported critical mismatches block approval. Successful final approval timestamps each required language version. Approved content is locked; source edits create a new revision and retain previous language/audio evidence.
- Independent deterministic numerical comparison of translation and available back-translation: Unicode digits, supported English/Hindi/Kannada month names and dates, explicit clock values/local morning/evening markers, INR amounts and other numbers. Expected/actual differences are visible. Semantic coverage and unavailable live back-translation are warnings requiring teacher review, not fabricated verification scores.
- Optional Sarvam speech through its current documented REST request, with configurable supported model/speaker (default `bulbul:v3`/`shubh`), WAV validation/combination, measured duration, persistent local storage and cache keys incorporating source/revision/language/text/provider settings. Repeated preparation reuses cached files; changed source or translation invalidates current access and review.
- **Twelve playable CC0 WAVs across four predefined notice sets**, synthesized offline with eSpeak NG 1.52.0. Provenance/licensing and a reproducible authoring script are bundled; runtime startup does not install or invoke a synthesizer. Historical fixture matches provide read-only audio without rewriting stored notices/provider provenance.
- Language selector, original/translated text, edits, authored/live back-translation labels, critical-value disclosure, native audio controls/duration, actual provider status, preparation/regeneration controls and final teacher approval. History offers read-only languages/audio for completed seed records. Compatible browser speech has explicit Listen/Stop controls and does not substitute an unrelated voice or masquerade as Sarvam audio.
- Bounded provider input/response sizes, six-second HTTP timeouts, one automatic 250ms-delayed retry only on transient 429/502/503/504 rejection, graceful preserved-state errors and explicit retry/manual alternatives. Proxy/client deadlines accommodate bounded translation/back-translation work. No key reaches the browser.
- Reversible migration `0004_languages`; new translation review/approval/back-translation/audio evidence, content version and reviewer tenant constraints. Named `audio_data` volume with unprivileged ownership. Authenticated, revision/version-checked media access and byte/Range-safe Next.js proxying preserve native playback and seeking.

### Actual verification results

| Check | Executed command | Actual result |
| --- | --- | --- |
| Backend/integration/migrations | `./scripts/test.sh` | **91 tests passed in 10.95s**; no warnings, no migration drift, full downgrade/upgrade, Ruff lint/format passed |
| Frontend dependencies | `npm ci --prefix frontend` | Passed |
| Frontend behaviour | `npm run test --prefix frontend` | **25 tests passed**, zero failures, including required-language readiness and compatible-voice selection |
| Type checking | `npm run typecheck --prefix frontend` | Passed |
| Production build | `npm run build --prefix frontend` | Passed; all existing workspace routes and API proxy built |
| Compose/default startup | `docker compose config --quiet`; `docker compose up --build -d --wait --wait-timeout 180` | Passed without `.env` or keys; default frontend port 3000; backend/frontend/PostgreSQL healthy at migration `0004_languages` |
| HTTP/route/audio smoke | `./scripts/smoke.sh` | Passed: existing session/CRUD reads, all workspace routes, health/readiness, historical language reads, ranged WAV/206 playback through the binary proxy and NULL demo phones |
| Persistent database/audio storage | `./scripts/check_persistence.sh` | Passed: independent database and WAV-volume markers survived full container recreation; markers removed afterward; source/extraction/translated text/checks/language reviews/final approval remained identical; three judge-sample audio streams served after recreation; smoke rerun passed |
| Actual browser workflow | Welcome → judge’s sample → Grade 1 recipients → process → review English/Hindi/Kannada → approve | Passed: actual Hindi (17.636s), Kannada (22.642s) and English (17.202s) WAVs decoded and playback advanced, with no media errors; Space activated native playback |
| Browser mismatch correction | Change Kannada room 101 to 102, save, then correct and confirm | Passed: critical mismatch displayed, obsolete audio removed, language confirmation blocked while the saved mismatch remained; corrected text restored sample availability and allowed review/final approval |
| Responsive/console browser checks | Desktop and narrow viewport DOM measurements | Client/scroll widths matched at **1650px** and observed **383px** respectively; zero controls overflowed the narrow main viewport; no console errors/warnings |
| Tooling/hygiene | `git diff --check`; shell syntax checks; Python script compilation | Passed |

Initial inherited approval tests failed because they lacked the newly required language reviews. Explicit authored test-only manual translations were added to those workflows; application fallback data was not loosened. All final suites passed. The HTTP adapter, schema rejection, transient retry, authentication/failure preservation, back-translation failure, invalid audio handling, valid multi-clip WAV merging, stale edits, authenticated audio, source invalidation and cache reuse/settings changes are covered without making live provider calls.

### Architectural decisions and known limitations

- Translation records remain unique per announcement revision/language; a separate content version protects manual edits. Reviews apply to saved current text, and server checks remain authoritative over browser readiness. Optional languages are available for inspection but only current required languages receive final approval.
- Preparation is synchronous. Durable jobs, queued retries/backoff, provider rate limiting, distributed file storage, audio garbage collection and production operational monitoring remain future work. Historical audio is retained deliberately; database and audio volume backups should be coordinated.
- Live Sarvam calls were **not exercised** because no credentials were configured. Official documentation was checked, request shapes and responses were mocked, and actual keyless playback/storage/proxy behaviour was exercised on Docker. Credential presence means configured, not verified connectivity.
- Bundled speech is mechanical eSpeak NG output, not native-speaker recordings or Sarvam output. It is licensed CC0 and labelled accordingly. No independent fluent-speaker translation/pronunciation assessment or semantic accuracy metric is claimed.
- Exact predefined samples alone receive authored fallback text/audio. Arbitrary notices require manual translation without a live provider. Live translation accepts at most 2,000 characters, live speech at most 2,500; manual text accepts 5,000. Longer live notices need manual preparation rather than unsafe arbitrary splitting.
- Deterministic checks are format-limited, not semantic certification. Spelled-out numbers, ambiguous numeric dates, unsupported date/time spacing/idioms, negation, context and meaning require teacher review. Calendar/relative-date authority remains the Phase 4 creation-time verifier. The historical short seed notices lack some absolute information and remain read-only; the fully dated judge’s sample is the complete approval demonstration.
- Missing live back-translation warns and requires human review; supported numerical mismatches fail and cannot be bypassed by confirming a checkbox. Browser voices are not guaranteed: the actual test browser exposed no compatible English/Hindi/Kannada voices, correctly showing the unavailable branch while bundled audio played. The available-voice matching branch is unit tested; real browser speech output with installed compatible voices was not exercised.
- Browser verification demonstrates decoding/playback and form behaviour, not complete listening/comprehension, full assistive-technology certification or cross-browser coverage. No microphone capture or unsupported Wispr Flow API was added.
- Historical Phase 3/4 approvals are preserved. A new approval request now requires current language reviews, including for legacy unapproved records; the UI can prepare missing versions. Existing completed records cannot be edited, regenerated or silently reapproved.
- No known Phase 5 runtime blocker remains. Production identity, CSV import, live telephony, dispatch/outbox, callbacks/call retries and parent response ingestion remain unfinished. Fictional browser/persistence probe records remain in the demo database with NULL phone numbers.

### Changed areas and next-phase recommendations

Changed areas include language provider/catalogue/verification/audio modules, language repository/service and routes/schemas, translation model/migration, optional Sarvam configuration, Docker audio storage, binary proxy, language/history/approval UI, voice/readiness helpers, twelve licensed WAV assets, generation/persistence/smoke scripts, backend/frontend regression tests and project documentation. Git records the exact file manifest.

For Phase 6, define revision-pinned dispatch/outbox jobs and explicit activation/consent gates before any delivery adapter. Expand independently authored multilingual verification fixtures and perform a live Sarvam contract/audio-quality check using intentionally supplied credentials. Keep production identity separate from demo access and preserve the distinction between call answer and explicit acknowledgement.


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
