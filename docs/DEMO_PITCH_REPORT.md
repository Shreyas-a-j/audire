# AUDIRE pitch and Vercel-preview report

Updated **29 November 2026** after the owner explicitly chose a **frontend-only preview**. The earlier report correctly identified why simply importing the original Docker frontend would not supply a working public backend. A separate, opt-in browser preview is now implemented; the private application's localhost-only API protection remains intact.

## Prepared for deployment

- `frontend/vercel.json`: Next.js, `npm ci`, `npm run build:preview`. Select Vercel **Root Directory `frontend`**. Node 24.x is pinned in `package.json`.
- Isolated versioned browser storage for fictional roster management, drafts/history, manual/sample review, teacher confirmations and simulated phone events. No backend/database/tunnel/provider keys required. No silent fallback in the ordinary application.
- Exact-sample English/Hindi/Kannada authored translations and three playable CC0 eSpeak NG WAVs. Unknown announcements require manual details/translations; no fabricated live extraction, translation, back-translation or audio.
- Explicit approval, consent/revision checks, answered-without-acknowledgement, repeat/callback/no-answer and locally derived analytics. These are browser presentation checks, not server security or proof of live calling.
- Persistent preview banner, honest provider/status/storage copy, native reset confirmation, empty live/fixture activity and disabled backend/Twilio/pilot routes in this build.
- Updated [three-minute pitch](DEMO_PITCH_3_MIN.md) narrates the browser preview accurately, including local event storage and predefined hints. The revised narration contains **359 words**, targeting three minutes including clicks/audio (rehearsal required). No video recording is claimed.

## Actual checks and changed areas

- **54** frontend unit tests, **4** production preview browser tests, strict type checking and both normal/preview Next.js builds passed.
- **140** backend tests, migration/format checks, **7** Docker browser tests plus **1** restart test passed. Fresh keyless startup, persistent volumes, database-outage recovery and the original workspace startup/smoke checks passed.
- Main changed areas: `frontend/lib/preview/*`, API/server build-mode selection, preview-aware status copy, banner/reset, Vercel/build/test configuration and three licensed public sample WAVs. Backend models/services/migrations and Docker configuration are unchanged.
- README, architecture/API/design/progress/QA/asset notices, deployment guide and pitch now distinguish the two modes. Detailed commands, initial test fixes and evidence paths are recorded in PROGRESS.md and QA_REPORT.md.

## Public deployment verification

The owner deployed [audire.vercel.app](https://audire.vercel.app/). Independent public-origin verification on **29 November 2026** passed **4 browser tests in 25.4s**, including Start Demo, three-language audio, review/approval, explicit simulated keypad responses, dashboard metrics, reload persistence, mobile/keyboard checks and disabled backend/pilot routes. The full workflow made no API requests. Test records stayed in isolated browser storage; no real call was made. Full setup and recording instructions remain in [VERCEL_PREVIEW.md](VERCEL_PREVIEW.md).

Actual local and public-origin verification is recorded in [PROGRESS.md](PROGRESS.md) and [QA_REPORT.md](QA_REPORT.md). The frontend-only preview is available for recording and sharing. No recorded video, real-phone integration, live AI service, production backend deployment or Vercel account configuration is claimed as verified.
