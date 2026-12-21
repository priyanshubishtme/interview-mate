# InterviewMate

A calm, voice-only AI mock interview studio built to feel like a real video call — featuring **Female & Male 3D depth-grid pixel interviewers** (Three.js + Edge neural lip-sync), resume-grounded questions, a **standalone Question Prep sheet**, throttled **Device Check** self-tests, **dual-path local WebM recording** (AI voice + your mic mixed privately in `IndexedDB`), **animated SVG score visuals & radar/trajectory charts**, **peer-reviewed Research articles with conceptual diagrams**, and an in-app **local API Key Manager**.

---

## Core Pages & Flow

1. **Landing (`Home`)** — Dark obsidian hero (`INTERVIEW` Silkscreen + interactive 3D `ParticleBust`), scroll-linked **How It Works**, **Showcase**, **Resume AI**, **Observable Feedback**, a visual **Privacy by Architecture** data-flow diagram, collapsed-by-default **FAQ accordion**, and footer.
2. **Setup (`01 Role & Voice → 02 Resume`)** — Button-rich 2-step workbench (role presets or custom role, length `5/10/20 min`, difficulty, focus, Female/Male persona, 6 previewable neural voices, PDF/DOCX/paste resume). Live interviews never spoil upcoming questions.
3. **Questions (`?view=questions`)** — Dedicated standalone Question Prep window where you generate, edit, reorder, keyword-tag, undo, and export study questions (`Markdown` / `JSON`) **without spoiling a live mock**.
4. **Device Check** — Flicker-free live oscilloscope (60 fps canvas, throttled status text), `Test AI Voice`, `Test Speech-to-Text`, `Record 3s & Hear Mic`, lighting & MediaPipe face framing oval, backend latency check, and `720p Standard` / `540p Compact` local recording picker.
5. **Interview Room (Voice-Only)** — Fullscreen studio environment with subtle speaker-reactive ambient lighting, live captions, natural hands-free end-of-speech turn-taking (no typing box, no `Interrupt & Speak Now`), `F11` immediate lockdown, tab/focus/copy-paste integrity logging, and local AI+mic `.webm` recording.
6. **Report** — Animated SVG `ScoreRing` count-up, **4-axis `RubricRadarChart`**, **turn-by-turn `TurnTrajectoryChart`**, horizontal **ideal-zone `SignalGauge` meters** (`WPM`, filler %, gaze %, posture %), compact 2×2 dimension cards with expandable exact scoring math, and side-by-side Q&A verdict review.
7. **History (`Local Vault`)** — Gradient score trend chart, Dimension Averages bar summary, mixed-audio `.webm` playback (up to 3 local videos), accessible 3-tab inspector (`Signals & Scores`, `Transcript`, `Proctoring Log`), and one-click delete/clear.
8. **Research & API Keys** — Balanced 2×3 clickable library of peer-reviewed papers (each opening a full reader view with a **conceptual SVG scientific figure** + DOI link) plus a **Backend API Key Manager** (paste keys or import a `.env` file, save to `backend/.env`, view masked status, and test live LLM latency).
9. **Profile** — Clean local candidate profile (name, target role, goal, Start → Latest score trend, personal best, recurring missed concepts watchlist) — completely separate from API keys.

---

## Minimal API Keys Required

| Service | Key Required? | Notes |
|---|---|---|
| **LLM & Audio STT Fallback** | **`1` key recommended (`GEMINI_API_KEY`)** | Free tier from [Google AI Studio](https://aistudio.google.com/apikey). Add it directly in the **Research → API Keys** panel (writes to `backend/.env` locally) or set as a host env var. *Works in offline fallback mode at `0` keys.* |
| **Edge Neural TTS (`edge-tts`)** | **0 keys** | 6 selectable free neural voices with `WordBoundary` lip-sync timestamps. |
| **Live Captions (Web Speech API)** | **0 keys** | Built into Chrome & Edge. |
| **MediaPipe Tracking & IndexedDB Vault** | **0 keys** | Runs 100% locally in browser memory & storage. |
| *Optional backups (`GROQ_API_KEY`, `OPENROUTER_API_KEY`)* | *0 required* | Automatic failover chain: `Gemini → Groq → OpenRouter → Offline`. |

---

## Quick Start (Windows PowerShell)

> Use **`npm.cmd`** if PowerShell blocks `npm.ps1`.

```powershell
# Terminal 1 — FastAPI Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # optional — or import via Research -> API Keys UI
uvicorn app.main:app --reload --port 8000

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
- [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) — Zero-base scoring formula & anti-inflation caps
- [docs/RESEARCH_AND_EVIDENCE.md](docs/RESEARCH_AND_EVIDENCE.md) — Peer-reviewed studies & DOIs behind InterviewMate
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md) · [docs/TEST_QUESTIONS.md](docs/TEST_QUESTIONS.md)
