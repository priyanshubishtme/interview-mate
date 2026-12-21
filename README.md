# InterviewMate

An AI mock interview web app built to feel like a real video interview — not a text chatbot.

> **Status:** Planning & documentation complete (Step 3). Awaiting approval before building Phase (a): Setup & Device Check.

## What It Does

1. **Landing page** — Clear value proposition, privacy promise (video stays in the browser), and one-click start.
2. **Setup** — Choose or enter a job role (+ optional job description), upload a resume (`PDF` or `DOCX`), and pick interview length and difficulty.
3. **Device check** — Camera preview, live mic level meter, speaker test, lighting & face-position check, and internet speed/latency check. Starting is blocked until camera and mic pass.
4. **Full-screen interview room** — Dark, distraction-free video studio with an animated, lip-synced AI interviewer, your camera PiP, live captions, natural follow-up questions, and robust edge-case handling (fullscreen exit, permission denial, no face detected, silence, API failure).
5. **Evidence-backed report** — Scores out of 100 across **Confidence**, **Technical Depth**, **Body Language**, and **Relevance**, with exact transcript moments, timestamps, and one concrete fix per dimension. Unmeasurable signals are marked **"Not measured"** instead of guessed.

## Tech Stack (Beginner-Friendly & Free-Tier First)

| Layer | Chosen Tool | Why | Cost / Free Tier |
|---|---|---|---|
| **Backend** | Python **FastAPI** + `uvicorn` | Simple, readable, great for AI/audio APIs, automatic `/docs` API tester | Free (local) |
| **Frontend** | **React + Vite** (JavaScript, Tailwind CSS) | Fast dev server, easy components, clean UI matching references | Free (local) |
| **Speech-to-Text (STT)** | **Web Speech API** (primary live captions) + **Groq Whisper Large v3 Turbo** (fallback/accurate transcription) | Instant zero-cost live captions; accurate fallback for non-Chromium browsers | Free (browser) + Groq free tier rate-limited |
| **Text-to-Speech (TTS)** | **`edge-tts`** (neural voices + `WordBoundary` timestamps) with **Web Speech Synthesis** fallback | Free natural neural voice AND exact word timing for lip-sync | Free (unofficial Edge endpoint; fallback built in) |
| **AI Avatar** | **2D Interactive SVG/Canvas Rig** (MVP) driven by `edge-tts` word boundaries + Web Audio energy | Zero GPU/cloud cost, instant load, crisp lip-sync, eye blinks, idle breathing & gaze parallax | Free (in-browser) |
| **Face & Pose Tracking** | **`@mediapipe/tasks-vision`** (`FaceLandmarker` + `PoseLandmarker` Lite) | Runs 100% locally in browser via WASM/WebGL; 478 face + iris landmarks & 52 blendshapes | Free (Apache-2.0) |
| **LLM** | **Google Gemini API** (Flash model via AI Studio) with **Groq** / **OpenRouter** free fallback | Generous free tier, strong JSON structured output, easy Python SDK | Free tier (data may be used by Google on free tier) |
| **Resume Parsing** | `pypdf` + `python-docx` | Lightweight, pure-Python, runs locally | Free |
| **Storage** | Browser `localStorage` / `IndexedDB` + in-memory FastAPI session (optional SQLite later) | Zero database setup for beginners; raw video never uploaded | Free |

## Documentation Index

- [docs/RESEARCH.md](docs/RESEARCH.md) — Competitor analysis (Final Round AI, Yoodli, Pramp, Interviewing.io) & current pricing/limits comparison across STT, TTS, avatars, tracking, and LLMs.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Visual style synthesis from the attached screenshot and motion references (colours, typography, layout, motion tokens, accessibility).
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, data flow, folder structure, data models, API endpoints, edge-case matrix, and phased build plan.
- [docs/SCORING_RUBRIC.md](docs/SCORING_RUBRIC.md) — Observable-signal scoring rubrics (0–100) for all 4 dimensions, evidence rules, and "Not measured" policy.
- [docs/PRIVACY_AND_LIMITS.md](docs/PRIVACY_AND_LIMITS.md) — Exactly what stays in the browser, what leaves to external APIs, free-tier limits, and security rules.
- [docs/SETUP_WINDOWS.md](docs/SETUP_WINDOWS.md) — Beginner step-by-step setup guide for Windows PowerShell (including the `npm.cmd` execution-policy tip).

## Build Phases

- **Phase (a)** — Setup & Device Check (landing page, role/JD/resume upload UI, camera/mic/speaker/lighting/face/internet gate)
- **Phase (b)** — Resume Parsing & Question Generation (strictly grounded in resume + role)
- **Phase (c)** — Voice Interview Loop (full-screen room, STT, TTS, live captions, follow-up engine, edge-case handling)
- **Phase (d)** — Animated Lip-Sync Avatar (2D character rig synced to word boundaries + audio amplitude + idle life)
- **Phase (e)** — In-Browser Body Language Tracking (MediaPipe FaceLandmarker + PoseLandmarker, lighting & framing checks)
- **Phase (f)** — Scoring Engine & Report View (rubric scoring, key moments timeline, evidence cards, concrete fixes)
- **Phase (g)** — Polish to Match References (motion tuning, responsive checks, reduced-motion verification, final QA)

## Repository Safety

- Keep all API keys inside `backend/.env` (never commit `.env` or hardcode keys in `frontend/`).
- Video is **never** uploaded to the backend or any external service.
