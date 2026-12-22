# Rehearslyft

Practice with a pixel interviewer, study a resume and job-specific question sheet, or rehearse original exercises for TCS, Cognizant, Infosys, Accenture, Amazon and Microsoft. The React app needs a running FastAPI backend in both modes.

## First practice

1. Sign in or create a local account before adding personal keys. Guest use is supported. Reloading signs you out.
2. Open Research for company exercises and optional API settings. Bank-only mode bypasses all language models and server transcription. Voice playback, browser dictation and model downloads can still use the network.
3. Under Questions, try Companies or Aptitude for independent practice. In Resume & job, upload PDF or DOCX or paste a resume. Add a job description, choose a bank and generate a sheet. Export edits before leaving. Live setup carries over the generated sheet’s inputs and builds a fresh plan. Topics and questions can repeat.
4. Choose your listening language, interviewer and feedback timing. Check your camera and mic. Use a private space and headphones. Try Compact recording on slower devices.
5. Say “repeat question” before your response or “finish answer” as a separate phrase after pausing if live captions work. Otherwise use Replay and Done. If recognition fails, a typed answer skips speech scoring.
6. Review your transcript, replace an answer or continue. History holds recent recordings. Compare the opening sentence of your next attempt with your previous one.

## What the app can measure

The overall score covers answer content. Speech delivery, camera feedback, confidence self-ratings and proctor events stay separate. See [rubric](docs/SCORING_RUBRIC.md), [data flow](docs/API_KEYS_AND_STORAGE.md) and [practice resources](docs/PRACTICE.md).

## Quick Start (Windows PowerShell)

> Use **`npm.cmd`** if PowerShell blocks `npm.ps1`.

```powershell
# Terminal 1 — FastAPI Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # optional — or use temporary personal keys on localhost
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --no-proxy-headers

# Terminal 2 — Vite React Frontend
cd frontend
npm.cmd install
npm.cmd run dev
```

Open **`http://localhost:5173`** in Chrome or Edge.

---

## Free-Tier Deployment

- **Backend (Render Docker):** [render.yaml](render.yaml) + [backend/Dockerfile](backend/Dockerfile)
- **Frontend (Vercel Vite):** [frontend/vercel.json](frontend/vercel.json)
- Full steps in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Documentation Index

- [docs/API_KEYS_AND_STORAGE.md](docs/API_KEYS_AND_STORAGE.md) — **Localhost vs. Deployment storage map**, per-user BYOK flow, & troubleshooting
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Scalable architecture, module layout, privacy boundary, and API endpoints
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Render + Vercel free-tier deployment & env vars
- [docs/PRIVACY_AND_LIMITS.md](docs/PRIVACY_AND_LIMITS.md) — Exact data flow, key security guardrails & free-tier quotas
- [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) — Content scoring and separate coaching metrics
- [docs/RESEARCH_AND_EVIDENCE.md](docs/RESEARCH_AND_EVIDENCE.md) — Peer-reviewed studies & DOIs behind Rehearslyft
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md) · [docs/TEST_QUESTIONS.md](docs/TEST_QUESTIONS.md)
