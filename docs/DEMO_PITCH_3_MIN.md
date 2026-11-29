# AUDIRE — three-minute website demo pitch

**Tagline:** A sent message is not necessarily a received message.

**Format:** One presenter, screen recording and short audio excerpts. Target duration: **3:00**, subject to rehearsal. Timings include clicks and pauses; do not read the screen directions aloud. This script targets the **frontend-only browser preview** configured for Vercel. Fictional data and responses stay in this browser; it does not demonstrate the PostgreSQL backend, real calls or live AI. No recording or cloud deployment is claimed by this file.

## 0:00–0:20 · The problem

*Screen: Welcome page. Hold on the product name and communication journey.*

> A school sends a notice. One parent misses it in a busy chat. Another struggles with the language. The teacher still does not know who understood it. AUDIRE starts with a simple idea: a sent message is not necessarily a received message.

## 0:20–0:40 · The promise

*Screen: Point to the workflow, then choose Start Demo.*

> AUDIRE is a voice-first communication platform for Indian schools. Teachers prepare notices, verify details and review parents’ preferred languages. Parents acknowledge or request a callback. Today’s browser-only preview uses fictional contacts and local records. No backend or live calls are connected.

## 0:40–1:05 · A teacher’s announcement

*Screen: Open sample in studio. Show the text editor and selected classroom/audience. Keep the exact sample unchanged for bundled language/audio support.*

> In the announcement studio, teachers dictate into this normal text field using the external Wispr Flow app, or type and paste. I’m using the provided meeting notice. I check the classroom and recipients, save the draft and process the announcement.

## 1:05–1:30 · Review before approval

*Screen: Verification. Point to date, time, venue, critical numbers and actual provider label. Avoid changing facts unless rehearsed.*

> The preview opens predefined details for this exact sample and makes dates, times and important numbers visible for review. New text needs manual details here; no AI service runs. The teacher remains responsible for checking the original notice. Unresolved critical errors block approval, and edits require renewed review.

## 1:30–1:55 · Language and audio

*Screen: Switch English → Hindi → Kannada. Play one 3–4-second audio excerpt; pause it before speaking again. Confirm the required language reviews after genuinely reviewing them.*

> I can inspect English, Hindi and Kannada versions and listen before approving. This exact sample uses predefined translations and bundled synthetic audio, clearly labelled. New announcements need manual translations here. Optional provider adapters belong to the separate backend application. After reviewing the required languages, I confirm the teacher checks and approve this revision.

## 1:55–2:25 · Acknowledgement is an action

*Screen: Prepare simulated delivery → Queue simulated calls → parent phone simulator. Select a ringing parent, Answer, play a brief excerpt and press 1. Show the saved result.*

> Approval does not send anything automatically. I explicitly queue simulated calls, choose a fictional parent, and answer. Notice that answered still means acknowledgement is pending. Pressing one saves an explicit acknowledgement. Two repeats the message; three requests a callback. These actions save explicit preview events in this browser, and the dashboard reads those same records.

## 2:25–2:45 · The teacher’s follow-up

*Screen: Overview. Select Simulated calls and this announcement. Allow polling to update; point to the actual acknowledgement and unresolved-recipient counts.*

> Back on the dashboard, I can see saved acknowledgements, unresolved recipients and callback requests. Call answers and acknowledgements remain separate, and every rate shows its denominator. Teachers can see where follow-up is needed, instead of assuming that sending a notice completed the communication.

## 2:45–3:00 · Close

*Screen: Hold on the dashboard or return to the product name.*

> AUDIRE combines voice-first writing, multilingual preparation and explicit parent responses. This keyless preview demonstrates the experience; the separate backend and real telephony are not connected here. Our goal: follow a message through to acknowledgement. AUDIRE—listen, understand, connect.

## Before recording

For the separate Docker application, narrate the actual provider label and PostgreSQL-backed events only when recording that application. Do not use those claims over the frontend-only preview. Vercel instructions are in [VERCEL_PREVIEW.md](VERCEL_PREVIEW.md).

- Rehearse against the actual running application. Aim for roughly 135–145 spoken words per minute, with the remaining time reserved for clicks/audio; trim pauses or use a slower pace after timing a real rehearsal.
- Start with an editable guide sample, not an already dispatched notice. Start Demo can resume unfinished work, so inspect its saved status first. Keep another completed walkthrough available for troubleshooting without deleting existing data.
- Fully review the exact source, translations and audio before filming; short video excerpts do not replace teacher review. Only confirm checks you have actually performed. Missing compatible browser voices are acceptable because bundled WAVs are available for the exact sample.
- Check all required language reviews and the final approval path. Keep the preferred parent selection and target announcement identifiable. Queue simulated calls near the phone segment. Browser-preview calls remain pending until you interact; there is no background telephone worker or carrier timeout.
- Use actual displayed counts. Do not promise a fixed percentage, number of acknowledged parents or response-time improvement. Do not present seeded history as a pilot outcome.
- Keep the simulation/source labels visible. Do not call bundled audio live Sarvam output, describe local parsing as Gemini, claim four handsets received calls, or say Vercel deployment is working without verifying those facts.
- Do not show .env, tokens, provider-console credentials or real phone numbers in the recording. No video or audio recording is supplied by this document.

## If a click takes longer than planned

Pause narration while the operation completes and shorten the next screen hold. Rehearse rather than hiding a failed request behind a success claim. The script is a three-minute target, not a measured recording. Vercel-specific blockers and the checks performed for this document are in [DEMO_PITCH_REPORT.md](DEMO_PITCH_REPORT.md).
