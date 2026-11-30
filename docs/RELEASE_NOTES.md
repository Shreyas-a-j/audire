# AUDIRE — Phase 9 release notes

Submission update, 30 November 2026: a text-readable eight-page pitch PDF, a 120.04-second captioned browser-preview MP4 and a shortened 289-word narration script are now prepared. The owner must still review/upload the video to YouTube and submit its actual URL. Current requirement audit and Docker-host limitations supersede older publication/video checklist statements below; see [SUBMISSION_AUDIT.md](SUBMISSION_AUDIT.md).

Release date: **28 November 2026**. Scope: final hackathon packaging and validation; no new product features, database migration or live activation.

## Delivered product

Persistent classroom/parent/enrollment and consent management; revision-aware drafts/history; explicit lifecycle; local structured extraction and independent critical-date/number checks; manual correction/approval; per-language review/audio preparation; PostgreSQL delivery jobs, attempts and events; source-separated analytics/tracker/CSV; responsive teacher navigation and parent simulation.

## Available demonstration

One school/teacher, three classrooms and thirty fictional parents initialize automatically. Start Demo supplies an exact three-language notice, authored English/Hindi/Kannada translations and bundled CC0 synthetic WAV audio. Parent Answer/Repeat/Acknowledge/Callback/No answer actions produce stored backend events. Answering never implies acknowledgement. All this works without secret keys or `.env` and persists across refresh/recreation.

## Live integration status

**Verified live integrations: none.** Gemini extraction, Sarvam translation/back-translation/speech and Twilio outbound/keypad/signature adapters have local/mocked contract tests, not verified provider-account operation. Wispr Flow is external text entry, not an API integration; actual device dictation is unverified. No real telephone call or recorded demo video is claimed. The narration script is in DEMO_GUIDE.md.

## Release engineering

- Judge-friendly README, reproducible guide/narration, architecture overview, licensing inventory and submission checklist.
- Existing multi-stage standalone frontend and runtime-only backend dependency layout retained; no runtime browser/synthesizer/Redis. Frontend listens on 0.0.0.0:3000 internally, host publishes localhost:3000. Database readiness, startup Alembic/idempotent seed, worker health and named database/audio volumes preserved.
- Frontend committed npm lockfile and Python exact-version requirements retained. Base image tags and Python requirements without artifact hashes are disclosed reproducibility limits, not bit-for-bit guarantees.
- Isolated rehearsal supports `AUDIRE_QA_NO_CACHE=1`, validates container-network frontend binding, fresh blank-key startup, complete browser workflow, container recreation and database outage/recovery. Original data is preserved.
- Ignore rules expanded for credentials, private keys and local database artifacts. Required twelve demonstration audio files retained. No project license or repository visibility changed.

## Final validation

The release run passed **135 backend tests (32.38s), 35 frontend unit tests, 6 browser tests (24.6s) and 1 post-recreation browser test (1.5s)**, with no test failures/skips. Frontend install/typecheck/build, explicit no-cache Docker build, keyless fresh migration/seed, 0.0.0.0 container binding, complete judge simulation, database/audio persistence and database-outage recovery passed. Existing user volumes were preserved. Repeated parser evaluation retained 63/66 matches and three documented misses. Exact commands and evidence are in the Phase 9 [QA addendum](QA_REPORT.md#phase-9--final-release-validation-addendum).

**Local demonstration candidate validated; GitHub submission pending publication of this branch to main.** No live integration was verified. Final default-stack Compose validation/startup and smoke also passed before handoff.

## Source requirement and repository

`python3 scripts/audit_repository.py` counts **106 original production source files: 16,686 physical / 16,064 nonblank lines**, excluding dependencies, generated files, lockfiles, tests, migrations, assets, documentation and scripts. Physical lines include comments; no artificial code or history was added to reach the approximate 300-line requirement.

Origin is https://github.com/Shreyas-a-j/audire.git. GitHub repository metadata reported **public**, default branch `main`, on 28 November 2026. Remote main at inspection was `f530b30028a764985542724ea8b6c3a1ebc9eee9` (subject: Delete .env.example), not this local release candidate. The tested release must be published/merged by the owner before the ordinary clone instructions select it. Remote tree inspection also found `.env.example`, QA_REPORT.md, DEMO_GUIDE.md, RELEASE_NOTES.md and SUBMISSION_CHECKLIST.md absent from main. No push, merge, visibility change or history rewrite is included in this release task. See SUBMISSION_CHECKLIST.md for exact publication steps.

## Remaining limitations

Local shared demo access is not production identity/roles. Do not use real school/parent data or expose it publicly. Production TLS/authentication, real consent onboarding, retention, backups/restore, monitoring, rate limiting and scale testing remain required. Live cancellation/reconciliation/public callbacks and Indian telecom onboarding are unverified; signed live-media token logs need redaction before live use. The deterministic parser retains three measured misses (picnic, month-first date, spelled-out amount) in its small English corpus. Arbitrary keyless notices need manual translations and appropriate stored audio for calls. Browser voices, full assistive-technology/cross-browser behavior and actual Wispr dictation are unverified. Previously committed credentials were owner-confirmed revoked and subsequently removed from all unpublished history after push protection rejected the first push; current examples are blank. Old local reflogs may retain unreachable objects. No project-wide license selected; owner must check submission licensing terms.

## Exact submission sequence

1. Publish this tested release branch, review/merge it into the repository default branch, and confirm the required deliverables including `.env.example` are visible at the published revision. Never reuse historical keys.
2. From another directory/machine, run the three README startup commands, open localhost:3000 and follow DEMO_GUIDE.md. Confirm all services healthy and acknowledgement reflected on Overview.
3. Submit the public repository URL and the exact published commit SHA. Attach the guide, release notes and QA report. If a video is required, record the real workflow using the narration script, review it, and provide the actual recording URL; no video URL exists in this release.
4. Recheck visibility and hackathon licensing/rules before final submission. Do not claim live calling, dynamic keyless translation or measured pilot outcomes.
