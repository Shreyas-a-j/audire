# AUDIRE — three-minute website demo pitch

**Tagline:** A sent message is not necessarily a received message.

**Format:** One presenter, screen recording and short audio excerpts. Target duration: **3:00**, subject to rehearsal. Timings include clicks and pauses; do not read the screen directions aloud. This script demonstrates the **browser phone simulator**, not verified real calls or a completed Vercel deployment.

## 0:00–0:20 · The problem

*Screen: Welcome page. Hold on the product name and communication journey.*

> A school sends an important notice. One parent misses it in a busy chat. Another struggles with the language. The teacher has sent the message, but still does not know who understood it. AUDIRE starts with a simple idea: a sent message is not necessarily a received message.

## 0:20–0:40 · The promise

*Screen: Point to the workflow, then choose Start Demo.*

> AUDIRE is a voice-first communication platform for Indian schools. Teachers prepare a notice, verify its details, and review versions in parents’ preferred languages. Parents can then acknowledge or request a callback. Today, I’m demonstrating that workflow with fictional contacts and a phone simulator backed by persistent application records.

## 0:40–1:05 · A teacher’s announcement

*Screen: Open sample in studio. Show the text editor and selected classroom/audience. Keep the exact sample unchanged for bundled language/audio support.*

> Here is the announcement studio. Teachers can dictate into this normal text field using the external Wispr Flow app, or simply type and paste. For this walkthrough, I’m using the provided meeting notice. I check the classroom and recipients, save the draft, and process the announcement.

## 1:05–1:30 · Review before approval

*Screen: Verification. Point to date, time, venue, critical numbers and actual provider label. Avoid changing facts unless rehearsed.*

> AUDIRE extracts the event details and makes dates, times and important numbers visible for review. This demo uses a limited local parser, so missing information stays visible for correction. The teacher remains responsible for checking the original notice. Unresolved critical errors block approval, and edits require renewed review.

## 1:30–1:55 · Language and audio

*Screen: Switch English → Hindi → Kannada. Play one 3–4-second audio excerpt; pause it before speaking again. Confirm the required language reviews after genuinely reviewing them.*

> I can inspect English, Hindi and Kannada versions and listen before approving. This exact sample uses predefined translations and bundled synthetic audio, clearly labelled. New announcements can use optional live providers or manual translation. After reviewing the required languages, I confirm the teacher checks and approve this revision.

## 1:55–2:25 · Acknowledgement is an action

*Screen: Prepare simulated delivery → Queue simulated calls → parent phone simulator. Select a ringing parent, Answer, play a brief excerpt and press 1. Show the saved result.*

> Approval does not send anything automatically. I explicitly queue simulated calls, choose a fictional parent, and answer. Notice that answered still means acknowledgement is pending. Pressing one saves an explicit acknowledgement. Two repeats the message; three requests a callback. These actions create backend events, rather than just changing an animation on screen.

## 2:25–2:45 · The teacher’s follow-up

*Screen: Overview. Select Simulated calls and this announcement. Allow polling to update; point to the actual acknowledgement and unresolved-recipient counts.*

> Back on the dashboard, I can see saved acknowledgements, unresolved recipients and callback requests. Call answers and acknowledgements remain separate, and every rate shows its denominator. Teachers can see where follow-up is needed, instead of assuming that sending a notice completed the communication.

## 2:45–3:00 · Close

*Screen: Hold on the dashboard or return to the product name.*

> AUDIRE combines voice-first writing, multilingual preparation and explicit parent responses. The keyless demo works today; real telephony remains separately gated and unverified. Our goal is clear: help schools follow a message through to acknowledgement. AUDIRE—listen, understand, connect.

## Before recording

- Rehearse against the actual running application. Aim for roughly 135–145 spoken words per minute, with the remaining time reserved for clicks/audio; trim pauses or use a slower pace after timing a real rehearsal.
- Start with an editable guide sample, not an already dispatched notice. Start Demo can resume unfinished work, so inspect its saved status first. Keep another completed walkthrough available for troubleshooting without deleting existing data.
- Fully review the exact source, translations and audio before filming; short video excerpts do not replace teacher review. Only confirm checks you have actually performed. Missing compatible browser voices are acceptable because bundled WAVs are available for the exact sample.
- Check all required language reviews and the final approval path. Keep the preferred parent selection and target announcement identifiable. Queue the calls near the phone segment so a simulated ringing attempt does not time out while you narrate earlier sections.
- Use actual displayed counts. Do not promise a fixed percentage, number of acknowledged parents or response-time improvement. Do not present seeded history as a pilot outcome.
- Keep the simulation/source labels visible. Do not call bundled audio live Sarvam output, describe local parsing as Gemini, claim four handsets received calls, or say Vercel deployment is working without verifying those facts.
- Do not show .env, tokens, provider-console credentials or real phone numbers in the recording. No video or audio recording is supplied by this document.

## If a click takes longer than planned

Pause narration while the operation completes and shorten the next screen hold. Rehearse rather than hiding a failed request behind a success claim. The script is a three-minute target, not a measured recording. Vercel-specific blockers and the checks performed for this document are in [DEMO_PITCH_REPORT.md](DEMO_PITCH_REPORT.md).
