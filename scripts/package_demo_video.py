"""Package the real browser capture with captions and its bundled English audio excerpt.
No external provider, synthetic presenter, credentials or live call is involved.
"""
import json
import subprocess
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "output/video"
data = json.loads((FOLDER / "capture-evidence.json").read_text())
raw = FOLDER / "AUDIRE_Demo_Raw.webm"
output = FOLDER / "AUDIRE_Demo_Submission.mp4"
ass = FOLDER / "AUDIRE_Demo_Captions.ass"


def stamp(seconds: float) -> str:
    centiseconds = round(seconds * 100)
    h, tail = divmod(centiseconds, 360000)
    m, tail = divmod(tail, 6000)
    s, cs = divmod(tail, 100)
    return f"{h}:{m:02}:{s:02}.{cs:02}"


lines = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1280", "PlayResY: 800", "WrapStyle: 2", "", "[V4+ Styles]", "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding", "Style: Default,Lato,22,&H00FFFFFF,&H00FFFFFF,&H00182C22,&H00182C22,0,0,0,0,100,100,0,0,1,0,0,2,40,40,12,1", "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
for segment in data["segments"]:
    caption = r"\N".join(textwrap.wrap(segment["caption"], width=104))
    assert len(textwrap.wrap(segment["caption"], width=104)) <= 2
    lines.append(f"Dialogue: 0,{stamp(segment['start'])},{stamp(segment['end'])},Default,,0,0,0,,{caption}")
ass.write_text("\n".join(lines) + "\n")
cues = data.get("audioCues", []) + [{"language": "en", "at": data["audioCue"], "duration": 5}]
inputs = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(raw)]
filters = [f"[0:v]pad=1280:800:0:0:color=0x182C22,ass={ass}[v]"]
for index, cue in enumerate(cues, 1):
    inputs += ["-i", str(ROOT / f"backend/assets/demo-audio/meeting-{cue['language']}.wav")]
    delay = round(cue["at"] * 1000)
    filters.append(f"[{index}:a]atrim=start=0:end={cue['duration']},asetpts=PTS-STARTPTS,adelay={delay}:all=1[a{index}]")
filters.append("".join(f"[a{index}]" for index in range(1,len(cues)+1))+f"amix=inputs={len(cues)}:normalize=0,apad[a]")
subprocess.run(inputs+["-filter_complex", ";".join(filters), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", str(output)], check=True)
probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(output)]))
duration = float(probe["format"]["duration"])
assert 30 < duration <= 180, duration
assert any(s["codec_type"] == "audio" for s in probe["streams"])
assert any(s["codec_type"] == "video" and s["codec_name"] == "h264" for s in probe["streams"])
data["packagedVideo"] = {"file": output.name, "durationSeconds": duration, "sizeBytes": output.stat().st_size, "captioned": True, "presenterNarration": False, "audioSource": "Brief excerpts from the same CC0 English/Hindi/Kannada sample WAVs at their recorded language and simulated-phone playback cues."}
(FOLDER / "capture-evidence.json").write_text(json.dumps(data, indent=2) + "\n")
print(json.dumps(data["packagedVideo"], indent=2))
