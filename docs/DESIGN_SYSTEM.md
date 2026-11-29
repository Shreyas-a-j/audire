# AUDIRE interface system — Phase 7

## Direction

A school communication workspace should feel like a well-kept teacher’s notebook: warm paper, quiet ink, clear labels, and deliberate actions. The studio is the primary task; statistics support it rather than dominate it. There are no invented growth trends, AI-generated charts, microphone recordings, or live-call animations.

`frontend/app/tokens.css` is the token source. `globals.css` imports the token, primitive, workspace, screen, welcome and responsive stylesheets in cascade order. Each stylesheet owns a focused part of the interface. Fonts use local system sans-serif for controls and Georgia for editorial headings and announcement text, with no runtime font download.

| Token group | Purpose |
| --- | --- |
| Paper / surface | `--paper`, `--paper-side`, `--paper-deep`, `--surface` establish a warm light-only theme |
| Text | `--ink`, `--ink-muted`, body/display font families |
| Accent | `--forest`, `--forest-dark`, `--on-forest`, `--sage`, `--focus` |
| Semantic state | Warning and danger foreground/background pairs; acknowledgement uses forest, answered uses blue |
| Structure | Border/input colors, 4px-based spacing scale, 5px/8px component radii, restrained shadows |
| Motion | 140ms feedback and 200ms entrances; reduced motion removes nonessential motion |

## Shared components

`components/ui/primitives.tsx` owns Button/ButtonLink, Input, Select, labelled Field, Notice, StatusBadge, PreviewLabel, EmptyState, Dialog, PageHeading, Panel, Skeleton and PageSkeleton. `app-shell.tsx` owns the desktop/mobile navigation, skip link, teacher profile, notification dialog and dictation help. Inline action notifications use a polite status region and an explicit dismiss button.

Native `<dialog>` supplies modal focus containment and Escape behavior; opening remembers focus and closing restores it. Checkboxes, radio buttons, selects, textarea and buttons remain native keyboard controls. The editor accepts normal input/composition/paste events and external dictation; no key sequence or microphone permission is intercepted.

`verification-parts.tsx` provides event fields, an absolute date/time summary in IST, original text, language preparation and honest audio-source labels. Teacher approval is a separate confirmation dialog and cannot enable dispatch.

## Navigation

| Route | Screen |
| --- | --- |
| `/` | Welcome and demonstration teacher entry |
| `/dashboard` | Defined persisted analytics by source/notice, accessible classroom/language breakdowns, guided demo entry and recent notices |
| `/demo?id=...` | Saved sample guide with explicit steps and direct links to the existing workflow |
| `/studio` | Announcement composition, audience, priority, save/process controls |
| `/verification` | Event/number/date checks, language comparison, demo approval |
| `/classrooms` | Persistent classroom search/filter, create/edit/archive, enrolled-parent dialogs and compose-for-class links |
| `/parents` | Persistent parent directory, create/edit, language, consent and classroom assignments |
| `/history` | Persistent announcement history with status/archive filters, duplicate, cancel and archive actions |
| `/deliveries` | Persisted dispatch controls, polling progress, filtering, separate call/response columns, attempts/events and bounded retry |
| `/simulator` | Explicitly labelled fictional parent phone, language selection, actual stored audio and backend keypad events |
| `/settings` | Browser display preferences, integration status and demonstration-session context |

The desktop sidebar becomes a modal navigation menu on smaller screens. Tables become labelled record rows on mobile. Layouts use `minmax(0, 1fr)` and wrap controls; long content wraps within its column. Inputs use a minimum 16px font on mobile to avoid focus zoom. Loading skeletons and route error/not-found screens are part of the application.

## Data and integration boundaries

- `lib/server.ts` fetches `/api/v1/demo/summary`, `/healthz`, `/readyz` and the current demo session server-side using `BACKEND_URL`. It validates the summary shape and does not replace unavailable backend numbers with fixtures.
- Browser reads and writes use `lib/api-client.ts` against the same-origin `/api/backend/*` proxy. The proxy forwards only the demo cookie, rejects cross-origin mutations, restricts the exposed API surface and preserves upstream errors/request IDs.
- `lib/demo-data.ts` now supplies language labels, the judge’s sample text, authored translation previews and retired Phase 2 fixture exports used by the legacy unit tests. Live roster, draft, history and delivery data come from the API; preview banners identify anything that is not a database record.
- `lib/workflow.ts` contains persistent draft validation, server-backed eligibility and IST date/time helpers. `workspace-provider.tsx` owns API-loaded classrooms/parents/announcements, the active announcement, tab state, notifications and display preferences. Local storage stores only display preferences and an optional active-announcement identifier; it is never approval authority.
- Save/Process/Review/Approve persist through the API. Editing is held in the tab until one of those actions; leaving with unsaved changes has a warning. Every draft/audience/priority/language edit requires the current revision and clears review. Editing event details clears review checks. A stale revision surfaces a conflict instead of overwriting a newer record.
- “Process” saves the draft and invokes structured extraction. Review displays actual provider mode, creation-time IST reference, initially missing facts and deterministic checks. Teachers can edit all suggested fields and save to recalculate checks. Unresolved failed checks block approval. Local parsing supports limited English formats. `language-preparation.tsx` retrieves revision-pinned language records, edits text, shows provider/reference/critical checks, plays private WAVs and offers matching browser voices.
- Dates and times are confirmed as absolute school-local values and displayed in Asia/Kolkata. Inputs reject invalid calendar dates and time values before approval, and the server validates them again.
- Answered is a call state. Acknowledged and callback requested are response states. The UI displays both independently; no answer event implies acknowledgement.
- Classroom/parent create-edit, enrollment, consent and draft/approval persistence are enabled. Sarvam translation/back-translation/audio controls require configured credentials; exact pre-translated samples and bundled audio work keylessly. Arbitrary notices require manual translation without a provider. Simulation dispatch, retry and response events are persistent; the optional live adapter remains unverified and has no activation control in this demonstration interface. No client credentials or unsupported Wispr Flow API are introduced.

## Accessibility and verification

Use visible focus outlines, semantic landmarks/headings, explicitly labelled native fields and non-color status text. Source/editor text uses the chosen language; translated text and English back-translations have separate language attributes for assistive technology. Honor system reduced motion and the optional browser preference. Keep notifications in normal document flow so they do not cover controls. Native dialog containment and route-heading focus support keyboard navigation.

Run `npm ci --prefix frontend`, `npm run test --prefix frontend`, `npm run typecheck --prefix frontend`, and `npm run build --prefix frontend`. Exercise demo entry, classroom create/edit/archive, parent create/edit with consent filtering, sample/custom draft save and reopen, process → manual review → approve, revision-conflict handling, empty filters, mobile navigation and focus restoration. Run `./scripts/test.sh`, `docker compose up --build -d --wait`, `./scripts/smoke.sh` and `./scripts/check_persistence.sh` to verify persistence, proxy and container behavior.


## Phase 5 language and audio interaction

The verification screen keeps its existing hierarchy. A language selector marks required versus optional recipient languages. Text editing clears readiness until Save or Confirm; source copies and approved versions are read-only. Provenance labels distinguish predefined translations, manual text, actual Sarvam responses, authored sample references and actual live back-translations. A native details disclosure exposes normalized expected/actual values. Critical failures block language confirmation and final approval; coverage/unavailable-back-translation warnings still require explicit teacher review.

Native `<audio controls>` exposes stored WAVs with transcript fields and measured duration. The bundled synthetic sample is labelled CC0/eSpeak NG, not live Sarvam. Browser speech has separate Listen/Stop controls and reports the actual compatible voice or its absence. Changing language/text or leaving the screen cancels browser playback. Unsaved translations hide obsolete stored audio. The component reports readiness back to final approval; server checks remain authoritative. Provider requests show an indeterminate busy status and preserve saved records on failure.


## Phase 6 phone and delivery interactions

The simulator extends the existing paper/forest design, with a contained phone panel rather than an animated mock call. An approved-notice selector and demonstration-parent selector choose actual deliveries; selecting a parent uses its delivery ID so different notices cannot collide. The transcript uses the saved recipient language and audio is labelled with its actual source. Answer/Decline are enabled only for an active ringing attempt; Listen is a native WAV player after answer. Keys 1/2/3 persist explicit acknowledgement/repeat/callback events. Keyboard shortcuts are scoped to the focused phone region and do not intercept the rest of the workspace. Native audio retains keyboard controls. End explicitly says it does not acknowledge; declining does not revoke consent.

No screen changes status optimistically. Busy controls prevent duplicate actions, backend ignored-event reasons explain races, and two-second polling refreshes saved results. Delivery progress uses readable status labels and eight compact statistics; callbacks, answered-unacknowledged and acknowledged remain distinct. Error notices retain the last saved snapshot. The delivery details dialog exposes attempt history and accepted/ignored event evidence; retry is server bounded. A link after approval opens explicit dispatch controls, then the simulator. All live controls remain absent from the demo phone workflow.

Check the simulator at narrow and desktop widths, keyboard 1/2/3, native playback, refresh persistence, empty queues, ignored/stale actions, and dashboard polling. For the exact judge sample all three languages have offline audio. Arbitrary notices need manually prepared translations and stored provider audio before dispatch; browser voice preview is not a stored call asset.


## Phase 7 presentation and audit findings

The paper/forest identity, editorial heading font, native fields, cards and modal primitives are retained. Welcome explains teacher dictation, teacher verification, multilingual phone preparation and parent keypad acknowledgement. Primary **Start Demo** loads/resumes an unapproved sample; **Teacher dashboard** remains separate. The guide uses a numbered sequence, saved status and a primary action for the saved stage; no progress completion is invented.

The screen audit covered welcome, overview, studio, verification, classrooms, parents, history, delivery tracker, phone and settings. Changes address stale Phase 2 copy/phase labels, repeated dashboard counts, mixed activity sources, missing tracker filters/timestamps, tiny settings text, a missing section gap, truncated narrow-screen profile fields and async-dialog focus loss. Existing roster/history components already supplied labelled fields, loading, empty/error states, modal actions and responsive rows; they were retained. The tracker keeps call and response columns and makes all source labels explicit. Simulated phone headers distinguish incoming, connected and ended states.

All metrics disclose denominators and no-data rates. Use visible numeric labels alongside decorative bars; color is never the only encoding. Do not introduce unsupported improvement/pilot claims. Search/row filters and summary scopes are explained where they differ. Provider statuses say configured/unverified, demonstration or unavailable; external Wispr setup is not misrepresented as detected. Source-check details use progressive disclosure while failed checks remain visible. CSV exports preserve the filter source and neutralize spreadsheet formulas.

When opening an async delivery detail, keep its trigger focusable while fetching, reject repeated activation and disable other row requests. Native dialog Escape/Tab containment and trigger restoration must remain usable. At narrow widths profile fields stack, controls wrap and readable metadata replaces 9px provider descriptions. Test all screens at narrow and desktop widths, keyboard entry/keypad/dialogs, no-data live analytics, filtered history and the full saved sample workflow.

## Frontend-only preview labels

The separately requested Vercel build preserves existing screens/tokens/navigation, adding a normal-flow **Browser-only preview** banner and native reset dialog. It explicitly says fictional records are saved only in this browser and no backend, live AI or real calls exist. Storage/status/approval messages use `previewCopy` only in that build; normal backend messages and security remain unchanged. Settings identifies backend/database as **Not used**, exposes no secrets and describes exact-sample/manual processing. The extraction provider label is **Browser preview · predefined sample / manual**; authored translations/references and bundled WAVs keep provenance labels. Every data control delegates to the isolated browser store; failed writes are errors, never successful toasts. A build-mode switch is deliberately absent from the public UI.

`npm run test:preview:e2e --prefix frontend` tests the already-built preview on an isolated standalone server at port 3100, including all nine narrow-screen routes, keyboard dialog focus, multilingual audio, approval, phone keypad events and locally derived analytics. Normal Docker/browser QA remains a separate regression suite. See `VERCEL_PREVIEW.md` for build commands and limitations. Preview browser storage must never be interpreted as production consent or approval evidence.
