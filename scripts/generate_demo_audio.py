"""Development-only asset authoring. Requires espeak-ng; not run during startup."""
import json
import subprocess
import wave
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assets = root / "backend/assets"
notices = [json.loads((assets / "sample-notice.json").read_text()), *json.loads((assets / "seed-notices.json").read_text())]
manifest = {}
for notice in notices:
    manifest[notice["id"]] = {}
    for language, text in notice["texts"].items():
        prefix = "meeting" if notice["id"] == "parent-meeting-2026" else notice["id"]
        target = assets / "demo-audio" / f"{prefix}-{language}.wav"
        subprocess.run(["espeak-ng", "-v", "en" if language == "en" else language,
                        "-s", "145", "-w", str(target), "--stdin"], input=text.encode(), check=True)
        with wave.open(str(target)) as audio:
            manifest[notice["id"]][language] = {"file": target.name, "durationSeconds": round(audio.getnframes() / audio.getframerate(), 3)}
(assets / "demo-audio/manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
