import hashlib
import json
import re
import time
from typing import Any, Optional

import httpx

from app.config import settings

# Per-(provider, key_fingerprint) cooldown so a failing/429 provider never stalls every turn.
_COOLDOWN_UNTIL: dict[str, float] = {}
_PER_PROVIDER_TIMEOUT_SEC = 5.0
_TOTAL_DEADLINE_SEC = 16.0


def _provider_fingerprint(provider: str, api_key: str) -> str:
    digest = hashlib.sha256(api_key.encode("utf-8")).hexdigest()[:10]
    return f"{provider}:{digest}"


def _is_cooling_down(provider: str, api_key: str) -> bool:
    fp = _provider_fingerprint(provider, api_key)
    return time.monotonic() < _COOLDOWN_UNTIL.get(fp, 0.0)


def _mark_failure(provider: str, api_key: str, exc: Exception) -> None:
    fp = _provider_fingerprint(provider, api_key)
    # Longer cooldown on auth/quota/not-found errors; shorter on transient timeouts
    msg = str(exc)
    if any(code in msg for code in ("401", "403", "404")):
        ttl = 600.0
    elif "429" in msg:
        ttl = 180.0
    else:
        ttl = 60.0
    _COOLDOWN_UNTIL[fp] = time.monotonic() + ttl


def _extract_json(text: str) -> Any:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", cleaned)
        if match:
            return json.loads(match.group(1))
        raise


async def _call_gemini(system_prompt: str, user_prompt: str, timeout_sec: float) -> str:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
        },
    }
    async with httpx.AsyncClient(timeout=timeout_sec) as client:
        resp = await client.post(url, params={"key": settings.effective_gemini_key}, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]


async def _call_openai_compat(
    base_url: str,
    api_key: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    timeout_sec: float,
    extra_headers: Optional[dict[str, str]] = None,
) -> str:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)
    payload = {
        "model": model,
        "temperature": 0.4,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    async with httpx.AsyncClient(timeout=timeout_sec) as client:
        resp = await client.post(base_url, headers=headers, json=payload)
        if resp.status_code == 400 and "response_format" in resp.text:
            payload.pop("response_format", None)
            resp = await client.post(base_url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


async def generate_json(
    system_prompt: str,
    user_prompt: str,
    total_deadline_sec: float = _TOTAL_DEADLINE_SEC,
) -> tuple[Optional[Any], str, Optional[str]]:
    """
    Calls configured LLM providers in order: Gemini -> Groq -> OpenRouter.
    Uses a strict total wall-clock budget and per-key cooldown circuit breaker
    so requests NEVER hang past Render's timeout — falling back seamlessly to
    smart grounded offline mode whenever providers are slow or unavailable.
    """
    providers = settings.configured_llm_providers
    if not providers:
        return (
            None,
            "offline_fallback",
            "No LLM API key configured yet. Running in grounded offline mode.",
        )

    deadline = time.monotonic() + total_deadline_sec
    errors: list[str] = []

    key_for = {
        "gemini": settings.effective_gemini_key,
        "groq": settings.effective_groq_key,
        "openrouter": settings.effective_openrouter_key,
    }

    # Try non-cooling providers first; if all are cooling, try once anyway as last resort
    active_list = [p for p in providers if not _is_cooling_down(p, key_for[p])]
    candidates = active_list if active_list else providers

    for provider in candidates:
        remaining = deadline - time.monotonic()
        if remaining < 1.5:
            errors.append(f"{provider}: skipped (deadline reached)")
            break
        timeout_sec = min(_PER_PROVIDER_TIMEOUT_SEC, remaining)
        api_key = key_for[provider]
        try:
            if provider == "gemini":
                raw = await _call_gemini(system_prompt, user_prompt, timeout_sec)
            elif provider == "groq":
                raw = await _call_openai_compat(
                    "https://api.groq.com/openai/v1/chat/completions",
                    api_key,
                    settings.GROQ_LLM_MODEL,
                    system_prompt,
                    user_prompt,
                    timeout_sec,
                )
            else:
                raw = await _call_openai_compat(
                    "https://openrouter.ai/api/v1/chat/completions",
                    api_key,
                    settings.OPENROUTER_MODEL,
                    system_prompt,
                    user_prompt,
                    timeout_sec,
                    extra_headers={
                        "HTTP-Referer": "https://interview-mate.vercel.app",
                        "X-Title": "InterviewMate",
                    },
                )
            parsed = _extract_json(raw)
            return parsed, provider, None
        except Exception as exc:
            _mark_failure(provider, api_key, exc)
            errors.append(f"{provider}: {type(exc).__name__} ({str(exc)[:100]})")

    return (
        None,
        "offline_fallback",
        "LLM providers slow or unavailable — switched to grounded offline mode. "
        + " | ".join(errors),
    )
