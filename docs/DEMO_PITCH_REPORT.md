# AUDIRE pitch preparation report

Prepared **29 November 2026**. Requested deliverable: a three-minute website-demo pitch in Markdown, with a report. No application behavior, infrastructure configuration, credentials or deployment was changed.

## Delivered

[DEMO_PITCH_3_MIN.md](DEMO_PITCH_3_MIN.md) contains an eight-segment narration targeting 00:00–03:00, matched screen actions, short audio holds, recording preparation and claim boundaries. It covers the problem, teacher studio/external Wispr Flow, extraction/review, English/Hindi/Kannada, explicit approval, simulated calls/keypad acknowledgement and persisted teacher follow-up.

The script uses the existing keyless website demonstration rather than the separate real-phone pilot. It labels local extraction, predefined translations and bundled synthetic audio accurately. It does not claim live account connectivity, a successful physical four-phone test, production authentication, measured pilot improvements or a recorded video. The narration contains **370 whitespace-counted words**. At 140 words/minute this is approximately 2:39 of speech, leaving about 21 seconds for pauses, audio excerpts and clicks. Duration is a rehearsal target, not an independently measured recording.

## Vercel readiness: interactive deployment blocked as currently configured

The frontend is a Next.js project under `frontend/`. Vercel supports configuring a monorepo root directory and deployment environment variables, but those settings alone do not port this Docker application. Current code inspection found:

| Item | Current state / required work |
| --- | --- |
| Frontend project root | Select `frontend`, Next.js framework, committed npm lockfile and normal Next.js build settings. This is configuration guidance, not a deployment performed here. |
| Host restriction | `frontend/lib/proxy-policy.ts` permits localhost/loopback only, and the application proxy enforces it before session/API calls. A Vercel domain will receive `403 local_demo_required`. A reviewed public-demo origin/host policy is needed; do not simply remove the security restriction or expose the private pilot. |
| Backend address | `BACKEND_URL` must reach the hosted FastAPI service from Vercel. Docker's `http://backend:8000` and a developer's localhost are not that hosted address. Keep this variable server-side. |
| Persistent services | Current Compose PostgreSQL, queue worker, startup migrations/seed and local audio volume are not provisioned by a frontend import. Provide/configure compatible backend/worker hosting, PostgreSQL and durable audio storage, or deliberately implement a separately labelled frontend-only walkthrough. The latter would not prove persistent calls/acknowledgements. |
| Public access boundary | Current password-free demo is deliberately local. Any public deployment needs a reviewed fictional-demo-only exposure boundary, protected backend access and appropriate abuse controls. Keep `/pilot`, real contacts, live settings and operator credentials private. Do not reuse the callback-only tunnel as the complete teacher API backend. |
| Deployment validation | After configuration/code adaptations, verify HTTPS cookies, same-origin writes, Start Demo, save/process/review/approve, ranged audio, worker progress, simulated keypad events and dashboard updates on the actual deployed URL. Preview and production hostnames need an intentional policy. |

**Deploying only the frontend may render the welcome page but will not establish a working interactive demo.** A successful Vercel build is not proof that Start Demo, audio, delivery jobs or acknowledgements work. No live deployment URL, deployment build or deployed end-to-end result was obtained during this documentation task.

Sources checked: [Vercel monorepos](https://vercel.com/docs/monorepos), [build/root-directory configuration](https://vercel.com/docs/builds/configure-a-build), [environment variables](https://vercel.com/docs/environment-variables). Repository-specific findings come from inspecting the actual proxy policy, route handler, server fetches, configuration and runtime documentation. No broad claim that Vercel cannot run Python is made; this repository's multi-service persistent topology has not been adapted/deployed there.

## Checks for this documentation change

- Read current progress, demo instructions, proxy policy/handler and frontend configuration.
- Check narration length and ordered time markers against the three-minute target.
- Validate the new Markdown files' local links and `git diff --check`.
- No runtime tests, build or browser workflow was rerun: application code was unchanged. Most recently recorded prototype evidence is 140 backend tests, 35 frontend tests, seven browser tests plus one post-recreation test; these are prior-run results, not new execution claims.

## Recommended recording path

Use the already verified local Docker demonstration to record the three-minute pitch now. For a shareable interactive Vercel URL, complete the public-demo hosting/security work and deployed checks before including that URL in the submission. Narrate the workflow you actually show; do not imply a successful cloud deployment or live phone run in advance.
