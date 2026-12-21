from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routes import health, interview, resume, settings as settings_route, speech

app = FastAPI(
    title="InterviewMate API",
    description="Local proxy keeping API keys safe, parsing resumes, generating grounded questions, neural TTS, and scoring.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(resume.router)
app.include_router(interview.router)
app.include_router(speech.router)
app.include_router(settings_route.router)


@app.get("/")
async def root() -> dict:
    return {"app": "InterviewMate API", "docs": "/docs", "health": "/api/health"}
