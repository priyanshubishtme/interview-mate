# InterviewMate

An AI mock interview website that feels like a real, calm video interview — featuring a glowing **Three.js 3D particle-bust AI interviewer**, lip-synced neural speech, live captions, in-browser body-language tracking, resume-grounded follow-up questions, and evidence-backed scoring.

> **Status:** Complete v1.0 built, verified locally, and ready to run. Add a free `GEMINI_API_KEY` in `backend/.env` to enable live LLM questions, follow-ups, and grading (runs in clearly labeled offline demo mode even without keys!).

## Visual Experience

- **Dark, cinematic & quiet:** `#000000` canvas, `#161618` data cards, translucent `#3A383F` glass pill navigation & overlays, **lavender `#CBA6E8`** particles/bars, **lime `#E1F534`** primary actions/current bars/shoulder glow, **mint `#5FD6A8`** listening indicator, and an **`#E8E4EE` off-white** Showcase section.
- **Scroll-linked Landing Story:**
  1. Full-screen black Hero with stair-stepped pixel greeting behind the rotating 3D particle bust (with mouse-scatter physics).
  2. Smooth shrink into a rounded black panel over `#E8E4EE` off-white with **5 floating panels** (resume/role cards, shortcut actions `S`/`C`/`R`, animated bar chart, self-typing command input, confirmation toast).
  3. Expand to full black + zoomed face close-up on the left for **Feature A** (resume-based questions + `Day/Week/Month` chart).
  4. **Particle dissolve** transitioning to **Feature B** mirrored (time-based bar chart + percentage tick-mark gauge).
- **Calm Interview Room:** Full-screen black, centered bust (no scroll effects, no mouse scatter) with live mouth articulation synced to `edge-tts` `WordBoundary` timestamps & audio energy, bottom-right `"You"` camera card, live captions, and top-pill timer/question progress.
- **Dark Report Page:** Composite tick-mark gauge, clickable `Key Moments` timestamps, 4 score cards (`Confidence`, `Technical Depth`, `Body Language`, `Relevance`), `"Not measured"` honesty rule, quoted evidence + one concrete fix per card, JSON download, Print/PDF, and saved local history.

## Environment Variables (`backend/.env`)

Copy [backend/.env.example](backend/.env.example) to `backend/.env`. **Never commit `backend/.env` to GitHub.**

| Variable | Required? | Where to Get Free Key | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Recommended (free) | [Google AI Studio](https://aistudio.google.com/apikey) | Primary LLM for grounded questions, natural follow-ups & rubric scoring |
| `GEMINI_MODEL` | Optional | Default: `gemini-2.5-flash` | Flash tier for generous free-tier limits |
| `GROQ_API_KEY` | Optional backup (free) | [Groq Console](https://console.groq.com/keys) | Backup LLM + Whisper Turbo fallback STT |
| `GROQ_LLM_MODEL` | Optional | Default: `llama-3.3-70b-versatile` | Fast open-weight backup model |
| `GROQ_WHISPER_MODEL` | Optional | Default: `whisper-large-v3-turbo` | Fallback audio transcription endpoint |
| `OPENROUTER_API_KEY` | Optional tertiary (free) | [OpenRouter Keys](https://openrouter.ai/keys) | Tertiary backup using `:free` router |
| `OPENROUTER_MODEL` | Optional | Default: `openrouter/free` | Auto-selects available free model |
| `EDGE_TTS_VOICE` | Optional (no key!) | Built-in free neural voice | Default: `en-US-AriaNeural` |
| `CORS_ORIGINS` | Optional | Default: localhost `5173` / `4173` | Allowed frontend origins |

## Quick Start (Windows PowerShell)

> Remember to use **`npm.cmd`** instead of `npm` on Windows PowerShell if execution policy blocks `npm.ps1`.

**Terminal 1 — Backend (FastAPI):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # then paste your GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Frontend (React + Vite):**
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173` in **Chrome** or **Edge**.

## Documentation

- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Dark particle-bust palette, typography, scroll choreography, and accessibility specs.
- [docs/RESEARCH.md](docs/RESEARCH.md) — Market gaps & free-tier comparison table (STT, TTS, avatar, tracking, LLM).
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System diagram, folder structure, data schemas, API routes & edge-case matrix.
- [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) — Observable-signal 0–100 rubrics & `"Not measured"` policy.
- [docs/PRIVACY_AND_LIMITS.md](docs/PRIVACY_AND_LIMITS.md) — Local-only video guarantee, external API data flow & free-tier caps.
- [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md) — Beginner troubleshooting guide.
