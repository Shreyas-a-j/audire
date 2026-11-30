# Frontend-only Vercel preview

This is the requested presentation mode, separate from the complete Docker application. No backend hosting, worker, database, tunnel, provider credentials or `.env` is needed. Next.js still serves pages/assets through Vercel; “frontend-only” means all workflow data and behavior live in the visitor’s browser, not a FastAPI or database service.

## Deploy

1. Push the prepared local `main`: `git push origin main`.
2. In Vercel, choose **Add New → Project**, import `Shreyas-a-j/audire` and choose branch `main`.
3. Set **Root Directory: `frontend`**. Select **Next.js** as the framework.
4. Verify **Install Command: `npm ci`**, **Build Command: `npm run build:preview`**. These are committed in `frontend/vercel.json`. Keep **Output Directory** at the Next.js default. Use Node.js 24.x to match local tests/Docker.
5. Leave environment variables empty. Do not add API keys, `BACKEND_URL`, pilot credentials or a database. The build script sets `NEXT_PUBLIC_PREVIEW_MODE=true` at build time; no runtime flag is required. If an existing Vercel project overrides the build command, change it explicitly to `npm run build:preview`.
6. Click **Deploy**. Open the resulting HTTPS URL and verify the **Browser-only preview** banner before sharing it. If Vercel deployment protection restricts access, adjust audience/access settings intentionally for judges; never share a private token.
7. Complete the checklist below on the actual deployed URL. The repository changes and local production tests do not by themselves verify a live Vercel deployment.

Configuration references: [Vercel monorepos and Root Directory](https://vercel.com/docs/monorepos), [build settings](https://vercel.com/docs/builds/configure-a-build), [supported Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

## Rehearse the three-minute demo

1. Click **Reset preview data**, confirm, then **Start Demo**. Three classrooms and thirty fictional parents initialize locally; the guided sample selects up to one consented parent per supported language in the first active classroom.
2. **Open sample in studio**. Show the normal text field and explain external Wispr Flow dictation. Keep the exact sample text unchanged to retain all predefined translations/audio. No Wispr API or microphone recorder exists here.
3. **Process announcement**. The provider label must say **Browser preview · predefined sample / manual**. Inspect 30 November 2026, 10:00 AM IST, Room 101 and 30 minutes. These are authored sample hints, not live extraction. Other text opens manual fields with unknowns.
4. Select English, Hindi and Kannada under **Review language**. Play the bundled audio and confirm each language after review. The source is explicitly labelled prerecorded eSpeak NG / CC0, not Sarvam. Back-translation references are authored samples, not live provider results.
5. Confirm all four teacher checks, **Approve announcement**, then **Save teacher approval**. Approval is a browser workflow marker, not a secure server approval.
6. **Prepare simulated delivery → Queue simulated calls → Open parent phone simulator**. Choose a parent, **Answer**, press Play and **1 Acknowledge**. Answering alone must still show a pending response. Try **2 Repeat**, **3 Request callback**, **End without acknowledging**, **Simulate no answer** or **Simulate call failure** on other calls.
7. Open **Overview**. Counts/rates use this browser’s recorded actions with the displayed denominators. Refresh and verify the saved result remains. No pilot improvements or live-provider activity are invented.
8. Test at mobile width. Confirm every navigation screen loads, native audio works and the reset dialog supports keyboard/Escape. Check `/pilot` and `/api/backend/classrooms` return 404.

Narration: [DEMO_PITCH_3_MIN.md](DEMO_PITCH_3_MIN.md). The 30 November submission package now includes a locally prepared 120.04-second captioned preview recording; no YouTube upload is claimed. See [SUBMISSION_AUDIT.md](SUBMISSION_AUDIT.md).

## Local production verification

Requires Node 24 and npm; Playwright Chromium must be installed for browser tests.

```sh
npm ci --prefix frontend
npm run test --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
npm run build:preview --prefix frontend
npm exec --prefix frontend -- playwright install chromium
npm run test:preview:e2e --prefix frontend
```

The preview E2E configuration starts the built standalone server at `127.0.0.1:3100` automatically, strips backend/provider environment settings, runs browser tests, then stops its server. Port 3100 must be free. It does not touch Docker or the user’s database. To explore manually after the preview build: `node frontend/scripts/serve-preview.mjs`, then open `http://127.0.0.1:3100`. Stop with Ctrl+C.

## Boundaries and limitations

- Preview and backend builds are explicit alternatives. `npm run build` retains normal backend behavior; `npm run build:preview` embeds the preview flag in both server and browser bundles. There is no automatic API-failure fallback and no new public backend Host allowlist.
- `/pilot`, backend proxy and Twilio proxy return 404 in the preview build, even if credentials exist in the environment. All simulated events stay local. No live calls or provider requests can be enabled through preview controls.
- Browser storage is editable, removable, quota-limited and unsuitable for sensitive data, authentication or production approvals. Use one browser tab for recording. Multiple devices/incognito windows do not share records; clearing storage removes them. The UI reports blocked/full/corrupt storage instead of claiming successful writes or silently resetting.
- Preview limits: 30 classrooms, 100 parents, 100 announcements, 500 deliveries and 100 events per delivery. Retrying no-answer/failed calls is limited to three attempts; repeats to ten per attempt. The preview is not a durable queue and must be open for polling to advance calls.
- Only the unchanged provided sample has complete predefined English/Hindi/Kannada translations and bundled call audio. Arbitrary text needs manual details/translations; a compatible browser voice is an optional listening preview, never a stored call asset. Live translation, extraction and speech generation remain unavailable here.
- Checks are deliberately limited: exact sample/date/time/reference checks plus supported digit comparison and manual confirmations. This browser model does not claim parity with the backend extraction/security engine.
- Analytics describe local preview interactions. Historical fixtures/live modes remain empty and rates without data are null. They do not demonstrate carrier connectivity, deployment persistence, school adoption or production authentication.
- Static sample WAVs are public fictional CC0 assets. Backend private/generated audio and real contact data are not copied. Original asset/source license: `frontend/public/preview-audio/LICENSE.md` and `backend/assets/demo-audio/LICENSE.md`.

## Deployment status

The owner deployed [audire.vercel.app](https://audire.vercel.app/). On **29 November 2026**, independent HTTP probes and the existing preview Playwright suite against that HTTPS origin passed: **4 tests in 25.4s**, 0 failures/skips. Verified Start Demo, native English/Hindi/Kannada WAV playback, teacher review/approval, simulated repeat/acknowledgement/callback/no-answer, locally derived analytics, refresh persistence, roster/draft persistence, mobile routes, keyboard reset and blocked-storage feedback. The complete judge flow made no `/api/` requests. `/pilot`, backend reads/writes and the Twilio proxy returned 404 as intended. No Vercel login was required to access the tested public pages.

This verifies the public frontend-only experience at that time, not the Vercel account settings, production backend, real-phone calls, live AI providers, device-level Wispr dictation or a recorded video. Test data stayed in isolated test-browser storage. See QA_REPORT.md and PROGRESS.md for commands and evidence.
