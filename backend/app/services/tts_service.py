import base64
from typing import Any

import edge_tts

from app.config import settings


async def synthesize_speech(text: str, voice: str | None = None) -> dict[str, Any]:
    """
    Generates MP3 audio (base64) + exact WordBoundary timestamps for lip-sync using free edge-tts.
    1 tick = 100 nanoseconds (10,000,000 ticks = 1 second).
    """
    selected_voice = voice or settings.EDGE_TTS_VOICE or "en-US-AriaNeural"
    communicate = edge_tts.Communicate(text, selected_voice, boundary="WordBoundary")

    audio_chunks: list[bytes] = []
    words: list[dict[str, Any]] = []

    async for chunk in communicate.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            audio_chunks.append(chunk["data"])
        elif ctype == "WordBoundary":
            offset_sec = chunk["offset"] / 10_000_000.0
            duration_sec = chunk["duration"] / 10_000_000.0
            words.append({
                "text": chunk["text"],
                "start": round(offset_sec, 4),
                "duration": round(duration_sec, 4),
                "end": round(offset_sec + duration_sec, 4),
            })

    audio_bytes = b"".join(audio_chunks)
    if not audio_bytes:
        raise RuntimeError("edge-tts returned empty audio.")

    return {
        "voice": selected_voice,
        "mime_type": "audio/mpeg",
        "audio_base64": base64.b64encode(audio_bytes).decode("ascii"),
        "words": words,
    }
