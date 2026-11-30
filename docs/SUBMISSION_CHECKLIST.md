# Final submission checklist

Updated **30 November 2026** against the owner's supplied prototype requirements. Detailed evidence and current limitations: [SUBMISSION_AUDIT.md](SUBMISSION_AUDIT.md).

## Mandatory application package

- [x] GitHub repository is public and default branch is `main`: https://github.com/Shreyas-a-j/audire.
- [x] Anonymous clone of published functional revision `2593a15e9963f4047e75f2283a35b1d8aaaa63fb` verified directly.
- [x] Root `docker-compose.yml` validates and publishes app port 3000.
- [x] Main screen shows AUDIRE, not a starter/server page.
- [x] Fresh no-`.env`, blank-key startup initializes PostgreSQL/migrations/demo data and all four services.
- [x] `.env.example` exists with empty optional secret placeholders.
- [x] 18,503 nonblank production source lines exceed approximately 300; generated/dependency/lock/test/doc/asset/utility files are excluded.
- [x] 140 backend, 54 frontend unit and seven fresh-Docker browser tests passed; frontend typecheck/build passed.
- [ ] Today's full container-restart/outage rehearsal: blocked by local Docker daemon stop permission errors. Fresh startup and core workflow passed on an isolated host-port override; see the audit. No user data was deleted.

## Mandatory demonstration video

- [x] Local captioned actual demo prepared: `output/video/AUDIRE_Demo_Submission.mp4`.
- [x] FFprobe duration **120.04 seconds**, below the 180-second maximum; H.264/AAC, sample sound and readable captions checked.
- [ ] Owner reviews the whole clip, or records a preferred human-narrated version using the updated [289-word script](DEMO_PITCH_3_MIN.md).
- [ ] Upload to YouTube as **Public or Unlisted** and verify signed-out playback.
- [ ] Copy the actual YouTube watch URL. A local MP4 or narration script alone is insufficient. `youtubeUrl` remains null in SUBMISSION_MANIFEST.json.

## Mandatory pitch deck PDF

- [x] Eight-page [PDF deck](../output/pdf/AUDIRE_Pitch_Deck.pdf) exists and has selectable/extractable text.
- [x] Problem/solution and affected users.
- [x] Target audience and sourced potential reach; assumptions separated from actual adoption.
- [x] Voice/AI/telephony/hosting dependencies, cost controls and failure fallbacks.
- [x] Initial-user outreach and growth plan, with proposed targets rather than fabricated traction.
- [ ] Owner reviews and attaches the final PDF in the submission form.

## Optional live link

- [x] https://audire.vercel.app/ loads publicly and passed four deployed browser tests on 30 November.
- [x] Frontend-only/browser-local mode, samples and simulation are clearly labelled. No backend/live-provider operation is claimed for that link.

## Publish and submit once

- [ ] Publish final local files with `git push origin main`; there is no separate release branch to merge.
- [ ] Confirm final published commit and PDF on GitHub. Application source was already public before this documentation/artefact commit.
- [ ] Enter GitHub URL, actual YouTube URL, PDF upload and optional live URL.
- [ ] Check every URL while signed out and every uploaded file before the single final submission.
- [ ] Submit once, before **30 November, 11:59 pm**, following the contest portal's timezone/countdown.

Judge startup:

```sh
git clone https://github.com/Shreyas-a-j/audire.git
cd audire
docker compose up --build
```

Open http://localhost:3000. No `.env` or secret keys are required. Do not delete existing volumes to prepare the submission.
