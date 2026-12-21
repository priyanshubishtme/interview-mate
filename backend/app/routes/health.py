import time
from fastapi import APIRouter

from app.config import settings

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check() -> dict:
    return {
        "status": "ok",
        "timestamp": time.time(),
        "llm_providers": settings.configured_llm_providers,
        "demo_mode": len(settings.configured_llm_providers) == 0,
        "tts_voice": settings.EDGE_TTS_VOICE,
        "stt_fallback_enabled": bool(settings.effective_groq_key or settings.effective_gemini_key),
    }
