# InterviewMate

An AI mock interview website built to feel like a calm, real video interview — featuring **Female & Male 3D depth-grid particle interviewers** (`/models/interviewer-bust-female.jpg` & `/models/interviewer-bust-male.jpg` sampled onto a Three.js pixel lattice), Edge neural lip-synced voices, strict resume-grounded questions, **local composite WebM recording stored privately in browser `IndexedDB`**, and evidence-backed factual scoring.

---

## Minimal API Keys Required

We engineered InterviewMate to use the **smallest possible number of keys**:

| Service | API Key Needed? | Free Limit / Details |
|---|---|---|
| **Interview LLM & Audio STT Fallback** | **`1` key recommended (`GEMINI_API_KEY`)** | Free tier from [Google AI Studio](https://aistudio.google.com/apikey) — powers grounded questions, follow-ups, scoring, **and native audio STT fallback** if browser captions are blocked. *Still boots in offline demo mode with `0` keys.* |
| **Neural TTS (`edge-tts`)** | **0 keys** | 6 selectable free neural voices (`Aria`, `Sonia`, `Neerja`, `Andrew`, `Guy`, `Ryan`) paired with Female & Male 3D pixel portraits. |
| **Browser Live Captions (Web Speech API)** | **0 keys** | Built into Chrome & Edge. |
| **3D Particle Portraits** | **0 keys** | Stored locally in `frontend/public/models/interviewer-bust-female.jpg` and `interviewer-bust-male.jpg`. |
| **Face, Gaze & Posture Tracking (`MediaPipe`)** | **0 keys** | Apache-2.0, runs 100% inside your browser. |
| **Screen / Camera Recording & History Vault** | **0 keys** | Stored 100% locally in browser **`IndexedDB`** — view, download, or delete anytime. |
| *Optional backups (`GROQ_API_KEY`, `OPENROUTER_API_KEY`)* | *0 required* | Only add if you want automatic backup LLMs or Whisper fallback STT. |

Copy [backend/.env.example](backend/.env.example) → `backend/.env` (**never commit `.env`**).

---

## What's Inside

1. **Zero-Reflow 60fps Scroll-Linked Landing** — Smooth damped scroll choreography opening with Hero -> **How It Works (4 Steps)** right at the top -> Showcase floating panels -> Resume AI -> Observable Scoring, followed by a transparent **Zero Video Upload Data-Flow Breakdown + Interactive FAQs** and an architectural studio footer.
2. **Strict Resume-Grounded Setup** — Guided 3-step configuration: Role & optional JD, length (`5/10/20 min`), difficulty, focus (`Balanced`, `Project Deep Dive`, `Technical`, `Behavioral`), **female/male interviewer character**, and 6 previewable neural voices. Resume upload (`PDF`/`DOCX` or pasted text) keeps questions strictly grounded with `"Try sample"` and live question preview.
3. **Device Check Gate** — Camera mirror + framing oval, live mic level meter, speaker chime, lighting & MediaPipe face check, backend latency check, and **Local Recording Mode** (`Studio Video + Mic`, `Screen + Mic`, or `Off`). Start stays blocked until Camera & Mic pass.
4. **Spontaneous Full-Screen Interview Room** — Centered expressive particle interviewer (live lip-sync when speaking, attentive mic-driven lean & glow while listening), `"You"` PiP, live captions, `● REC Local` composite studio recording, fullscreen guard, silence nudges, and API fallback (no distracting text editor popups during live conversation).
5. **Local Recordings & Telemetry Vault (`History` tab)** — Retains up to **3 recent seekable `.webm` videos** privately in browser **`IndexedDB`** alongside vocal signals (`WPM`, fillers, pauses), MediaPipe body-language signals, 4-dimension scores, transcript, and AI detection logs.
6. **Decoded Coaching Report** — Executive score ring + readiness band, inline decoded observable telemetry per competency card, honest `"Unmeasured"` flags when cameras/mics lack signal, `why_it_mattered` impact notes, and per-question **`correctness_verdict`** audits (`Correct`, `Partially Correct`, `Off-topic / Incorrect`) that strictly penalize wrong or nonsense answers.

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

- Portrait assets: local monochrome studio portraits (`/models/interviewer-bust-female.jpg`, `/models/interviewer-bust-male.jpg`) sampled into a 3D Three.js square-pixel relief grid.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [docs/RESEARCH.md](docs/RESEARCH.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) · [docs/PRIVACY_AND_LIMITS.md](docs/PRIVACY_AND_LIMITS.md) · [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md)
