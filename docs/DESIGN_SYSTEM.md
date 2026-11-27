# AUDIRE interface system — Phase 2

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

`verification-parts.tsx` provides event fields, an absolute date/time summary in IST, original text, translated/back-translated comparison and an explicit pending audio preview. Teacher approval is a separate confirmation dialog and cannot enable dispatch.

## Navigation

| Route | Screen |
| --- | --- |
| `/` | Welcome and demonstration teacher entry |
| `/dashboard` | Backend demo communication statistics and recent announcements |
| `/studio` | Announcement composition, audience, priority, save/process controls |
| `/verification` | Event/number/date checks, language comparison, demo approval |
| `/classrooms` | Searchable classroom preview, roster dialogs, compose-for-class links |
| `/parents` | Parent directory preview, search/filter and profile dialogs |
| `/history` | Backend summary records and separately labelled browser draft/approval copies |
| `/deliveries` | Seven status examples, filtering and separate call/response columns |
| `/settings` | Browser preferences, integration status and local-data reset |

The desktop sidebar becomes a modal navigation menu on smaller screens. Tables become labelled record rows on mobile. Layouts use `minmax(0, 1fr)` and wrap controls; long content wraps within its column. Inputs use a minimum 16px font on mobile to avoid focus zoom. Loading skeletons and route error/not-found screens are part of the application.

## Data and integration boundaries

- `lib/server.ts` fetches `/api/v1/demo/summary`, `/healthz`, and `/readyz` server-side using `BACKEND_URL`. It validates the summary shape and does not replace unavailable backend numbers with fixtures.
- `lib/demo-data.ts` is the only source of temporary roster, delivery, judge’s sample, translation and back-translation fixtures. Preview banners identify their scope; they are not database records or live results.
- `lib/workflow.ts` contains draft/review validation and storage restoration. `workspace-provider.tsx` manages tab state, explicit browser persistence and notifications. The storage key is `audire:phase2:workspace`; this is a demo convenience, not authenticated or production storage.
- Save/Process/Approval/Save preferences explicitly persist local state. Editing is held in the tab until one of those actions; leaving with unsaved changes has a warning. Every draft/audience/priority/language edit increments revision and clears review. Editing event details clears review checks. Reloading always requires renewed confirmation, even when a local approval copy exists.
- “Process” prepares an authored review for the exact unchanged English sample. Custom text opens blank manual detail fields. No custom translation, extraction, back-translation or audio is fabricated.
- Dates and times are confirmed as absolute school-local values and displayed in Asia/Kolkata. Inputs reject invalid calendar dates and time values before demo approval.
- Answered is a call state. Acknowledged and callback requested are response states. The UI displays both independently; no answer event implies acknowledgement.
- Add/edit roster actions, audio preview, real retry/callback and external-provider actions are disabled with visible pending labels. No client credentials or unsupported Wispr Flow API are introduced.

## Accessibility and verification

Use visible focus outlines, semantic landmarks/headings, explicitly labelled native fields and non-color status text. Source/editor text uses the chosen language; translated text and English back-translations have separate language attributes for assistive technology. Honor system reduced motion and the optional browser preference. Keep notifications in normal document flow so they do not cover controls. Native dialog containment and route-heading focus support keyboard navigation.

Run `npm ci --prefix frontend`, `npm run test --prefix frontend`, `npm run typecheck --prefix frontend`, and `npm run build --prefix frontend`. Exercise sample → process → confirm → approve → history, custom-text manual review, edit invalidation, storage failure/recovery, empty filters, mobile navigation, and focus restoration. Run the existing Compose startup and smoke checks to verify the Phase 1 foundation remains available.
