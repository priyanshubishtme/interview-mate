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
    if not settings.GROQ_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="GROQ_API_KEY not configured for Whisper fallback. Use browser live captions or typed input.",
        )
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload.")
    if len(audio_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio clip exceeds 15 MB limit.")

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                data={"model": settings.GROQ_WHISPER_MODEL, "response_format": "json"},
                files={"file": (file.filename or "answer.webm", audio_bytes, file.content_type or "audio/webm")},
            )
            resp.raise_for_status()
            data = resp.json()
            return {"text": data.get("text", "").strip(), "provider": "groq_whisper"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Fallback STT failed: {type(exc).__name__}") from exc
