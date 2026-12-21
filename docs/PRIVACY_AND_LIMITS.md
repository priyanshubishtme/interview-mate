# Privacy, External Data Flow & Free-Tier Limits

## 1. Where Your Data Goes

| Data Type | Leaves Your Computer? | Where It Goes | Stored? |
|---|---|---|---|
| **Live webcam / screen recording** | **No** | Processed locally in browser (MediaPipe WASM + MediaRecorder) and saved **only** inside your browser's `IndexedDB` vault | View, download (`.webm`), or delete anytime in the **History** tab — 0 bytes uploaded |
| **Raw microphone audio** | **Only if fallback STT is used** | Default Web Speech API uses your browser vendor's cloud (Chrome/Edge). Optional fallback sends short clip to Groq Whisper API. | Not stored by InterviewMate backend |
| **Resume text (PDF/DOCX)** | **Yes (text only)** | Sent to your local FastAPI backend → configured LLM API to generate grounded questions | Parsed in memory; not saved to disk by backend |
| **Transcript text & numeric metrics** | **Yes (text + numbers only)** | Sent to configured LLM API for follow-ups and rubric scoring | Final report saved in browser `localStorage` so you can revisit it |
| **Interviewer question text** | **Yes (text only)** | Sent to Microsoft Edge neural TTS endpoint via `edge-tts` (or local OS voice fallback) | Streamed back to browser |

> **Important Gemini Free-Tier Privacy Note:** On Google AI Studio's **free tier**, Google's terms state that prompts and responses may be used to improve Google products. Avoid uploading confidential company secrets, government IDs, or personal contact details (we strip/ignore phone/address headers where possible). For maximum privacy, switch to a paid tier or local **Ollama**.

---

## 2. API Key Security Rules

- All API keys live **exclusively** in `backend/.env`.
- `backend/.env` is listed in `.gitignore` — **never commit it to GitHub**.
- The React frontend never receives, reads, or bundles any secret API key.
- Only `backend/.env.example` (with blank placeholders) is committed.

---

## 3. Free-Tier Limits You Should Know

| Service | Free Limit (Verified Dec 2026) | Impact on Mock Interviews |
|---|---|---|
| **Google Gemini API (Free Tier)** | Per-project RPM/TPM/RPD (check exact live numbers in [Google AI Studio Rate Limits](https://aistudio.google.dev/rate-limit); Flash models are generous; Pro models are tightly capped; resets midnight PT) | Plenty for multiple daily mocks on **Flash** models (~8–12 calls per 10-min interview) |
| **Groq API (Free Tier)** | ~10 RPM / ~100 RPD per free model + daily audio limits on Whisper | Good backup LLM & occasional fallback STT |
| **OpenRouter (`:free` models)** | 20 RPM / **50 RPD** default (1,000 RPD after $10 lifetime credit) | Great tertiary backup; model list rotates |
| **`edge-tts`** | No official quota; unofficial consumer endpoint | Free & reliable for personal projects; auto-falls back to browser `speechSynthesis` if throttled |
| **Web Speech API** | Free (browser-provided) | Best in Chrome & Edge; limited in Firefox; requires internet |
| **MediaPipe Tasks Vision** | Unlimited & free (Apache-2.0, runs locally) | ~10 MB initial WASM/model download (cached by browser afterward) |

---

## 4. What Happens When a Limit Hits?

1. LLM returns `429` or timeout → backend automatically tries the next configured free provider (`Gemini → Groq → OpenRouter`), or shows a clear, non-technical retry banner without losing your transcript.
2. `edge-tts` fails → frontend smoothly falls back to browser `window.speechSynthesis` so the interview continues uninterrupted.
3. Web Speech API unavailable → switches to push-to-talk recording + Groq Whisper `/api/stt` fallback, or emergency typed box.
