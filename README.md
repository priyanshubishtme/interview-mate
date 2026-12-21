# InterviewMate

An AI mock interview website built to feel like a calm, real video interview — featuring a **3D depth-grid human particle bust** (`/models/interviewer-bust.jpg` sampled onto a 208×208 Three.js pixel lattice), neural lip-synced voice, strict resume-grounded questions, **local screen/camera recording stored privately in browser `IndexedDB`**, and evidence-backed scoring.

---

## Minimal API Keys Required

We engineered InterviewMate to use the **smallest possible number of keys**:

| Service | API Key Needed? | Free Limit / Details |
|---|---|---|
| **Interview LLM & Audio STT Fallback** | **`1` key recommended (`GEMINI_API_KEY`)** | Free tier from [Google AI Studio](https://aistudio.google.com/apikey) — powers grounded questions, follow-ups, scoring, **and native audio STT fallback** if browser captions are blocked. *Still boots in offline demo mode with `0` keys.* |
| **Neural TTS (`edge-tts`)** | **0 keys** | 6 selectable free neural voices (`Aria`, `Sonia`, `Neerja`, `Andrew`, `Guy`, `Ryan`) paired with Female & Male 3D pixel portraits. |
| **Browser Live Captions (Web Speech API)** | **0 keys** | Built into Chrome & Edge. |
| **3D Particle Bust (`interviewer-bust.jpg`)** | **0 keys** | Stored locally in `frontend/public/models/interviewer-bust.jpg` (zero-reflow 208×208 3D grid shader). |
| **Face, Gaze & Posture Tracking (`MediaPipe`)** | **0 keys** | Apache-2.0, runs 100% inside your browser. |
| **Screen / Camera Recording & History Vault** | **0 keys** | Stored 100% locally in browser **`IndexedDB`** — view, download, or delete anytime. |
| *Optional backups (`GROQ_API_KEY`, `OPENROUTER_API_KEY`)* | *0 required* | Only add if you want automatic backup LLMs or Whisper fallback STT. |

Copy [backend/.env.example](backend/.env.example) → `backend/.env` (**never commit `.env`**).

---

## What's Inside

1. **Zero-Reflow 60fps Scroll-Linked Landing** — Frame-rate-independent inertia scrolling driving GPU `clip-path` & `transform` directly without React re-renders, giant pixel greeting behind the 3D particle portrait, rich dark `#12101A` Showcase with 5 floating panels, zoomed Feature A (`Day/Week/Month` chart), smooth dissolve → mirrored Feature B (`%` tick-mark gauge), and a 4-column studio footer.
2. **Strict Resume-Grounded Setup** — Choose role, optional JD, length (`5/10/20 min`), difficulty, **focus** (`Balanced`, `Project Deep Dive`, `Technical`, `Behavioral`), and **interviewer voice** with preview. Resume upload (`PDF`/`DOCX` or pasted text) is **required by default** (`resume_only = true`) so questions never invent fake projects. Includes an explicit `"Try sample"` button for quick testing.
3. **Device Check Gate** — Camera mirror + framing oval, live mic level meter, speaker chime, lighting & MediaPipe face check, backend latency check, and **Local Recording Mode** (`Camera + Mic` / `Screen + Mic` / `Off`). Start stays blocked until Camera & Mic pass.
4. **Calm Full-Screen Interview Room** — Centered particle bust (subtle normal shimmer, NO aggressive scatter, live lip-sync), `"You"` PiP, live captions, `● REC Local` badge, and full edge-case handling (fullscreen exit, permission denial, no face detected, silence nudges, API retry).
5. **Local Recordings & Telemetry Vault (`History` tab)** — Stored 100% in browser **`IndexedDB`**: replay your `.webm` video beside the complete timestamped transcript and live **AI Detection Event Log** (`face_lost`, `dim_lighting`, `interviewer_speaking`, etc.), download video/JSON, delete individual sessions, or clear all local data in one click.
6. **Evidence-Backed Report** — Dark lavender/lime charts, composite tick-mark gauge, clickable `Key moments`, 4 score cards (`Confidence`, `Technical Depth`, `Body Language`, `Relevance`), `"Not measured"` honesty rule, quoted evidence + one concrete fix per card.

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

## Credits & Docs

- Portrait asset: local monochrome studio bust (`/models/interviewer-bust.jpg`) sampled into a 3D Three.js square-pixel relief grid.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [docs/RESEARCH.md](docs/RESEARCH.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) · [docs/PRIVACY_AND_LIMITS.md](docs/PRIVACY_AND_LIMITS.md) · [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md)
