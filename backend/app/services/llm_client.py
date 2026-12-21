import json
import re
from typing import Any, Optional

import httpx

from app.config import settings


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


async def _call_gemini(system_prompt: str, user_prompt: str) -> str:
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
    async with httpx.AsyncClient(timeout=14.0) as client:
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
    async with httpx.AsyncClient(timeout=14.0) as client:
        resp = await client.post(base_url, headers=headers, json=payload)
        if resp.status_code == 400 and "response_format" in resp.text:
            payload.pop("response_format", None)
            resp = await client.post(base_url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


async def generate_json(system_prompt: str, user_prompt: str) -> tuple[Optional[Any], str, Optional[str]]:
    """
    Calls configured LLM providers in order: Gemini -> Groq -> OpenRouter.
    Returns (parsed_json_or_None, provider_name, error_message_if_failed).
    """
    providers = settings.configured_llm_providers
    if not providers:
        return None, "offline_fallback", "No LLM API key configured in backend/.env. Running in offline demo mode."

    errors: list[str] = []
    for provider in providers:
        try:
            if provider == "gemini":
                raw = await _call_gemini(system_prompt, user_prompt)
            elif provider == "groq":
                raw = await _call_openai_compat(
                    "https://api.groq.com/openai/v1/chat/completions",
                    settings.effective_groq_key,
                    settings.GROQ_LLM_MODEL,
                    system_prompt,
                    user_prompt,
                )
            else:
                raw = await _call_openai_compat(
                    "https://openrouter.ai/api/v1/chat/completions",
                    settings.effective_openrouter_key,
                    settings.OPENROUTER_MODEL,
                    system_prompt,
                    user_prompt,
                    extra_headers={"HTTP-Referer": "http://localhost:5173", "X-Title": "InterviewMate"},
                )
            parsed = _extract_json(raw)
            return parsed, provider, None
        except Exception as exc:
            errors.append(f"{provider}: {type(exc).__name__} ({str(exc)[:120]})")

    return None, "offline_fallback", "All configured LLM providers failed: " + " | ".join(errors)
