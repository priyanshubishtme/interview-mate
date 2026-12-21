# Privacy, External Data Flow & Free-Tier Limits

## 1. Exact Data Boundary

| Data Type | Leaves Your Device? | Destination | Stored? |
|---|---|---|---|
| **Webcam frames & face landmarks** | **No** | MediaPipe WASM in browser RAM | Never uploaded or saved remotely |
| **Local `.webm` video recordings (AI voice + mic)** | **No** | Browser `IndexedDB` vault (max 3 recent videos) | View, download, or delete anytime in **History** |
| **Candidate Profile (name, role, goal, watchlist)** | **No** | Browser `localStorage` | Edit or reset anytime in **Profile** |
| **Live speech captions** | Browser vendor cloud (Chrome/Edge Web Speech API) | Transcript text only sent to backend | Stored locally in report JSON |
| **Fallback voice clip (`/api/stt`)** | Only when browser STT fails AND a key is set | FastAPI → Gemini / Groq Whisper | Not persisted by backend |
| **Resume text (PDF/DOCX)** | **Yes (text only)** | FastAPI → configured LLM provider | Parsed in memory; never saved to disk |
| **Interviewer question text** | **Yes (text only)** | Microsoft Edge neural TTS (`edge-tts`) | Returned as MP3 + word timestamps |

> **Free-tier reminder:** On Google AI Studio's free tier, avoid pasting confidential company secrets or personal IDs into resumes.

---

## 2. In-App API Key Security Model

Keys can be pasted or imported from a `.env` file directly inside **Research → API Keys**:
- Keys are sent strictly to your backend (`POST /api/settings/keys`) — **never** stored in `localStorage`, frontend JS bundles, or Git.
- `GET /api/settings/keys` returns **masked suffix hints only** (`••••abcd`).
- On public hosts, `POST /api/settings/keys` returns `403 Forbidden` unless `ALLOW_REMOTE_KEY_UPDATES=true` is explicitly enabled. Set secrets via Render / host dashboard environment variables in production.
- `backend/.env` is excluded by `.gitignore`.

---

## 3. Free-Tier Limits & Automatic Fallbacks

| Service | Free Tier Limit | Fallback Behavior |
|---|---|---|
| **Google Gemini API (Flash)** | Project RPM/TPM/RPD quotas (see AI Studio Rate Limits) | Falls back to Groq → OpenRouter → deterministic offline mode |
| **Groq API** | Free-tier model RPM/RPD + Whisper limits | Falls back to OpenRouter → offline mode |
| **OpenRouter (`:free` models)** | Limited daily requests on rotating free models | Falls back to offline mode |
| **`edge-tts`** | Unofficial free consumer endpoint | Falls back to browser `window.speechSynthesis` |
| **MediaPipe Tasks Vision** | Unlimited & free (Apache-2.0, local WASM) | Body language marked `Unmeasured` honestly if unavailable |
