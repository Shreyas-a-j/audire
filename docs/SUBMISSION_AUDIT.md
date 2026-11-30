# AUDIRE submission audit

Checked **30 November 2026**, against the requirements supplied by the owner. The deadline supplied is 30 November, 11:59 pm; the contest portal's timezone/countdown remains authoritative. Nothing was submitted and no video was uploaded to YouTube by this task.

**Assessment: the application, PDF deck and local video are prepared. Submission is still incomplete until the owner uploads a reviewed video to YouTube and supplies that real link. Push the final local commit before submitting the repository.**

## Requirement-by-requirement result

| Requirement | Result and direct evidence |
| --- | --- |
| Public GitHub project | PASS. Connector metadata and anonymous GitHub REST returned `visibility=public`, `private=false`, default branch `main`. Anonymous HTTPS clone succeeded. Repository: https://github.com/Shreyas-a-j/audire. |
| Working code on the published branch | PASS for functional application revision `2593a15e9963f4047e75f2283a35b1d8aaaa63fb`, cloned directly from GitHub. Later local commits add documentation/submission artefacts; publish them with `git push origin main`. |
| Root `docker-compose.yml` | PASS. Tracked in the public checkout; `docker compose config --quiet` passed. Four default services include PostgreSQL, FastAPI, a persistent queue worker and Next.js. |
| Published app port and real main screen | PASS. The committed mapping publishes `127.0.0.1:3000:3000`. The existing port 3000 served AUDIRE with HTTP 200. Fresh frontend proved `0.0.0.0:3000` inside its container and returned AUDIRE at its container network address. The isolated rehearsal used host 3300 because the existing host-3000 container could not be stopped. |
| Startup without secrets or `.env` | PASS. Anonymous clean checkout contained no `.env`. Fresh isolated Docker build/startup used blank provider credentials, disabled live calls, applied migrations, initialized 1 school / 3 classrooms / 30 fictional parents and brought all four services healthy. The isolation override changes test image/project names, forces keys blank and remaps the occupied host port; it is not an additional startup requirement. Normal startup remains `docker compose up --build`. |
| `.env.example` placeholders | PASS. Tracked optional API-key/auth-token examples are empty. Local `.env` is ignored and was neither read into reports nor copied into the clean checkout. |
| Approximately 300+ original code lines | PASS on the implementation-size check: 116 tracked production source files, 19,185 physical / **18,503 nonblank** lines. Excludes dependencies, generated files, lockfiles, tests, migrations, assets, docs and utilities. Git history contains meaningful phase commits; no lines/history were manufactured for this check. A line counter does not independently certify authorship. |
| YouTube video: Public/Unlisted, <=3 minutes | LOCAL VIDEO READY; YOUTUBE LINK MISSING. `output/video/AUDIRE_Demo_Submission.mp4` is an actual captioned automated browser capture, **120.04 seconds**, H.264/AAC, with matching CC0 sample-audio excerpts and no presenter narration. Owner must review it, upload Public/Unlisted and check signed-out playback. A local MP4 is not a YouTube submission. |
| PDF pitch deck | READY. `output/pdf/AUDIRE_Pitch_Deck.pdf`: eight pages, about 47 KB, **794 extracted words**, selectable text. It covers problem/solution, users/market context, service dependencies/cost/failure fallbacks and launch plan. Rendered all pages, visually inspected layouts and checked extraction. No rasterized-text slides. |
| Optional live link | PASS. https://audire.vercel.app/ returned HTTP 200 and passed all four existing public-preview browser tests. The frontend-only mode and browser-local fictional records are clearly labelled. |
| Only one submission | OWNER ACTION. No portal submission was attempted. Assemble and verify all three mandatory items before the single final submission. |

## Artefacts prepared

- `output/pdf/AUDIRE_Pitch_Deck.pdf`: upload this PDF to the submission form. `docs/PITCH_DECK.md` retains its content and sources; `scripts/build_pitch_deck.py` rebuilds it using optional PDF-authoring dependencies.
- `output/video/AUDIRE_Demo_Submission.mp4`: reviewed local upload file. Video/raw captures stay under ignored `output/video/`, not in Git. `scripts/record_submission_demo.mjs` and `scripts/package_demo_video.py` retain capture/packaging steps. The MP4 was decoded without FFmpeg errors; audible nonzero sample tracks were checked for all three languages. Selected video frames were visually inspected. Review the whole file before upload.
- `docs/DEMO_PITCH_3_MIN.md`: **changed** from 359 to **289 narration words**, with 0:00-2:45 cues and a 15-second contest-limit buffer. This is an alternative for a human-narrated recording, not a timed voiceover for the shorter automated MP4. Actual device-level Wispr Flow dictation and real carrier calls were not recorded.
- `docs/SUBMISSION_MANIFEST.json`: URLs, tested source revision, line count, artefact hashes and `youtubeUrl: null` until an actual upload exists.

The deck proposes a Karnataka school beachhead, 10 interviews and 3 design-partner schools with 5 teachers each. These are planning targets, not existing customers or signed pilots. National school/teacher/student figures come from [PIB Research, UDISE+ 2025-26, 17 August 2026](https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=159575&lang=2&reg=48). No revenue, adoption or improvement percentage is fabricated. Gemini/Sarvam/Twilio remain optional/unverified live integrations; the deck describes exact keyless fallbacks and cost controls. No project license was changed.

## Commands and actual results

| Executed command/check | Actual result |
| --- | --- |
| Anonymous GitHub metadata request, `git ls-remote --heads origin main`, anonymous shallow clone | Public and accessible; published functional SHA above |
| `python3 scripts/audit_repository.py` (workspace and clean public checkout) | Size/example checks passed; no nonempty current credential fields. Clean checkout `envFilePresent=false`. Shallow checkout has only one commit locally, so full phase-history inspection used the existing local history. |
| `docker compose config --quiet` | Passed on workspace and clean checkout |
| `COMPOSE_PROJECT_NAME=audire_submission_tests ./scripts/test.sh` | **140 passed in 38.05s**; migration drift/round trip and Ruff passed, 64 Python files formatted |
| `npm run test --prefix frontend` | **54 passed, 0 failed** |
| `npm run typecheck --prefix frontend`, `npm run build --prefix frontend` | Passed |
| Existing preview suite via `node frontend/node_modules/@playwright/test/cli.js test --config=/tmp/audire-submission-live.config.mjs` | **4 passed in 24.6s**, no assertion changes; public audio/approval/keypad/dashboard/mobile/storage-denial checks |
| Public-clone `AUDIRE_QA_PILOT=1 ./scripts/qa_fresh.sh` on a separate host-port runner | Fresh build/startup, automatic migrations/seed, four healthy services, port-3000 internal binding and **7 browser tests in 25.6s passed**. Whole rehearsal did not pass: runtime permission errors blocked restart and later outage tests. |
| Bundled Python `scripts/build_pitch_deck.py`; `pdfinfo`; `pdftoppm`; `pypdf` extraction | Eight unencrypted text-readable pages; rendered/inspected; all required subject checks passed |
| `node scripts/record_submission_demo.mjs` and `python3 scripts/package_demo_video.py` | Successful actual browser capture and captioned MP4; 120.04 seconds, matching sample sound, one explicit acknowledgement, zero backend API requests |
| `ffprobe`, full FFmpeg decode, selected-frame review and per-language audio samples | Correct H.264/AAC streams, <=180 seconds, decode passed, audible sample signals and readable captions |
| Python utility compilation, `node --check`, `git diff --check` | Passed |

### Failed or blocked attempts, and their handling

1. The unmodified fresh-rehearsal runner could not stop the existing original frontend on host port 3000: Docker returned **permission denied**. No user volume or `.env` was removed. Retried using a temporary runner on host 3300, with identical application code and unchanged test assertions.
2. That clean stack built, seeded and passed seven browser tests. The same daemon then refused to stop its new frontend/worker during persistence testing. The whole runner returned nonzero (143); today's container-recreation and DB-outage rechecks are **blocked**, not passed. Yesterday's successful restart evidence remains historical and is not presented as today's execution.
3. Docker cleanup also could not stop containers. Test project `audire_qa_1796048233` on host 3300 and the dedicated `audire_submission_tests` test database remain isolated. They may be cleaned up after the operator fixes the local daemon permissions. Original `audire` data volumes remain intact. No host-level kill, privilege change, volume deletion or security relaxation was attempted.
4. The first recording reached the completed workflow but timed out on an unnecessary final full-page navigation. It was discarded; the final capture uses DOM-ready navigation and closes on the existing dashboard. The final video has complete timing/event evidence. A first public-test invocation referenced an expired temporary configuration; it collected no tests. Recreated the configuration and reran all four unchanged tests successfully.

These host/harness limitations do not indicate an application startup failure on the fresh stack. They are recorded so they cannot be mistaken for successful restart/outage verification. No known critical application blocker was observed in the mandatory startup/core workflow checks. Production identity, arbitrary keyless call audio, live AI and real telephony are explicitly outside the demonstrated capability.

## Final owner steps

1. Open the provided PDF and MP4. Review the proposed launch targets and the whole recording. Use your own narration/recording instead if preferred; ensure the final export is <=180 seconds.
2. Upload the MP4 to YouTube as **Unlisted or Public**, never Private. Check its duration, audio, captions and signed-out access. Copy the actual watch URL. Do not invent or substitute a local-file URL.
3. Run `git push origin main` to publish final documentation, tooling and the PDF. Confirm GitHub `main` shows the expected latest commit and `output/pdf/AUDIRE_Pitch_Deck.pdf`.
4. In the single submission, supply: public GitHub repository, the actual YouTube watch URL, the PDF upload, and optionally https://audire.vercel.app/. Review every link/file before pressing Submit. Finish before the supplied 30 November, 11:59 pm cutoff according to the portal.
