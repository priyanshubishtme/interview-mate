import os
from contextvars import ContextVar
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(ENV_PATH)

# Request-scoped Bring-Your-Own-Key overrides (isolated per HTTP request, never shared across users!)
request_byok_keys: ContextVar[dict[str, str]] = ContextVar("request_byok_keys", default={})


def _as_bool(value: str) -> bool:
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str) -> list[str]:
    result: list[str] = []
    for item in raw.replace(";", ",").split(","):
        cleaned = item.strip().strip('"').strip("'").rstrip("/")
        if cleaned:
            result.append(cleaned)
    return result


class Settings:
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "").strip()
    GROQ_LLM_MODEL: str = os.getenv("GROQ_LLM_MODEL", "openai/gpt-oss-120b").strip()
    GROQ_WHISPER_MODEL: str = os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3-turbo").strip()

    OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "").strip()
    OPENROUTER_MODEL: str = os.getenv("OPENROUTER_MODEL", "openrouter/free").strip()

    EDGE_TTS_VOICE: str = os.getenv("EDGE_TTS_VOICE", "en-US-AriaNeural").strip()

    # Safety guard: only loopback clients may update backend/.env unless explicitly opted in
    ALLOW_REMOTE_KEY_UPDATES: bool = _as_bool(os.getenv("ALLOW_REMOTE_KEY_UPDATES", "false"))

    CORS_ORIGINS: list[str] = _parse_origins(
        os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173,https://interview-matee.vercel.app",
        )
    )

    # Matches this app's Vercel production/preview URLs (including interview-matee.vercel.app)
    CORS_ORIGIN_REGEX: str = os.getenv(
        "CORS_ORIGIN_REGEX",
        r"^https://interview-?mate+(-[a-z0-9-]+)?\.vercel\.app$",
    ).strip()

    @property
    def effective_gemini_key(self) -> str:
        return (request_byok_keys.get().get("gemini") or self.GEMINI_API_KEY).strip()

    @property
    def effective_groq_key(self) -> str:
        return (request_byok_keys.get().get("groq") or self.GROQ_API_KEY).strip()

    @property
    def effective_openrouter_key(self) -> str:
        return (request_byok_keys.get().get("openrouter") or self.OPENROUTER_API_KEY).strip()

    @property
    def configured_llm_providers(self) -> list[str]:
        providers: list[str] = []
        if self.effective_gemini_key:
            providers.append("gemini")
        if self.effective_groq_key:
            providers.append("groq")
        if self.effective_openrouter_key:
            providers.append("openrouter")
        return providers


settings = Settings()
