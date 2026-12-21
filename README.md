# InterviewMate

An AI mock interview website built to feel like a calm, real video interview — featuring **Female & Male 3D depth-grid particle interviewers** (`/models/interviewer-bust-female.jpg` & `/models/interviewer-bust-male.jpg` sampled onto a Three.js pixel lattice), Edge neural lip-synced voices, strict resume-grounded questions with **expected keyword rubrics**, **proctored fullscreen / F11 lockdown**, **adaptive local WebM recording stored privately in browser `IndexedDB`**, and zero-base factual scoring.

---

## Minimal API Keys Required

| Service | API Key Needed? | Free Limit / Details |
|---|---|---|
| **Interview LLM & Audio STT Fallback** | **`1` key recommended (`GEMINI_API_KEY`)** | Free tier from [Google AI Studio](https://aistudio.google.com/apikey) — powers grounded questions, follow-ups, semantic scoring, **and native audio STT fallback** if browser captions are blocked. *Still runs with strict offline keyword scoring at `0` keys.* |
| **Neural TTS (`edge-tts`)** | **0 keys** | 6 selectable free neural voices (`Aria`, `Sonia`, `Neerja`, `Andrew`, `Guy`, `Ryan`) paired with Female & Male 3D pixel portraits. |
| **Browser Live Captions (Web Speech API)** | **0 keys** | Built into Chrome & Edge. |
| **3D Particle Portraits** | **0 keys** | Stored locally in `frontend/public/models/interviewer-bust-female.jpg` and `interviewer-bust-male.jpg`. |
| **Face, Gaze & Posture Tracking (`MediaPipe`)** | **0 keys** | Apache-2.0, runs 100% inside your browser. |
| **Screen / Camera Recording & History Vault** | **0 keys** | Stored 100% locally in browser **`IndexedDB`** (`720p Standard` or `540p Compact` for 20-min+ sessions). |
| *Optional backups (`GROQ_API_KEY`, `OPENROUTER_API_KEY`)* | *0 required* | Automatic backup LLMs or Whisper fallback STT. |

Copy [backend/.env.example](backend/.env.example) → `backend/.env` and [frontend/.env.example](frontend/.env.example) → `frontend/.env.local` for production API testing (**never commit `.env` files**).

---

## What's Inside

1. **3D Scroll-Linked Landing** — Smooth damped scroll choreography opening with Hero -> **How It Works (4 Steps)** -> 3D tilted Showcase floating panels -> Resume AI -> Observable Scoring, followed by a transparent **Zero Video Upload Data-Flow Breakdown**, smooth aligned **FAQ Accordion**, and clean studio footer.
2. **Guided 3-Step Setup** — Role & optional JD, length (`5/10/20 min`), difficulty, focus, **female/male interviewer character**, 6 previewable neural voices, PDF/DOCX upload or pasted resume, `"Try sample"` helper, and live **Question Preview** showing source resume evidence and expected grading keywords.
3. **Above-the-Fold Device & Proctoring Gate** — Live webcam mirror + framing oval, mic oscilloscope + 3s loopback playback, speaker chime, lighting & MediaPipe face check, backend latency check, **recording quality toggle** (`720p Standard ~7 MB/min` / `540p Compact ~3.5 MB/min`), and prominent `Enter Full-Screen Interview` button.
4. **Proctored Full-Screen Interview Room** — Expressive 3D pixel interviewer (lip-sync, blinks, brow lift, attentive mic-driven lean), airy floating glass voice ribbon, live `● REC` byte meter, **strict F11 immediate exit & session lockdown**, fullscreen-exit pause guard, tab-switch / focus-loss / copy-paste integrity tracking, and emergency text fallback only when browser STT is unavailable.
5. **Local Recordings & Telemetry Vault (`History` tab)** — Clean header + live **`navigator.storage.estimate()` disk quota strip**, retains up to **3 recent seekable `.webm` videos** privately in browser **`IndexedDB`** alongside quality badge, proctoring status, vocal/vision signals, 4-dimension scores, full transcript, and violation log.
6. **Zero-Base Coaching Report** — Every question starts at **0/100** and earns marks strictly by matching expected concepts, reasoning, and concrete proof (empty/non-answers earn `0–4`, off-topic earns `0–18`, and good posture alone cannot inflate failed content scores). Shows inline **rubric formula weight tables**, **matched vs. missing keyword pills**, **reference strong answer outline**, per-question `/100` score, and **Proctoring & Integrity Status**.

---

## Quick Start (Windows PowerShell)

> Use **`npm.cmd`** instead of `npm` if PowerShell blocks `npm.ps1`.

```powershell
# Terminal 1 — Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # paste your 1 free GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm.cmd install
npm.cmd run dev
```

Open **`http://localhost:5173`** in Chrome or Edge.

---

## Deployment & Docs

Ready to deploy for free on **Render** (backend Docker via [render.yaml](render.yaml) + [backend/Dockerfile](backend/Dockerfile)) and **Vercel** (frontend via [frontend/vercel.json](frontend/vercel.json)).

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Step-by-step free Render + Vercel deployment guide
- [docs/RESEARCH_AND_EVIDENCE.md](docs/RESEARCH_AND_EVIDENCE.md) — Peer-reviewed studies (DOIs), AI training memory & API key guide
- [docs/TEST_QUESTIONS.md](docs/TEST_QUESTIONS.md) — Role-specific testable question bank, voice turn-taking & scoring scripts
- [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) — Zero-base keyword rubric & exact weights
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [docs/RESEARCH.md](docs/RESEARCH.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/PRIVACY_AND_LIMITS.md](docs/PRIVACY_AND_LIMITS.md) · [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md)
