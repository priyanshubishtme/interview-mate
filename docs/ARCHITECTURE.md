# System Architecture, Data Model & Build Plan

## 1. High-Level Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (Local — Raw Video Stays Here)"]
        UI["React + Vite UI"]
        CAM["WebRTC Camera & Mic"]
        MP["MediaPipe Tasks Vision\n(FaceLandmarker + PoseLandmarker)"]
        STT_B["Web Speech API\n(Live Captions)"]
        AVATAR["2D SVG/Canvas Avatar\n(Lip-Sync + Idle Life)"]
        AUDIO["Web Audio API\n(Mic Meter + Amplitude)"]
        STORE["localStorage / IndexedDB\n(Session & Report History)"]
    end

    subgraph Server["FastAPI Backend (Local Python Server)"]
        API["REST Endpoints"]
        PARSE["Resume Parser\n(pypdf / python-docx)"]
        LLM["LLM Adapter\n(Gemini Flash / Groq / OpenRouter)"]
        TTS["TTS Adapter\n(edge-tts + WordBoundary)"]
        STT_S["STT Fallback\n(Groq Whisper Turbo)"]
    end

    subgraph External["External APIs (Text/Audio Only — No Video)"]
        GEM["Gemini / Groq / OpenRouter"]
        EDGE["Edge Neural TTS"]
    end

    CAM --> MP
    CAM --> AUDIO
    CAM --> STT_B
    MP -->|"Numeric telemetry only\n(gaze %, posture, blink, framing)"| UI
    AUDIO -->|"RMS volume & pauses"| UI
    STT_B -->|"Transcript text"| UI
    UI -->|"Resume file (in-memory parse)"| API
    API --> PARSE
    UI -->|"Text turns + telemetry summary"| API
    API --> LLM --> GEM
    API --> TTS --> EDGE
    UI -.->|"Optional fallback audio clip"| STT_S --> GEM
    TTS -->|"MP3 + word timestamps"| AVATAR
    UI --> STORE
```

**Core Privacy Boundary:** Raw video frames (`getUserMedia`) are processed exclusively in the browser by MediaPipe and Canvas brightness checks. **No video frame is ever uploaded, logged, or stored.**

---

## 2. Folder Structure

```text
interview-mate/
├── README.md
├── .gitignore
├── docs/
│   ├── RESEARCH.md
│   ├── DESIGN_SYSTEM.md
│   ├── ARCHITECTURE.md
│   ├── SCORING_RUBRIC.md
│   ├── PRIVACY_AND_LIMITS.md
│   └── SETUP_WINDOWS.md
├── backend/
│   ├── .env.example              # Placeholder API keys (never commit .env)
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py
│       ├── main.py               # FastAPI app, CORS, /api/health, router mounts
│       ├── config.py             # Loads .env settings safely
│       ├── models.py             # Pydantic schemas (Setup, Turn, Telemetry, Report)
│       ├── routes/
│       │   ├── resume.py         # POST /api/resume/parse
│       │   ├── interview.py      # POST /api/interview/start, /turn, /finish
│       │   ├── speech.py         # POST /api/tts, POST /api/stt (fallback)
│       │   └── health.py         # GET /api/health (ping/internet check + active provider)
│       └── services/
│           ├── resume_parser.py  # pypdf + python-docx extraction (never writes raw PDF permanently)
│           ├── llm_client.py     # Pluggable Gemini / Groq / OpenRouter JSON client
│           ├── question_gen.py   # Role + resume grounded interview planner
│           ├── interviewer.py    # Next-turn follow-up controller
│           ├── scorer.py         # 4-dimension rubric + evidence verifier
│           └── tts_service.py    # edge-tts MP3 + WordBoundary timestamps
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx               # Flow router: landing -> setup -> check -> room -> report
        ├── index.css             # Design tokens, typography, grain, motion curves
        ├── lib/
        │   ├── api.js            # Typed fetch wrapper + friendly API error handling
        │   ├── speech.js         # Web Speech STT + SpeechSynthesis fallback + audio player
        │   ├── audioMetrics.js   # Mic level meter, silence timer, WPM, filler counter, steadiness
        │   ├── vision.js         # MediaPipe FaceLandmarker + PoseLandmarker + lighting check
        │   └── storage.js        # localStorage / IndexedDB save & export report
        ├── components/
        │   ├── Navbar.jsx
        │   ├── InterviewerAvatar.jsx   # 2D SVG/Canvas lip-synced character rig
        │   ├── CameraPreview.jsx       # Mirrored camera + framing oval + no-face indicator
        │   ├── StatusPill.jsx          # Glass status badge + SVG progress ring
        │   ├── EdgeCaseBanner.jsx      # Fullscreen exit, silence, permission, offline banners
        │   └── ScoreCard.jsx
        └── pages/
            ├── LandingPage.jsx
            ├── SetupPage.jsx
            ├── DeviceCheckPage.jsx
            ├── InterviewRoomPage.jsx
            └── ReportPage.jsx
```

---

## 3. Core Data Models (Pydantic & JS JSON)

### `ResumeProfile`
```json
{
  "raw_text": "string (truncated safely, e.g., max 12,000 chars)",
  "candidate_name": "string | null",
  "skills": ["Python", "FastAPI", "React"],
  "projects": [
    {
      "name": "Project Name from Resume",
      "summary": "Exact fact extracted from resume",
      "tech": ["..."]
    }
  ],
  "experience": [
    {
      "role": "Role Title",
      "company": "Company Name",
      "highlights": ["Exact bullet summary"]
    }
  ],
  "education": ["..."]
}
```
*Strict grounding rule:* Every project, company, or skill passed to question generation must appear verbatim in `raw_text`. If the resume is empty or unreadable (e.g., scanned image PDF), the UI flags it and lets the user paste plain text instead of inventing details.

### `InterviewConfig`
```json
{
  "role": "Junior Frontend Developer",
  "job_description": "optional string",
  "length_minutes": 10,
  "difficulty": "junior | mid | senior",
  "question_count": 6
}
```

### `QuestionPlanItem`
```json
{
  "id": "q1",
  "order": 1,
  "category": "intro | resume_project | technical | behavioral | closing",
  "text": "Spoken question text",
  "source_evidence": "Which resume line or role requirement inspired this question",
  "max_followups": 1
}
```

### `TurnRecord`
```json
{
  "turn_id": "t1",
  "question_id": "q1",
  "is_followup": false,
  "question_text": "...",
  "answer_text": "...",
  "started_at_sec": 12.4,
  "ended_at_sec": 68.1,
  "speech_metrics": {
    "duration_sec": 55.7,
    "word_count": 124,
    "wpm": 133.5,
    "filler_count": 3,
    "filler_words": { "um": 2, "like": 1 },
    "long_pauses": 1,
    "longest_pause_sec": 3.4,
    "pitch_or_volume_cv": 0.24
  },
  "vision_metrics": {
    "measured": true,
    "face_detected_ratio": 0.96,
    "eye_contact_ratio": 0.78,
    "posture_upright_ratio": 0.88,
    "head_stability_score": 0.82,
    "fidget_events": 1,
    "framing_ok_ratio": 0.94,
    "unmeasured_reasons": []
  }
}
```

### `InterviewReport`
```json
{
  "session_id": "uuid",
  "created_at": "ISO timestamp",
  "config": {},
  "overall_summary": "2–3 crisp, encouraging sentences",
  "dimensions": {
    "confidence": { "score": 78, "measured": true, "reason": null, "signals": {}, "evidence": [], "one_fix": "..." },
    "technical_depth": { "score": 82, "measured": true, "reason": null, "signals": {}, "evidence": [], "one_fix": "..." },
    "body_language": { "score": 74, "measured": true, "reason": null, "signals": {}, "evidence": [], "one_fix": "..." },
    "relevance": { "score": 86, "measured": true, "reason": null, "signals": {}, "evidence": [], "one_fix": "..." }
  },
  "key_moments": [
    { "timestamp_sec": 12, "label": "Introduction", "question_id": "q1" }
  ],
  "question_reviews": [
    {
      "question_id": "q1",
      "question_text": "...",
      "answer_snippet": "...",
      "tags": ["Clear structure", "Specific example"],
      "evidence_note": "...",
      "one_fix": "..."
    }
  ]
}
```

---

## 4. API Endpoints

| Method | Path | Purpose | External Call? |
|---|---|---|---|
| `GET` | `/api/health` | Latency/internet check, active LLM & TTS provider status (never exposes keys) | No |
| `POST` | `/api/resume/parse` | Parse uploaded PDF/DOCX in memory → structured `ResumeProfile` | LLM optional for clean extraction (text only) |
| `POST` | `/api/interview/start` | Generate grounded question plan (`intro`, `resume_project`, `technical`, `behavioral`, `closing`) | Yes (LLM, text only) |
| `POST` | `/api/interview/turn` | Take candidate transcript + history → decide natural follow-up OR next planned question | Yes (LLM, text only) |
| `POST` | `/api/tts` | Synthesize interviewer speech → MP3 bytes (base64) + `WordBoundary` array for lip-sync | Yes (`edge-tts`) |
| `POST` | `/api/stt` | Optional fallback audio transcription when browser Web Speech API is unavailable | Yes (Groq Whisper) |
| `POST` | `/api/interview/finish` | Score all 4 dimensions using deterministic signal metrics + LLM rubric evaluation | Yes (LLM, text + numbers only) |

---

## 5. Edge-Case Handling Matrix

| Edge Case | Detection | App Response |
|---|---|---|
| **Camera/mic permission denied** | `NotAllowedError` / `PermissionDeniedError` | Friendly step-by-step banner explaining how to re-enable browser permissions; block starting until camera & mic pass; offer retry button |
| **Fullscreen exited mid-interview** | `fullscreenchange` listener | Pause silence timer, show calm glass banner `"Fullscreen paused — return to stay focused"` with one-click `Re-enter Fullscreen` (or continue windowed if user prefers) |
| **No face detected** | MediaPipe `faceLandmarks.length === 0` for > 2.5 s | Non-blocking amber indicator on `"You"` PiP (`"Face not visible — step into frame"`); pause eye-contact accumulation and exclude missing frames from ratio (if `< 20%` valid frames, mark Body Language as `Not measured`) |
| **Long silence while answering** | Audio RMS below threshold for > 5 s / > 10 s | At 5 s: gentle caption `"Take your time — click Done Speaking when ready"`; at 10 s: interviewer offers a brief, supportive nudge (`"Would you like me to rephrase the question?"`) |
| **API failure / rate limit (429 / 5xx / timeout)** | Fetch timeout (15 s) or HTTP error | Automatic fallback chain: Gemini → Groq/OpenRouter; `edge-tts` → Web Speech Synthesis; if all fail, keep transcript safely in browser and show retry button with clear plain-English error (never lose an interview!) |
| **Unreadable / scanned PDF resume** | Extracted text `< 80` chars | Clear warning asking user to upload a text-based PDF/DOCX or paste resume text directly |
| **Browser lacks Web Speech API** | `!('SpeechRecognition' in window \|\| 'webkitSpeechRecognition' in window)` | Seamlessly switch to push-to-talk `MediaRecorder` + backend `/api/stt` (Groq Whisper) fallback, plus typed-answer emergency box |

---

## 6. Build Phases (Approval-Gated)

After every phase: run in the browser, verify zero console/network errors, commit locally every ~200 lines, show what works, and wait before starting the next phase.

- **Phase (a) — Setup & Device Check:** Scaffold FastAPI + React/Vite, Landing page, Role/JD/Length/Difficulty setup, resume file upload shell, live Device Check (camera, mic meter, speaker chime, brightness/basic framing, backend ping check), strict start gate.
- **Phase (b) — Resume Parsing & Question Generation:** Real `pypdf`/`python-docx` parsing, grounded LLM question planner (intro → resume projects → technical → 1–2 behavioral → closing), preview card proving zero hallucinated facts.
- **Phase (c) — Voice Interview Loop:** Full-screen dark studio, Web Speech STT live captions + push-to-talk fallback, `edge-tts` audio playback + SpeechSynthesis fallback, natural follow-up loop, all edge-case banners.
- **Phase (d) — Animated Lip-Sync Avatar:** Custom 2D SVG/Canvas interviewer character with `WordBoundary` viseme lip-sync + audio RMS fallback, blinks, breathing, head tilt/gaze parallax, Speaking/Thinking/Listening states.
- **Phase (e) — In-Browser Body Language Tracking:** MediaPipe `FaceLandmarker` + `PoseLandmarker` Lite, eye-contact estimate (iris + head pose), shoulder posture, head stability, fidget count, framing check, live debug toggle.
- **Phase (f) — Scoring & Report:** Observable-signal metrics (WPM, fillers, pauses, voice steadiness), LLM rubric scoring with strict evidence quotes, screenshot-inspired Report UI (`Key moments`, 4 icon cards, right Q&A rail, blue feedback card, `"Not measured"` honesty rule, JSON/print export).
- **Phase (g) — Polish to Match References:** Motion curve tuning, subtle grain, responsive layout check (desktop + tablet + mobile), `prefers-reduced-motion` pass, end-to-end smoke test & final README update.
