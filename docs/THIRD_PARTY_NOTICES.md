# Third-party assets and dependency licensing

Checked 28 November 2026 against installed locked package metadata and bundled asset notices. This inventory documents provenance; it is not a legal compliance certification. No project-wide LICENSE exists and none was added or changed. The owner must choose licensing separately if required by submission terms. A public repository alone does not grant an open-source license.

## Bundled assets

- The twelve demonstration WAVs and authored sample notices/translations are dedicated under **CC0-1.0** by [their existing notice](../backend/assets/demo-audio/LICENSE.md). They are synthetic eSpeak NG output, not human recordings, trained voice models or Sarvam output. The synthesis program is GPL-3.0-or-later and is not bundled in the runtime; its program/voice-data files were not copied into application assets. Retain the asset notice and review pronunciation with a fluent speaker.
- UI icons come from `lucide-react` **ISC**; retain its package notice. No downloaded stock photos, web fonts or third-party recorded clips are included. Typography uses local system fonts.
- Release screenshots are captures of this application's fictional local demo, without cookies, provider credentials or real parent information. They convey no pilot or live-provider evidence.

## Dependency inventory

[DEPENDENCY_LICENSES.json](DEPENDENCY_LICENSES.json) records **33 installed frontend packages** (including development/platform packages) and **22 backend runtime packages** from the committed dependency resolution. Platform-specific optional packages not installed on this machine are not represented; the inventory is not a complete container OS SBOM. Dependency distributions retain their own upstream license files; this document does not relicense them.

| Direct dependency group | Inspected license metadata |
| --- | --- |
| Next.js, React, React DOM, server-only | MIT |
| Lucide React | ISC |
| TypeScript, Playwright test/browser tooling | Apache-2.0 (browser components also have their own notices) |
| FastAPI, SQLAlchemy, Alembic, Pydantic, pydantic-settings | MIT |
| Uvicorn, Starlette | BSD-3-Clause |
| psycopg, psycopg-binary | LGPL-3.0-only; wheel includes additional bundled-library notices |

Python runtime wheels and Node packages are installed unmodified. Preserve installed `.dist-info`/package licenses and bundled-library notices when redistributing images, especially psycopg binary/libpq components. PostgreSQL/container OS packages have separate distribution notices; this review did not exhaustively audit those images or certify license obligations. Docker build-only tooling remains out of the standalone frontend runtime; no browser or eSpeak synthesizer is installed in the app runtime.

Do not interpret permissive dependency licenses or CC0 samples as a license grant over the original AUDIRE code. Review hackathon terms and any later binary/image distribution requirements with the owner.

### Frontend-only preview assets

`frontend/public/preview-audio/meeting-{en,hi,kn}.wav` are byte-identical copies of three existing AUDIRE-authored fictional CC0-1.0 eSpeak NG sample outputs in `backend/assets/demo-audio`. Their original license notice is copied alongside them. No eSpeak executable, voice database, third-party voice recording, provider-generated private audio or real contact information is added. The original notice covers the twelve-file source collection; the public preview redistributes only the three meeting WAVs. Project licensing is unchanged.

### Submission PDF and video

The text-first submission PDF embeds subsets of Lato, by Lukasz Dziedzic, under SIL Open Font License 1.1. The installed font package's notice and license are retained in `docs/licenses/Lato-OFL.txt`. This does not change the project's license. No font installer or authoring dependency is added to application startup.

The captioned submission MP4 is an actual isolated Chromium capture of AUDIRE's public fictional preview. It includes brief excerpts from the same existing CC0 English/Hindi/Kannada demonstration WAVs at their recorded playback cues. It has no presenter narration, third-party music, real parent details or real-phone recording. The caption font is rendered into the video. Raw captures and the upload MP4 stay local under ignored `output/video/`; the reviewed PDF is committed.
