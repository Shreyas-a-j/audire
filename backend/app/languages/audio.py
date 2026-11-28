"""Validated WAV storage. Hashed paths only; no provider URLs are served."""

import hashlib
import io
import json
import os
import tempfile
import wave
from pathlib import Path

from app.core.errors import ServiceError


def duration(data: bytes) -> float:
    try:
        with wave.open(io.BytesIO(data)) as audio:
            seconds = audio.getnframes() / audio.getframerate()
            if (
                not 0 < seconds <= 900
                or audio.getnchannels() not in {1, 2}
                or audio.getsampwidth() not in {1, 2, 3, 4}
            ):
                raise ValueError
            # Header-only or truncated files are not a playable asset.
            expected = audio.getnframes() * audio.getnchannels() * audio.getsampwidth()
            if len(audio.readframes(audio.getnframes())) != expected:
                raise ValueError
        return round(seconds, 3)
    except Exception:
        raise ServiceError(
            "invalid_audio", "Audio is not a valid supported WAV recording.", 502
        ) from None


def cache_key(*values: object) -> str:
    return hashlib.sha256(
        json.dumps(values, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


def store(root: Path, key: str, data: bytes) -> float:
    seconds = duration(data)
    try:
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=root, suffix=".tmp", delete=False) as file:
            temporary = Path(file.name)
            file.write(data)
        os.replace(temporary, root / (key + ".wav"))
        return seconds
    except OSError:
        raise ServiceError(
            "audio_storage_unavailable",
            "Audio storage is unavailable; please retry after checking the server volume.",
            503,
        ) from None


def combine_wavs(chunks: list[bytes]) -> bytes:
    """The REST response may contain several base64 WAV clips for one text."""
    for chunk in chunks:
        duration(chunk)
    if len(chunks) == 1:
        return chunks[0]
    output = io.BytesIO()
    with wave.open(output, "wb") as destination:
        parameters = None
        for chunk in chunks:
            with wave.open(io.BytesIO(chunk)) as source:
                current = (source.getnchannels(), source.getsampwidth(), source.getframerate())
                if parameters is None:
                    parameters = current
                    destination.setnchannels(current[0])
                    destination.setsampwidth(current[1])
                    destination.setframerate(current[2])
                elif current != parameters:
                    raise ServiceError(
                        "invalid_audio", "Provider clips use incompatible audio formats.", 502
                    )
                destination.writeframes(source.readframes(source.getnframes()))
    data = output.getvalue()
    duration(data)
    return data
