# System Architecture & Scalability Principles

InterviewMate uses a **local-first, stateless-backend** design so it stays easy for beginners to run while scaling cleanly to new roles, rubrics, charts, and LLM providers.

---

## 1. Data-Flow & Privacy Boundary

```mermaid
flowchart LR
    subgraph Browser["Browser (Local — Video Never Leaves Device)"]
        UI["React 18 + Vite UI"]
        CHARTS["Reusable SVG Charts\n(components/charts/*)"]
        CAM["WebRTC Camera & Mic"]
        MP["MediaPipe WASM\n(Gaze · Posture · Framing)"]
        STT_B["Web Speech API\n(Live Captions)"]
        BUST["Three.js ParticleBust\n(Female / Male + Lip-Sync)"]
        MIX["Silent Recording AudioContext\n(Mixes AI MP3 + Mic)"]
        IDB["IndexedDB Vault\n(Max 3 .webm Videos)"]
        LS["localStorage\n(Profile & Reports)"]
    end

    subgraph Server["FastAPI Proxy (Stateless · Keys Server-Side)"]
        API["REST Routes\n(health, resume, interview, speech, settings)"]
        PARSE["Resume Parser\n(pypdf / python-docx)"]
        LLM["LLM Fallback Chain\n(Gemini → Groq → OpenRouter)"]
        SCORE["Zero-Base Scorer\n(Rubric + Formula Math)"]
        TTS["Edge Neural TTS\n(MP3 + WordBoundary)"]
    end

    CAM --> MP
    CAM --> STT_B
    CAM --> MIX
    MP -->|"Numeric % only"| UI
    STT_B -->|"Text transcript"| UI
    UI --> CHARTS
    UI -->|"Resume / text / metrics"| API
    API --> PARSE
    API --> LLM
    API --> SCORE
    API --> TTS
    TTS -->|"Audio + timestamps"| BUST
    TTS -->|"Decoded bytes (silent)"| MIX
    MIX --> IDB
    UI --> LS
```

**Core Invariant:** Webcam frames and `.webm` recordings stay exclusively inside browser memory and `IndexedDB`. No backend endpoint accepts or stores raw video.

---

## 2. Scalable Folder Structure

```text
interview-mate/
├── render.yaml                   # One-click Render Docker backend config
├── backend/
│   ├── Dockerfile
│   ├── .env.example
│   ├── requirements.txt
│   └── app/
│       ├── main.py               # FastAPI app, CORS, router registration
│       ├── config.py             # Dynamic Settings + ENV_PATH + security flags
│       ├── models.py             # Pydantic schemas (Setup, Turn, Report)
│       ├── routes/
│       │   ├── health.py         # GET /api/health
│       │   ├── resume.py         # POST /api/resume/parse, /parse-text
│       │   ├── interview.py      # POST /api/interview/preview, /start, /turn, /finish
│       │   ├── speech.py         # POST /api/tts, /api/stt
│       │   └── settings.py       # GET/POST /api/settings/keys, POST /api/settings/keys/test
│       └── services/
│           ├── llm_client.py     # Pluggable JSON client (Gemini → Groq → OpenRouter)
│           ├── resume_parser.py  # In-memory PDF/DOCX extraction
│           ├── question_gen.py   # Grounded planner + 7 role banks
│           ├── interviewer.py    # Adaptive follow-up controller
│           ├── scorer.py         # Zero-base rubric + exact formula_breakdown
│           └── tts_service.py    # edge-tts MP3 + WordBoundary timestamps
└── frontend/
    ├── vercel.json
    └── src/
        ├── App.jsx               # Flow router (?view=questions|research|history|report|setup|profile)
        ├── index.css             # Semantic tokens, modular type scale, FAQ CSS
        ├── components/
        │   ├── Navbar.jsx        # Compact floating glass pill navigation
        │   ├── Logo.jsx
        │   ├── ParticleBust.jsx  # Three.js pixel-lattice bust (Female/Male)
        │   ├── EdgeCaseBanner.jsx
        │   └── charts/           # Reusable pure-SVG visualizations (0 extra deps)
        │       ├── ScoreRing.jsx
        │       ├── RubricRadarChart.jsx
        │       ├── TurnTrajectoryChart.jsx
        │       ├── SignalGauge.jsx
        │       ├── ArchitectureDiagram.jsx
        │       └── ResearchDiagrams.jsx
        ├── lib/                  # Pure logic modules decoupled from UI
        │   ├── api.js            # Fetch wrapper with timeouts & settings API
        │   ├── speech.js         # Dual-path audio player (live HTMLAudio + silent mixDest)
        │   ├── audioMetrics.js   # RMS tracking, WPM, fillers, continuation detection
        │   ├── vision.js         # MediaPipe FaceLandmarker + brightness checks
        │   ├── vault.js          # IndexedDB video vault (max 3 local videos)
        │   ├── profile.js        # Local candidate profile & progress history
        │   └── storage.js        # Draft setup & report localStorage helpers
        └── pages/
            ├── LandingPage.jsx
            ├── SetupPage.jsx
            ├── QuestionsPage.jsx
            ├── DeviceCheckPage.jsx
            ├── InterviewRoomPage.jsx
            ├── ReportPage.jsx
            ├── HistoryPage.jsx
            ├── ResearchPage.jsx
            └── ProfilePage.jsx
```

---

## 3. Architecture & Scalability Principles

1. **Pure Domain Separation (`lib/` vs `pages/` vs `components/charts/`)**
   - Every visual figure (`ScoreRing`, `RubricRadarChart`, `TurnTrajectoryChart`, `SignalGauge`, `ArchitectureDiagram`, `ResearchDiagrams`) is a stateless SVG component taking plain props — zero page-specific side effects and zero heavy chart libraries.
2. **Throttled Real-Time Loop Isolation**
   - High-frequency telemetry (`requestAnimationFrame` audio waveforms, WebGL bust rendering, scroll damping) writes directly to DOM/canvas refs or Three.js uniforms instead of triggering React re-renders. React text/state updates are throttled (`250ms` + hysteresis in `DeviceCheckPage`; integer-second checks in `InterviewRoomPage`).
3. **Dual-Path Reliable Audio**
   - Live speaker playback uses a pre-unlocked reusable `HTMLAudioElement` (`audioMode` race guard prevents silent failures across autoplay policies).
   - Recording simultaneously decodes MP3 bytes inside a **separate silent `AudioContext`** feeding `MediaStreamDestination`, so saved `.webm` files capture **both AI voice + candidate mic** without audio routing conflicts.
4. **Provider-Agnostic AI Adapter**
   - `llm_client.py` reads live `settings.*` dynamically on every call, allowing `/api/settings/keys` to activate keys immediately without server restarts and allowing zero-downtime fallback (`Gemini → Groq → OpenRouter → offline_fallback`).
5. **Security by Default for Key Management**
   - `GET /api/settings/keys` returns **masked hints only** (`••••abcd`).
   - `POST /api/settings/keys` permits updates from loopback clients (`127.0.0.1`, `::1`, `localhost`) only, unless `ALLOW_REMOTE_KEY_UPDATES=true` is explicitly set in a private deployment.
6. **Zero-Base Honesty Contract**
   - Missing signals return `measured: false` with an `unmeasured_reason` rather than guessed numbers.

---

## 4. API Reference

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Latency check, active LLM providers, TTS voice, STT fallback flag |
| `GET` | `/api/settings/keys` | Masked provider key status + env writability |
| `POST` | `/api/settings/keys` | Save/clear keys in memory & `backend/.env` (loopback-guarded) |
| `POST` | `/api/settings/keys/test` | Real minimal JSON ping to verify configured LLM key & latency |
| `POST` | `/api/resume/parse` | Parse uploaded PDF/DOCX in memory |
| `POST` | `/api/resume/parse-text` | Parse pasted resume text |
| `POST` | `/api/interview/preview` | Generate study questions for the standalone Questions Prep page |
| `POST` | `/api/interview/start` | Initialize session & grounded question plan |
| `POST` | `/api/interview/turn` | Decide adaptive follow-up or advance to next question |
| `POST` | `/api/interview/finish` | Compute zero-base rubric scores, verdicts, and formula math |
| `POST` | `/api/tts` | Synthesize Edge neural voice MP3 + `WordBoundary` timestamps |
| `POST` | `/api/stt` | Optional server audio transcription fallback (Gemini / Groq Whisper) |
