import asyncio
import hashlib
import json
import re
import time
from typing import Any, Optional

import httpx

from app.config import settings

# Per-(provider, key_fingerprint) cooldown so a failing/429 provider never stalls every turn.
_COOLDOWN_UNTIL: dict[str, float] = {}
# Generous per-provider budget so real free-tier Gemini/Groq/OpenRouter calls succeed,
# yet hard-bounded by asyncio.wait_for so Render's 60s proxy limit is NEVER hit.
_PER_PROVIDER_TIMEOUT_SEC = 14.0
_TOTAL_DEADLINE_SEC = 28.0


def _provider_fingerprint(provider: str, api_key: str) -> str:
    digest = hashlib.sha256(api_key.encode("utf-8")).hexdigest()[:10]
    return f"{provider}:{digest}"


def _is_cooling_down(provider: str, api_key: str) -> bool:
    fp = _provider_fingerprint(provider, api_key)
    return time.monotonic() < _COOLDOWN_UNTIL.get(fp, 0.0)


def _mark_failure(provider: str, api_key: str, exc: Exception) -> None:
    fp = _provider_fingerprint(provider, api_key)
    msg = str(exc)
    if any(code in msg for code in ("401", "403", "404")):
        ttl = 600.0
    elif "429" in msg:
        ttl = 180.0
    else:
        ttl = 60.0
    _COOLDOWN_UNTIL[fp] = time.monotonic() + ttl


def _clear_cooldown(provider: str, api_key: str) -> None:
    _COOLDOWN_UNTIL.pop(_provider_fingerprint(provider, api_key), None)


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


def _format_http_error(exc: Exception) -> str:
    if isinstance(exc, httpx.HTTPStatusError):
        detail = exc.response.text[:220].replace("\n", " ").strip()
        return f"HTTP {exc.response.status_code}: {detail}"
    if isinstance(exc, (asyncio.TimeoutError, httpx.TimeoutException)):
        return "Timed out waiting for provider response"
    return f"{type(exc).__name__}: {str(exc)[:180]}"


async def _call_gemini(system_prompt: str, user_prompt: str, timeout_sec: float) -> str:
    models_to_try: list[str] = []
    for candidate in (settings.GEMINI_MODEL, "gemini-3.5-flash-lite"):
        clean = (candidate or "").strip()
        if clean and clean not in models_to_try:
            models_to_try.append(clean)

    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
        },
    }
    client_timeout = httpx.Timeout(timeout_sec, connect=5.0)
    last_exc: Optional[Exception] = None
    async with httpx.AsyncClient(timeout=client_timeout) as client:
        for model_name in models_to_try:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model_name}:generateContent"
            )
            resp = await client.post(
                url, params={"key": settings.effective_gemini_key}, json=payload
            )
            if resp.status_code == 404 and model_name != models_to_try[-1]:
                last_exc = httpx.HTTPStatusError(
                    f"Model {model_name} unavailable", request=resp.request, response=resp
                )
                continue
            resp.raise_for_status()
            data = resp.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]
    if last_exc:
        raise last_exc
    raise RuntimeError("No Gemini model candidates available.")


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
    client_timeout = httpx.Timeout(timeout_sec, connect=5.0)
    async with httpx.AsyncClient(timeout=client_timeout) as client:
        resp = await client.post(base_url, headers=headers, json=payload)
        if resp.status_code == 400 and "response_format" in resp.text:
            payload.pop("response_format", None)
            resp = await client.post(base_url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


async def _invoke_provider(
    provider: str,
    api_key: str,
    system_prompt: str,
    user_prompt: str,
    timeout_sec: float,
) -> str:
    if provider == "gemini":
        coro = _call_gemini(system_prompt, user_prompt, timeout_sec)
    elif provider == "groq":
        async def _groq_with_fallback() -> str:
            groq_models: list[str] = []
            for m in (settings.GROQ_LLM_MODEL, "openai/gpt-oss-120b", "openai/gpt-oss-20b"):
                clean = (m or "").strip()
                if clean and clean not in groq_models:
                    groq_models.append(clean)
            last_err: Optional[Exception] = None
            for idx, model_name in enumerate(groq_models):
                try:
                    return await _call_openai_compat(
                        "https://api.groq.com/openai/v1/chat/completions",
                        api_key,
                        model_name,
                        system_prompt,
                        user_prompt,
                        timeout_sec,
                    )
                except httpx.HTTPStatusError as exc:
                    if exc.response.status_code == 404 and idx < len(groq_models) - 1:
                        last_err = exc
                        continue
                    raise
            if last_err:
                raise last_err
            raise RuntimeError("No Groq model candidates available.")

        coro = _groq_with_fallback()
    else:
        coro = _call_openai_compat(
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
    # Hard wall-clock guarantee so httpx retries/TLS/streaming can never hang past timeout_sec
    return await asyncio.wait_for(coro, timeout=timeout_sec)


async def probe_all_providers() -> list[dict[str, Any]]:
    """Checks every configured provider individually and returns exact diagnostic details."""
    key_for = {
        "gemini": settings.effective_gemini_key,
        "groq": settings.effective_groq_key,
        "openrouter": settings.effective_openrouter_key,
    }
    providers = settings.configured_llm_providers
    if not providers:
        return []

    async def _probe_one(provider: str) -> dict[str, Any]:
        started = time.perf_counter()
        api_key = key_for[provider]
        try:
            raw = await _invoke_provider(
                provider,
                api_key,
                'Return strictly valid JSON: {"status": "ok"}',
                "Health ping. Respond with JSON status ok.",
                10.0,
            )
            _extract_json(raw)
            _clear_cooldown(provider, api_key)
            return {
                "provider": provider,
                "ok": True,
                "latency_ms": int((time.perf_counter() - started) * 1000),
                "message": "OK",
            }
        except Exception as exc:
            _mark_failure(provider, api_key, exc)
            return {
                "provider": provider,
                "ok": False,
                "latency_ms": int((time.perf_counter() - started) * 1000),
                "message": _format_http_error(exc),
            }

    return list(await asyncio.gather(*[_probe_one(p) for p in providers]))


async def generate_json(
    system_prompt: str,
    user_prompt: str,
    total_deadline_sec: float = _TOTAL_DEADLINE_SEC,
) -> tuple[Optional[Any], str, Optional[str]]:
    """
    Calls configured LLM providers in order: Gemini -> Groq -> OpenRouter.
    Uses hard asyncio.wait_for deadlines and a per-key cooldown circuit breaker
    so live AI succeeds reliably while NEVER hanging past Render's proxy limit.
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

    active_list = [p for p in providers if not _is_cooling_down(p, key_for[p])]
    candidates = active_list if active_list else providers

    for provider in candidates:
        remaining = deadline - time.monotonic()
        if remaining < 2.0:
            errors.append(f"{provider}: skipped (deadline reached)")
            break
        timeout_sec = min(_PER_PROVIDER_TIMEOUT_SEC, remaining)
        api_key = key_for[provider]
        try:
            raw = await _invoke_provider(provider, api_key, system_prompt, user_prompt, timeout_sec)
            parsed = _extract_json(raw)
            _clear_cooldown(provider, api_key)
            return parsed, provider, None
        except Exception as exc:
            _mark_failure(provider, api_key, exc)
            errors.append(f"{provider}: {_format_http_error(exc)}")

    return (
        None,
        "offline_fallback",
        "LLM providers slow or unavailable — switched to grounded offline mode. "
        + " | ".join(errors),
    )
