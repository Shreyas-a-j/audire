# AUDIRE pitch deck source

Submission edition: 30 November 2026. This text is the content source for `output/pdf/AUDIRE_Pitch_Deck.pdf`. All market figures describe the education system, not AUDIRE customers. All launch numbers are proposed targets, not signed pilots.

## 1. AUDIRE

A sent message is not necessarily a received message.

Voice-first school communication with reviewed multilingual notices and explicit parent acknowledgement.

Working prototype for Indian school teachers, administrators and parents.

Public browser preview: https://audire.vercel.app/
Code and keyless Docker application: https://github.com/Shreyas-a-j/audire

## 2. The problem: sending leaves a follow-up gap

Teachers repeat notices across chats, languages and phone calls, then chase replies.
Parents can miss a written notice, prefer another language or need a callback at a better time.
School administrators need to know which families still require follow-up.

AUDIRE makes the notice, teacher review and parent response part of one workflow. An answered call remains unacknowledged until the parent explicitly responds. These are product hypotheses addressed by the prototype; no school pilot improvement is claimed.

## 3. The solution: a teacher stays in control

1. Compose: dictate into a normal text field with the external Wispr Flow app, or type/paste. Choose classrooms and consented recipients.
2. Verify: inspect absolute IST dates, venue, numbers and missing facts. Review English, Hindi and Kannada text and available audio.
3. Approve: confirm the current revision. Edits invalidate approval. Approval alone never creates calls.
4. Follow up: explicitly queue simulated calls. Key 1 acknowledges, key 2 repeats and key 3 requests a callback. The dashboard keeps answers and acknowledgements separate.

The public preview stores fictional interactions in each browser. The Docker version persists drafts, approvals, jobs, attempts and responses in PostgreSQL. Neither demonstration proves real carrier calling.

## 4. The users and the opportunity

Daily users: classroom teachers and school office staff. Likely buyers: principals and school administrators. Beneficiaries: parents who prefer listening in a familiar language.

Proposed first niche: school communities in Karnataka using Kannada, English and Hindi. Language and follow-up needs should be tested in discovery interviews.

India's school system in UDISE+ 2025-26 covers approximately 14.67 lakh schools, 1.03 crore teachers and 24.72 crore students. This is context for potential reach, not a serviceable-market calculation or a unique-parent count.

Illustrative expansion scenario: 100 schools x 20 teacher seats = 2,000 teacher seats. This is a planning assumption, not current adoption or a forecast.

Source: PIB Research, "Beyond the Numbers: Decoding India's School Education Progress", 17 August 2026, UDISE+ 2025-26. https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=159575&lang=2&reg=48

## 5. What the prototype demonstrates today

Working Docker application: classroom/parent management, consent filtering, persistent drafts and history, limited deterministic extraction, editable verification and revision approval.

Multilingual preparation: exact authored samples and synthetic CC0 audio in English, Hindi and Kannada. Arbitrary new text requires a live provider or manual translation; sample material is never labelled live AI output.

Phone workflow: persistent simulated call attempts and explicit keypad responses, with stored acknowledgement analytics. Fictional contacts have no dialable phone numbers.

Public link: a separate frontend-only walkthrough with browser-local records and clearly labelled sample processing/audio. It needs no backend or API keys.

Boundaries: real calls, production authentication, real-school adoption and improved outcomes remain unverified. The prototype is complete enough to demonstrate the interaction, not a production school system.

## 6. Dependencies, cost and continuity

Wispr Flow: external dictation into ordinary fields. No Wispr API integration. If unavailable, teachers type or paste.
Gemini: optional structured extraction adapter in the backend. Missing keys or failures use limited deterministic parsing and explicit manual review.
Sarvam AI: optional translation, back-translation and speech adapters in the backend. Without it, exact samples and manual translations remain available. Arbitrary call audio is unavailable until a supported speech provider is configured.
Twilio: optional, unverified live adapter. Activation requires onboarding, credentials, approved callbacks, allowlisted consented contacts and quiet hours. The working simulator remains the fallback; it never places a real call.
Hosting: Vercel serves the browser preview. Docker runs Next.js, FastAPI, PostgreSQL and a persistent queue worker for the full local prototype.

Cost control: prepare one version per revision/language, cache generated audio, bound attempts and cap school spending before enabling live use. If provider costs rise or services fail, pause real dispatch, retain drafts/manual review and expose the missing capability. No current provider price or successful live integration is claimed.

## 7. Launch plan: first users before broad rollout

First month: approach local principals and teacher communities. Target 10 discovery interviews and recruit 3 design-partner schools with 5 teachers each. These are proposed targets; no school has been claimed as signed.

Supervised pilot: begin with fictional notices, then a small consented real-contact pilot only after authentication, privacy/retention controls and telecom onboarding. Measure correction frequency, teacher preparation time, acknowledgement rate and unresolved follow-ups with explicit denominators.

Next 60 days: use measured feedback and teacher referrals to reach neighbouring schools and regional school associations. Add languages only after fluent review and usable audio.

Commercial hypothesis: a school subscription with transparent, capped voice usage. Validate willingness to pay and per-notice cost before setting prices or expanding.

## 8. Finale priorities and invitation

The prototype already demonstrates the key loop: compose, review, approve, simulate, acknowledge and follow up.

Before a full product: production identity and roles, stronger tenant/privacy operations, retention policies, verified Indian telephony onboarding, a consented real-phone trial and fluent language/audio evaluation.

Seeking 3 school design partners to test the workflow and discover where teachers spend time on follow-up. This is an invitation, not existing traction.

Try the public preview: https://audire.vercel.app/
Run the persistent prototype: https://github.com/Shreyas-a-j/audire
`docker compose up --build` then open `http://localhost:3000`

Real calls and live AI are unverified; the keyless sample workflow works without them. No adoption, cost saving or pilot improvement percentage is claimed.
