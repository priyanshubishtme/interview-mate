# Step 1 & 2: Market Research, Tool Comparison & Decisions

*Last verified via live web search on 2026-12-21.*

---

## 1. Existing AI Interview Products & Where They Fall Short

| Product | What It Does | Current Pricing (Verified) | Key Gaps / Where It Falls Short |
|---|---|---|---|
| **Final Round AI** | Live interview copilot + mock interviews + resume tools | Free setup (no copilot); **~$150/mo** monthly, ~$83/mo quarterly, $25/mo billed annually | Built around live "copilot" cheating risk; steep subscription lock-in & strict refund windows; real-time answers can feel generic or mistimed |
| **Yoodli** | AI speech coach tracking fillers, pacing, eye contact | Free capped at **5 roleplays lifetime**; Pro ~$8–$11/mo; Advanced ~$20–$28/mo | Focuses heavily on *how* you speak, not deep *technical correctness*; pivoted toward corporate sales roleplay rather than resume-grounded tech interviews |
| **Pramp (by Exponent)** | Peer-to-peer mock interviews | **5 free peer sessions/mo**; unlimited via Exponent (~$12–$20/mo) | ~20% peer no-show rate; inconsistent feedback quality depending on partner skill; scheduling friction (not on-demand) |
| **Interviewing.io** | Anonymous mocks with senior/FAANG engineers | **$179–$339+ per session**; bundles ~$2,000 | Prohibitive cost for high-frequency practice; limited scheduling; focused mainly on senior SWE interviews |

### InterviewMate's Opportunity

- **Free-tier first & on-demand**: Practice anytime without subscriptions or peer no-shows.
- **Feels like a real video call**: Animated, speaking interviewer in a distraction-free studio instead of a text chat box.
- **Strictly resume-grounded**: Questions come from *your actual resume* + role/JD — never invented projects or claims.
- **Observable, honest feedback**: Combines speech delivery, technical depth, body language, and relevance with exact quotes/timestamps and explicitly reports **"Not measured"** instead of hallucinating scores.
- **Privacy-respecting**: Raw video stays in the browser.

---

## 2. Category-by-Category Comparison

### A. Speech-to-Text (STT)

| Option | Free Tier / Cost | Pros | Cons / Limits |
|---|---|---|---|
| **Web Speech API** (browser-native) | **100% Free** | Zero setup, instant streaming captions, no API key | Chrome/Edge best; Firefox/Safari spotty; uses browser vendor's cloud; no SLA |
| **Groq Whisper** (`large-v3-turbo`) | **Free tier** (rate-limited RPM/RPD & audio-hour caps); paid ~$0.04/hr | Extremely fast & accurate; handles accents well | Not true real-time streaming; strict free-tier daily audio caps; audio leaves device |
| **Deepgram** (Nova-3) | **$200 free signup credit** (non-expiring); then ~$0.0043–$0.0077/min | True low-latency streaming WebSocket; filler words & punctuation | Requires account signup; credits eventually run out; audio leaves device |
| **AssemblyAI** | **$50 free credit** (~185 hrs batch / ~333 hrs stream); then ~$0.15+/hr | Strong diarization & streaming | Eventually paid; extra key to manage |
| **OpenAI Whisper API** | **No free tier** ($0.006/min / $0.36/hr) | Simple, reliable | Paid from minute 1 |

### B. Text-to-Speech (TTS)

| Option | Free Tier / Cost | Pros | Cons / Limits |
|---|---|---|---|
| **`edge-tts`** (Python) | **100% Free, no key** | Natural Microsoft neural voices; emits exact **`WordBoundary` timestamps** for lip-sync | Unofficial wrapper of Edge Read Aloud endpoint — could throttle or break, so needs a fallback |
| **Web Speech Synthesis** (`window.speechSynthesis`) | **100% Free** (OS-local) | Works offline, instant, zero backend | Voice quality varies heavily across Windows/macOS/Android; weaker lip-sync timing |
| **Kokoro-82M** (Apache-2.0) | **Free self-hosted** or ~$0.60–$0.99 / 1M chars via cloud API | Open-weight, commercial-safe, high quality | Heavier local Python setup (PyTorch/ONNX) for a beginner |
| **Cartesia (Sonic)** | **20,000 credits/mo free** (~27 mins); Pro $5/mo | Ultra-low latency | Free tier is non-commercial & short for repeated mocks |
| **ElevenLabs** | **10,000 credits/mo free** (~10 mins); Starter ~$5–$6/mo, Creator $22/mo | Industry-best realism | Very tight free allowance (~1 mock interview per month); non-commercial free tier |
| **OpenAI TTS** | **No free tier** ($15–$30 / 1M chars; legacy models transitioning to Realtime) | Simple API | Paid from character 1 |

### C. AI Interviewer Avatar (2D vs 3D vs Cloud Video)

| Option | Free Tier / Cost | Pros | Cons / Limits |
|---|---|---|---|
| **Custom 2D Vector/Canvas Avatar Rig** (MVP) | **100% Free** | Tiny bundle, runs on any laptop, exact lip-sync from `edge-tts` `WordBoundary` + Web Audio energy, blinks, gaze parallax, zero cloud latency | Stylized rather than photorealistic |
| **Rive** (2D State Machine) | Free editor tier + free open-source runtime | Very slick 2D animation states | Extra design tool to learn for a beginner |
| **Three.js + VRM/GLB** (`TalkingHead`) | **100% Free** (open source) | Full 3D head/shoulders with ARKit visemes | Heavier WebGL assets (10–30 MB), trickier rig/lighting setup for beginners; good future upgrade |
| **Simli** (WebRTC streaming avatar) | **50 free min/mo** (+ signup credit); Hobby $10/mo (1,000 min) | Realistic streaming video face, ~150–300 ms latency | 1 concurrent session free; external video API; 50 min/mo is only ~2 full mocks |
| **HeyGen** | ~3 short watermarked trial videos/mo; Creator ~$29/mo | Very photorealistic | Expensive & slow for live turn-by-turn mocks |
| **D-ID** | Short trial only | Talking-photo API | Paid quickly; robotic head motion at low tiers |

### D. Face, Gaze & Pose Tracking (In-Browser)

| Option | Free Tier / Cost | Pros | Cons / Limits |
|---|---|---|---|
| **`@mediapipe/tasks-vision`** (`FaceLandmarker` + `PoseLandmarker` Lite) | **100% Free (Apache-2.0)** | Runs 100% in browser (WASM + WebGL GPU); **478 3D landmarks incl. 10 iris points** + **52 ARKit blendshapes** + shoulder/upper-body pose; ~2–3 MB runtime + ~3.8 MB face model + ~3 MB pose lite model | First load downloads ~10 MB of WASM/models (cached after); gaze is estimated geometrically, not clinical eye tracking |
| **TensorFlow.js** (`face-landmarks-detection`) | Free | Well-known ecosystem | Generally slower/heavier than MediaPipe Tasks Vision for simultaneous face + pose |
| **`face-api.js`** | Free (older) | Easy API | Unmaintained, lacks iris & pose tracking |
| **WebGazer.js** | Free | Explicit calibration for screen gaze | Requires annoying calibration step, less reliable for head posture/framing |

### E. LLM (Questions, Follow-Ups & Evidence-Backed Scoring)

| Option | Free Tier / Cost | Pros | Cons / Limits |
|---|---|---|---|
| **Google Gemini API (AI Studio)** — Flash tier | **Free tier ($0)**, generous RPM/RPD for Flash models (check live quotas in AI Studio; resets midnight PT) | Fast, strong JSON structured output, beginner-friendly Python SDK, no credit card | **Free tier privacy note:** Google may use free-tier prompts/outputs to improve products (never send raw video; strip unnecessary PII from resumes where possible) |
| **Groq API** | **Free tier ($0)** (~10 RPM / ~100 RPD per free model; strict token caps) | Blazingly fast inference; great backup | Tighter daily limits during long mock sessions |
| **OpenRouter (`:free` models)** | **Free tier ($0)**: 20 RPM / **50 RPD** (jumps to 1,000 RPD after $10 lifetime credit) | Unified OpenAI-compatible fallback across multiple free models | Free model lineup rotates; 50 RPD default is modest |
| **Local Ollama** | **100% Free & fully private** | Zero data leaves laptop | Needs strong RAM/GPU; too slow/complex as default for beginners |

---

## 3. Step 2: Final Decision Table

| Component | Chosen Option | Why | Cost | Alternative (Upgrade / Fallback) |
|---|---|---|---|---|
| **Backend** | Python **FastAPI** + `uvicorn` | Beginner-friendly, async streaming, auto `/docs`, single `.env` for keys | $0 | Flask (simpler sync) or Node/Express |
| **Frontend** | **React + Vite** + Tailwind CSS | Fast, modular, huge community, crisp control over video/canvas/motion | $0 | Plain HTML/JS (harder to scale across 5 pages) |
| **STT** | **Web Speech API** (live captions) + **Groq Whisper Turbo** (optional accurate fallback) | Instant zero-cost captions in Chrome/Edge; reliable fallback for non-Chromium browsers or final transcript cleanup | $0 (free tier limits apply) | Deepgram Nova-3 ($200 free credit) |
| **TTS** | **`edge-tts`** (neural voices + `WordBoundary`) with **Web Speech Synthesis** fallback | Best free voice quality *plus* exact word timestamps for lip-sync; automatic fallback if Edge endpoint is blocked | $0 | Kokoro-82M (self-hosted) or Cartesia/ElevenLabs |
| **Avatar** | **2D Interactive SVG/Canvas Character Rig** | Smooth lip-sync, eye blinks, head sway, breathing, zero latency, zero GPU/cloud cost, visually cohesive with the app | $0 | Simli (50 free min/mo realistic WebRTC) or Three.js + VRM |
| **Face & Pose Tracking** | **`@mediapipe/tasks-vision`** (`FaceLandmarker` + `PoseLandmarker` Lite) | 100% local in browser; video never leaves device; iris landmarks + blendshapes + posture shoulders | $0 (Apache-2.0) | Face-only Lite mode on low-power laptops |
| **LLM** | **Gemini API (Flash)** via backend proxy + pluggable **Groq / OpenRouter** adapter | Strong structured JSON, fast turn latency, generous free tier, easy swap via `.env` | $0 (free tier limits apply) | Local Ollama (maximum privacy) |
| **Resume Parsing** | **`pypdf`** + **`python-docx`** | Tiny, pure-Python, handles PDF/DOCX locally with clear error messages for scanned PDFs | $0 | `pdfplumber` (better multi-column tables) |
| **Persistence** | Browser `localStorage`/`IndexedDB` + in-memory session state | Zero DB setup for beginners; transcripts stay local on user's machine | $0 | SQLite via SQLModel (optional later) |
