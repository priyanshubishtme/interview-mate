import time
from collections import defaultdict, deque

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import request_byok_keys, settings
from app.routes import assessments, health, interview, resume, settings as settings_route, speech

app = FastAPI(
    title="Rehearse Lift API",
    description="Interview preparation, speech, scoring and shared practice assessments.",
    version="1.5.0",
)

# Lightweight in-memory sliding-window rate limiter (protects free-tier backend from abuse)
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_STRICT_PATHS = {"/api/settings/keys/test", "/api/stt"}


def _clean_header_key(val: str | None) -> str:
    if not val:
        return ""
    cleaned = val.strip()
    if len(cleaned) > 300 or any(ch in cleaned for ch in ("\r", "\n")):
        return ""
    return cleaned


@app.middleware("http")
async def security_and_byok_middleware(request: Request, call_next):
    path = request.url.path

    # 1. Per-IP sliding-window rate limit (skip preflight & health checks)
    if request.method != "OPTIONS" and path.startswith("/api/") and path != "/api/health":
        ip = request.client.host if request.client else "unknown"
        is_strict = path in _STRICT_PATHS
        bucket_key = f"{ip}:{'strict' if is_strict else 'std'}"
        limit = 15 if is_strict else 90
        now = time.monotonic()
        dq = _RATE_BUCKETS[bucket_key]
        while dq and now - dq[0] > 60.0:
            dq.popleft()
        if len(dq) >= limit:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests — please pause a few seconds and retry."},
            )
        dq.append(now)

    # 2. Request-scoped BYOK keys (isolated per HTTP request via ContextVar — never persisted or shared!)
    byok = {
        k: v
        for k, v in {
            "gemini": _clean_header_key(request.headers.get("X-Gemini-Api-Key")),
            "groq": _clean_header_key(request.headers.get("X-Groq-Api-Key")),
            "openrouter": _clean_header_key(request.headers.get("X-OpenRouter-Api-Key")),
        }.items()
        if v
    }
    if byok:
        if path not in {"/api/settings/keys", "/api/settings/keys/test", "/api/stt",
                        "/api/interview/preview", "/api/interview/start",
                        "/api/interview/turn", "/api/interview/finish"}:
            return JSONResponse(status_code=403, content={"detail": "Keys are not accepted on this route."})
        local_hosts = {"localhost", "127.0.0.1", "::1"}
        origin = request.headers.get("origin")
        if (not request.client or request.client.host not in local_hosts
                or request.url.hostname not in local_hosts
                or (origin and origin not in {f"http://{host}:{port}" for host in ("localhost", "127.0.0.1", "[::1]") for port in (5173, 5196, 4173, 8000)})):
            return JSONResponse(status_code=403, content={"detail": "Personal keys require localhost."})
    if request.headers.get("X-Practice-Mode") == "bank":
        byok = {"bank_only": "true"}
    token = request_byok_keys.set(byok)
    try:
        response = await call_next(request)
    finally:
        request_byok_keys.reset(token)

    # 3. Standard HTTP security headers
    if path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), fullscreen=(self), geolocation=()"
    return response


# IMPORTANT: Add CORSMiddleware LAST so Starlette runs it OUTERMOST —
# guaranteeing OPTIONS preflight and CORS headers are attached even on 429/400/500 responses!
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(assessments.router)
app.include_router(resume.router)
app.include_router(interview.router)
app.include_router(speech.router)
app.include_router(settings_route.router)


@app.get("/")
async def root() -> dict:
    return {"app": "Rehearse Lift API", "version": "1.5.0", "docs": "/docs", "health": "/api/health"}
