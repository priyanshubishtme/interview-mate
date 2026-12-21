"""Safe local API-key management endpoints.

- GET never returns raw secret values (masked suffix hints only).
- POST updates runtime `settings.*` immediately and writes to `backend/.env`
  when writable. Restricted to loopback clients by default unless
  `ALLOW_REMOTE_KEY_UPDATES=true` is explicitly set in the host environment.
"""

from __future__ import annotations

import ipaddress
import os
import time
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.config import ENV_PATH, request_byok_keys, settings
from app.services.llm_client import probe_all_providers

router = APIRouter(prefix="/api/settings", tags=["settings"])

KEY_MAP = {
    "gemini": ("GEMINI_API_KEY", "GEMINI_API_KEY"),
    "groq": ("GROQ_API_KEY", "GROQ_API_KEY"),
    "openrouter": ("OPENROUTER_API_KEY", "OPENROUTER_API_KEY"),
}


def _mask_key(raw: str) -> Optional[str]:
    clean = (raw or "").strip()
    if not clean:
        return None
    if len(clean) <= 6:
        return "••••"
    return f"••••{clean[-4:]}"


def _is_loopback_request(request: Request) -> bool:
    host = request.client.host if request.client else ""
    if host in {"localhost", "testclient"}:
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _can_write_env() -> bool:
    parent = ENV_PATH.parent
    if ENV_PATH.exists():
        return os.access(ENV_PATH, os.W_OK)
    return parent.exists() and os.access(parent, os.W_OK)


def _persist_env_updates(updates: dict[str, str]) -> bool:
    """Safely upsert/remove keys in backend/.env without touching unrelated lines."""
    if not _can_write_env():
        return False

    existing_lines: list[str] = []
    if ENV_PATH.exists():
        existing_lines = ENV_PATH.read_text(encoding="utf-8").splitlines()

    seen: set[str] = set()
    output: list[str] = []

    for line in existing_lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in line:
            output.append(line)
            continue
        key_name = line.split("=", 1)[0].strip()
        if key_name in updates:
            seen.add(key_name)
            new_val = updates[key_name].strip()
            if new_val:
                output.append(f"{key_name}={new_val}")
            # Empty string removes the line cleanly
        else:
            output.append(line)

    for key_name, raw_val in updates.items():
        clean = raw_val.strip()
        if key_name not in seen and clean:
            output.append(f"{key_name}={clean}")

    content = "\n".join(output).rstrip() + ("\n" if output else "")
    ENV_PATH.write_text(content, encoding="utf-8")
    return True


def _build_status_payload(env_persisted: Optional[bool] = None, message: Optional[str] = None) -> dict:
    byok = request_byok_keys.get()
    eff_gemini = settings.effective_gemini_key
    eff_groq = settings.effective_groq_key
    eff_openrouter = settings.effective_openrouter_key

    def _source(name: str, server_val: str) -> Optional[str]:
        if byok.get(name):
            return "browser_session"
        if server_val:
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
        "env_writable": _can_write_env(),
        "remote_updates_allowed": settings.ALLOW_REMOTE_KEY_UPDATES,
    }
    if env_persisted is not None:
        payload["env_persisted"] = env_persisted
    if message:
        payload["message"] = message
    return payload


class UpdateKeysRequest(BaseModel):
    gemini_api_key: Optional[str] = None
    groq_api_key: Optional[str] = None
    openrouter_api_key: Optional[str] = None
    clear_provider: Optional[str] = None


def _sanitize_key(val: str) -> str:
    cleaned = val.strip().strip('"').strip("'")
    if any(ch in cleaned for ch in ("\r", "\n")):
        raise HTTPException(status_code=400, detail="API key cannot contain newline characters.")
    if len(cleaned) > 300:
        raise HTTPException(status_code=400, detail="API key exceeds maximum allowed length.")
    return cleaned


@router.get("/keys")
async def get_keys_status() -> dict:
    """Return masked status of configured LLM providers (never raw keys)."""
    return _build_status_payload()


@router.post("/keys")
async def update_keys(req: UpdateKeysRequest, request: Request) -> dict:
    """Save or clear API keys in memory and (when writable) backend/.env."""
    if not _is_loopback_request(request) and not settings.ALLOW_REMOTE_KEY_UPDATES:
        raise HTTPException(
            status_code=403,
            detail=(
                "Remote API key updates are disabled on public hosts for security. "
                "Set keys in your host environment variables (e.g. Render dashboard) "
                "or run locally on localhost."
            ),
        )

    updates: dict[str, str] = {}

    if req.clear_provider:
        prov = req.clear_provider.strip().lower()
        if prov not in KEY_MAP:
            raise HTTPException(status_code=400, detail=f"Unknown provider: {prov}")
        attr, env_name = KEY_MAP[prov]
        setattr(settings, attr, "")
        os.environ.pop(env_name, None)
        updates[env_name] = ""

    field_pairs = [
        ("gemini", req.gemini_api_key),
        ("groq", req.groq_api_key),
        ("openrouter", req.openrouter_api_key),
    ]
    for prov, raw in field_pairs:
        if raw is None:
            continue
        cleaned = _sanitize_key(raw)
        if cleaned == "":
            continue
        attr, env_name = KEY_MAP[prov]
        setattr(settings, attr, cleaned)
        os.environ[env_name] = cleaned
        updates[env_name] = cleaned

    if not updates:
        return _build_status_payload(
            env_persisted=False,
            message="No key changes submitted. Paste a key or select Clear.",
        )

    try:
        persisted = _persist_env_updates(updates)
    except OSError:
        persisted = False

    if persisted:
        msg = "Saved to backend/.env and activated immediately — no restart needed."
    else:
        msg = "Activated in server memory for this run (backend/.env is read-only on this host)."
    return _build_status_payload(env_persisted=persisted, message=msg)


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
