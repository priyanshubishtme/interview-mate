import base64
import httpx
from fastapi import APIRouter, File, HTTPException, UploadFile

from app.config import settings
from app.models import TTSRequest
from app.services.tts_service import synthesize_speech

router = APIRouter(prefix="/api", tags=["speech"])


@router.post("/tts")
async def tts_endpoint(payload: TTSRequest) -> dict:
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required.")
    if len(text) > 1500:
        text = text[:1500]
    try:
        return await synthesize_speech(text, payload.voice)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Neural TTS unavailable ({type(exc).__name__}). Use browser speech fallback.",
        ) from exc


@router.post("/stt")
async def stt_fallback(file: UploadFile = File(...)) -> dict:
    groq_key = settings.effective_groq_key
    gemini_key = settings.effective_gemini_key
    if not groq_key and not gemini_key:
        raise HTTPException(
            status_code=503,
            detail="No GEMINI_API_KEY or GROQ_API_KEY configured for audio transcription fallback.",
        )
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload.")
    if len(audio_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio clip exceeds 15 MB limit.")

    mime = file.content_type or "audio/webm"

    # Prefer Groq Whisper if configured (ultra fast), otherwise use user's single GEMINI_API_KEY!
    if groq_key:
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    data={"model": settings.GROQ_WHISPER_MODEL, "response_format": "json"},
                    files={"file": (file.filename or "answer.webm", audio_bytes, mime)},
                )
                resp.raise_for_status()
                return {"text": resp.json().get("text", "").strip(), "provider": "groq_whisper"}
        except Exception:
            if not gemini_key:
                raise HTTPException(status_code=502, detail="Groq Whisper fallback failed.")

    if gemini_key:
        try:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.GEMINI_MODEL}:generateContent"
            )
            payload = {
                "contents": [
                    {
                        "role": "user",
                        "parts": [
                            {"text": "Transcribe the exact spoken words in this interview answer audio verbatim. Return ONLY the plain transcript text, nothing else."},
                            {"inlineData": {"mimeType": mime.split(";")[0], "data": base64.b64encode(audio_bytes).decode("ascii")}},
                        ],
                    }
                ],
                "generationConfig": {"temperature": 0.0},
            }
            async with httpx.AsyncClient(timeout=22.0) as client:
                resp = await client.post(url, headers={"x-goog-api-key": gemini_key}, json=payload)
                resp.raise_for_status()
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
                return {"text": text, "provider": "gemini_audio"}
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Audio transcription failed: {type(exc).__name__}") from exc

    raise HTTPException(status_code=503, detail="No STT fallback provider succeeded.")
