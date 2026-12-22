"""Read-only provider status and connection check."""
import time
from typing import Optional
from fastapi import APIRouter

from app.config import request_byok_keys, settings
from app.services.llm_client import probe_all_providers

router = APIRouter(prefix="/api/settings", tags=["settings"])

def _mask_key(raw: str) -> Optional[str]:
    clean = (raw or "").strip()
    if not clean:
        return None
    if len(clean) <= 6:
        return "••••"
    return f"••••{clean[-4:]}"


def _build_status_payload(env_persisted: Optional[bool] = None, message: Optional[str] = None) -> dict:
    byok = request_byok_keys.get()
    eff_gemini = settings.effective_gemini_key
    eff_groq = settings.effective_groq_key
    eff_openrouter = settings.effective_openrouter_key

    def _source(name: str, server_val: str) -> Optional[str]:
        if byok.get(name):
            return "browser_session"
        if server_val and not byok:
            return "server_env"
        return None

    payload = {
        "providers": {
            "gemini": {
                "configured": bool(eff_gemini),
                "hint": _mask_key(eff_gemini),
                "source": _source("gemini", settings.GEMINI_API_KEY),
                "model": settings.GEMINI_MODEL,
            },
            "groq": {
                "configured": bool(eff_groq),
                "hint": _mask_key(eff_groq),
                "source": _source("groq", settings.GROQ_API_KEY),
                "model": settings.GROQ_LLM_MODEL,
            },
            "openrouter": {
                "configured": bool(eff_openrouter),
                "hint": _mask_key(eff_openrouter),
                "source": _source("openrouter", settings.OPENROUTER_API_KEY),
                "model": settings.OPENROUTER_MODEL,
            },
        },
        "active_providers": settings.configured_llm_providers,
        "demo_mode": len(settings.configured_llm_providers) == 0,
        "stt_fallback_enabled": bool(eff_groq or eff_gemini),
        "env_writable": False,
        "remote_updates_allowed": False,
    }
    if env_persisted is not None:
        payload["env_persisted"] = env_persisted
    if message:
        payload["message"] = message
    return payload


@router.get("/keys")
async def get_keys_status() -> dict:
    """Return masked status of configured LLM providers (never raw keys)."""
    return _build_status_payload()


@router.post("/keys/test")
async def test_configured_keys() -> dict:
    """Ping every configured LLM provider in parallel and report exact status/error."""
    if not settings.configured_llm_providers:
        return {
            "ok": False,
            "provider": "offline_fallback",
            "latency_ms": 0,
            "diagnostics": [],
            "message": "No API keys configured yet. Running in grounded offline mode.",
        }

    started = time.perf_counter()
    diagnostics = await probe_all_providers()
    latency_ms = int((time.perf_counter() - started) * 1000)
    working = [d for d in diagnostics if d["ok"]]
    summary_parts = [
        f"{d['provider']}: {'OK ' + str(d['latency_ms']) + 'ms' if d['ok'] else d['message']}"
        for d in diagnostics
    ]

    if working:
        primary = working[0]
        return {
            "ok": True,
            "provider": primary["provider"],
            "latency_ms": primary["latency_ms"],
            "diagnostics": diagnostics,
            "message": f"Connected via {primary['provider'].capitalize()} ({primary['latency_ms']} ms). Details — {' | '.join(summary_parts)}",
        }

    return {
        "ok": False,
        "provider": "offline_fallback",
        "latency_ms": latency_ms,
        "diagnostics": diagnostics,
        "message": f"All providers failed — {' | '.join(summary_parts)}",
    }
