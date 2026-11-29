# Four consenting phones — real Twilio prototype

This is a local operator prototype, not production school onboarding. The existing fictional demonstration remains available at `/`; the separate live trial is **http://localhost:3000/pilot**. Four phone owners have agreed to test calls. Do not enter real student names; participant labels are generated. No real calls were placed during implementation/tests.

## 1. Establish the Twilio account path first

Use your own current Twilio Account SID/auth token; never reuse revoked historical keys. In Twilio Voice, verify all four destinations. A trial allows calls only to verified recipients and is country restricted. Confirm your sign-up country/voice geographic permissions permit these destinations, the trial has not expired and sufficient voice minutes remain. Consent and Twilio verification are separate requirements.

Twilio's current India guidelines require a **non-Indian caller number for outbound calls to +91 destinations**. A random Indian mobile number is not a valid From value. Use the Voice trial caller configuration actually provided by your account. New trial numbers can vary by product/recipient; AUDIRE currently uses one configured From number. If your account requires different caller numbers per destination, or rejects custom call URLs, this adapter/account combination needs adjustment or an account upgrade—not a secret-key workaround.

Current trial documentation supports custom Gather/Play with limits, but also restricts call creation parameters. Before the recorded run, confirm in your own console that the account can invoke your custom HTTPS TwiML webhook and play external audio. Trial announcements, quotas, account restrictions, carrier delivery and DTMF behavior are controlled by Twilio/carriers and have not been verified with a real account here. Do not pay for an upgrade assuming it guarantees Indian reachability; first check your console/provider eligibility.

Sources inspected 29 November 2026: [Twilio trial rules](https://www.twilio.com/docs/usage/trials), [Voice trial/custom TwiML reference](https://www.twilio.com/docs/usage/trials/try-out-voice), [India Voice guidelines](https://www.twilio.com/en-us/guidelines/in/voice).

## 2. Configure private local settings

Copy `.env.example` to the ignored `.env` (do not overwrite a file containing your own settings). Keep it private, e.g. `chmod 600 .env`. Generate the separate operator access token locally:

```sh
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Paste that generated token into `PILOT_ACCESS_TOKEN` in `.env`; it is not a provider key. Set these values deliberately, using the actual four E.164 destinations separated by commas:

```dotenv
PILOT_ENABLED=true
PILOT_ACCESS_TOKEN=<your-generated-operator-token>
DELIVERY_MAX_ATTEMPTS=1
TELEPHONY_PROVIDER=twilio
TWILIO_ACCOUNT_SID=<your-account-sid>
TWILIO_AUTH_TOKEN=<your-current-auth-token>
TWILIO_VOICE_NUMBER=<your-eligible-voice-caller-number>
LIVE_ALLOWED_NUMBERS=<phone-1>,<phone-2>,<phone-3>,<phone-4>
LIVE_CALLING_ENABLED=true
LIVE_ONBOARDING_CONFIRMED=true
PUBLIC_BASE_URL=<your-HTTPS-callback-origin>
```

The bracketed text is a placeholder, not a working value. Only affirm onboarding after account eligibility, all four owners' consent and trial verification are confirmed. Normal keyless startup still works with pilot disabled and no `.env`. Credentials alone never enable calls.

Gemini and Sarvam are optional for the exact bundled sample. For a new dictated notice, set `EXTRACTION_PROVIDER=gemini`/`GEMINI_API_KEY` for live extraction and `SARVAM_API_KEY` for live translations/back-translations/stored speech. The UI identifies the actual provider; Gemini failures can fall back locally. Without Sarvam, arbitrary language text needs manual editing and no arbitrary stored call audio is fabricated. Provider secrets stay server-side.

## 3. Expose callbacks only, through HTTPS

Start the stack with the optional callback-only gateway:

```sh
docker compose -f docker-compose.yml -f compose.live.yml up --build -d --wait
```

The operator interface remains localhost:3000. The gateway binds localhost:8080 and forwards only `/api/telephony/twilio/…`; all other paths return 404. Do **not** tunnel the teacher UI on port 3000. Callback forms remain signature/account/CallSid validated; media URLs are short-lived signed URLs. Gateway access/error logging is disabled and backend request access logging is disabled so signed query tokens are not written to normal access logs.

With an installed `cloudflared`, one temporary testing option is:

```sh
cloudflared tunnel --url http://localhost:8080
```

[Cloudflare Quick Tunnels documentation](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) describes installation and limitations. A Quick Tunnel does not require a Cloudflare account but has no uptime guarantee. Do not add interactive email authentication; Twilio is not an interactive browser. Keep its terminal running. Copy only the printed HTTPS origin (no trailing route/query) into `PUBLIC_BASE_URL`, then recreate backend/worker to reload settings:

```sh
docker compose -f docker-compose.yml -f compose.live.yml up -d --force-recreate backend worker
```

Quick Tunnel hostnames change on restart. Reconfigure/recreate before a new run; do not change the origin during active calls. ngrok or a stable HTTPS reverse proxy can serve the same callback-only gateway if already configured. No tunnel client is installed or started automatically by the application.

Verify that `https://<callback-origin>/` and `/api/backend/pilot/session` return 404 through the gateway. An unsigned Twilio callback must be rejected, not accepted. A 404 at the gateway root is expected. Public reachability does not prove account/carrier connectivity.

## 4. Prepare, review and call

1. Open **http://localhost:3000/pilot**. Enter your **pilot access token**, not Twilio credentials. This creates a separate non-demo pilot school/operator/classroom; public demo sessions cannot access it. The token is exchanged for a hashed, expiring HttpOnly local session. This is controlled prototype access, not production authentication.
2. Enter the same four phones and each preferred language (English/Hindi/Kannada). Record real test-consent evidence and attest all four were verified in Twilio. Save contacts. No calls are placed. Full phone values are not returned by read APIs; the list shows last four digits. Contacts are stored in the private local database, not encrypted at rest by the app. The four phones cannot be replaced through this screen.
3. Load the **exact sample notice** for the shortest first call test, or dictate/type a new English-source notice with Wispr Flow. This pilot editor currently uses English as the source; target languages are English/Hindi/Kannada. Sample audio is clearly labelled bundled synthetic speech, never live Sarvam output. Save and process the source. The fixed sample's date is a fictional example, not a real scheduled school event.
4. Correct every extracted fact; Save verification reruns deterministic checks. Review/confirm each required language and listen to available stored audio. With keys, use the live translation/audio controls for arbitrary text. Verify dates, times, amounts and meaning yourself.
5. Tick the four teacher checks and **Approve current revision**. This does not dial. Approved content is locked in this pilot screen; create a new notice for changed text.
6. Refresh configuration. All four enrollments/consents, exactly four allowlisted destinations, valid live gates, one attempt and an open **09:00–18:00 Asia/Kolkata** window are required. Configuration is not a successful provider test. Outside hours, the pilot refuses new dispatch rather than queuing surprise next-day calls.
7. Click **Prepare four real calls**, then explicitly **Place four real phone calls**. Only now are live jobs created. Repeating this dispatch does not duplicate delivery records. The worker submits to Twilio; a submission timeout enters reconciliation and is never blindly retried. No-answer is not automatically redialled in this one-attempt trial.
8. On an actual handset, answer and hear the approved language audio. Press **1** to acknowledge; **2** repeats, **3** records a callback request. Answering or hanging up alone never acknowledges. The pilot page polls stored live outcomes every two seconds and shows transport and response separately. Refresh to prove persistence.
9. Record only what actually happened. A call created in Twilio is not proof the owner heard/acknowledged it. Show the real handset and saved response; do not edit failed/unanswered calls into success. The phone simulator remains separately labelled.

Start with the four willing testers present so they can answer. Check Twilio Voice Logs/Debugger for failed calls and account-specific error codes. `reconcile` means inspect the provider call record before any new trial. Use `Cancel pending call` for pending work; provider termination is best effort. Stop remaining active calls in Twilio Console if necessary. Do not start a new notice merely to hide or automatically retry a failed submission.

## Stop / disable

After recording, terminate any active calls, stop the tunnel and callback gateway, set `LIVE_CALLING_ENABLED=false` and `PILOT_ENABLED=false`, then recreate backend/worker. Do not leave a real calling configuration active unnecessarily. Preserve or deliberately remove the private trial data according to the phone owners' expectations; never delete the existing demonstration volume as routine cleanup. Starting another normal demo session clears the pilot cookie; use `/pilot` to return to the operator workspace.

## Verification limits

Automated tests use reserved fictional phone fixtures and mocked/local provider events only. Real account acceptance, trial-specific From/custom-TwiML behavior, public tunnel reachability, all four handset audio/DTMF and actual Gemini/Sarvam connectivity require your account and the physical run. No successful four-mobile test is claimed before that evidence exists.
