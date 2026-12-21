# Deployment Guide (Free-Tier Ready)

InterviewMate splits cleanly into two stateless services:
- **Frontend (`frontend/`)** — Static React + Vite + Three.js + MediaPipe app (**Vercel** or **Netlify** free tier). Zero video ever leaves the user's browser; recordings stay inside IndexedDB.
- **Backend (`backend/`)** — FastAPI proxy (**Render** free Docker Web Service or **Railway**). Keeps API keys strictly server-side.

---

## 1. Deploy the Backend on Render (Free Tier)

1. Push this repo to GitHub (`main` branch).
2. Open [Render](https://render.com) → **New** → **Blueprint** (or **Web Service**) and select your repo.
   - `render.yaml` is already configured at the repo root (`rootDir: backend`, `runtime: docker`, `healthCheckPath: /api/health`).
3. Set environment variables in Render Dashboard:
   - `GEMINI_API_KEY` *(recommended — free tier from [Google AI Studio](https://aistudio.google.com/apikey))*
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `CORS_ORIGINS` = `https://<your-vercel-domain>.vercel.app,http://localhost:5173`
   - *(Optional fallbacks)* `GROQ_API_KEY`, `OPENROUTER_API_KEY`
4. Deploy and confirm `https://<your-api>.onrender.com/api/health` returns JSON `{"status": "ok", ...}`.

> **Note:** Render's free tier sleeps after ~15 minutes of inactivity; the first request wakes it up in ~20–40 seconds.

---

## 2. Deploy the Frontend on Vercel (Free Tier)

1. Open [Vercel](https://vercel.com) → **Add New Project** → import your GitHub repo.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL` = `https://<your-api>.onrender.com` *(no trailing slash!)*
4. Deploy (`frontend/vercel.json` handles SPA routing automatically).
5. Copy your live Vercel URL (`https://....vercel.app`) back into Render's `CORS_ORIGINS` env var so browser API requests succeed cleanly.

---

## 3. Production Checklist

- Confirm `backend/.env` is **NOT** committed (`.gitignore` excludes it).
- Visit your deployed frontend over **HTTPS** — browsers require HTTPS for webcam, microphone, fullscreen, and `SpeechRecognition` APIs.
- Run a quick Device Check: confirm `Backend & internet` pings green with latency, `Play chime` sounds cleanly, and `Record 3s & Hear Mic` plays back audio.
- For **long 20-minute interviews**, select **Compact · 540p** (`~3.5 MB/min`) on Device Check so local IndexedDB video files stay compact and seekable.

---

## 4. Environment Variable Reference

| Where | Variable | Required? | Purpose |
|---|---|---|---|
| Backend | `GEMINI_API_KEY` | Recommended (free) | Grounded questions, adaptive follow-ups, semantic grading & audio STT fallback |
| Backend | `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` |
| Backend | `GROQ_API_KEY` | Optional | Backup LLM + Whisper audio STT fallback |
| Backend | `OPENROUTER_API_KEY` | Optional | Tertiary free-model backup LLM |
| Backend | `EDGE_TTS_VOICE` | Optional | Default neural voice (`en-US-AriaNeural`) |
| Backend | `CORS_ORIGINS` | **Yes in prod** | Comma-separated allowed frontend URLs |
| Frontend | `VITE_API_URL` | **Yes in prod** | Full backend base URL (blank locally for Vite proxy) |
