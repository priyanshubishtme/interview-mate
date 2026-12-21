# Deployment Guide (Free-Tier Ready)

InterviewMate splits cleanly into two stateless services:
- **Frontend (`frontend/`)** — Static React + Vite + Three.js + MediaPipe app (**Vercel** free tier). Zero video leaves the browser; recordings stay inside IndexedDB.
- **Backend (`backend/`)** — FastAPI Docker proxy (**Render** free tier). Keeps API keys strictly server-side.

---

## 1. One-Click Deploy Links

- **Backend (Render Blueprint):** `https://render.com/deploy?repo=https://github.com/priyanshubishtme/interview-mate`
- **Frontend (Vercel):** `https://vercel.com/new/clone?repository-url=https://github.com/priyanshubishtme/interview-mate&root-directory=frontend`

---

## 2. Backend Setup on Render

1. Connect the GitHub repo (`main` branch). `render.yaml` at the root configures `rootDir: backend`, `runtime: docker`, and `healthCheckPath: /api/health`.
2. Add environment variables in Render Dashboard:
   - `GEMINI_API_KEY` *(recommended — free tier from [Google AI Studio](https://aistudio.google.com/apikey))*
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app,http://localhost:5173`
   - *(Optional backups)* `GROQ_API_KEY`, `OPENROUTER_API_KEY`
   - Leave `ALLOW_REMOTE_KEY_UPDATES=false` (default) on public multi-user hosts so strangers cannot overwrite your backend keys.
3. Verify `https://<your-api>.onrender.com/api/health` returns `{"status": "ok", ...}`.

> Render's free web service sleeps after ~15 minutes of inactivity; the first wake-up takes ~20–40 seconds.

---

## 3. Frontend Setup on Vercel

1. Set **Root Directory** to `frontend`, **Framework** to `Vite`, **Build Command** to `npm run build`, **Output Directory** to `dist`.
2. Add `VITE_API_URL=https://<your-api>.onrender.com` (no trailing slash).
3. Deploy (`frontend/vercel.json` handles SPA routing).
4. Copy the live Vercel URL back into Render's `CORS_ORIGINS`.

---

## 4. Environment Variable Reference

| Where | Variable | Default / Required | Purpose |
|---|---|---|---|
| Backend | `GEMINI_API_KEY` | Recommended (free) | Grounded questions, adaptive follow-ups, grading & STT fallback |
| Backend | `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model ID (auto-fallback if older model returns 404) |
| Backend | `GROQ_API_KEY` | Optional | Backup LLM (`openai/gpt-oss-120b`) + Whisper audio STT fallback |
| Backend | `OPENROUTER_API_KEY` | Optional | Tertiary free-model backup LLM |
| Backend | `EDGE_TTS_VOICE` | `en-US-AriaNeural` | Default neural voice |
| Backend | `ALLOW_REMOTE_KEY_UPDATES` | `false` | Safety guard for `POST /api/settings/keys` on public hosts |
| Backend | `CORS_ORIGINS` | **Required in prod** | Comma-separated allowed frontend origins |
| Frontend | `VITE_API_URL` | **Required in prod** | Backend base URL (blank locally for Vite proxy) |
