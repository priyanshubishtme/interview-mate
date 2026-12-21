# API Keys & Data Storage: Localhost vs. Deployment

This reference explains **exactly where every piece of data is stored**, whether anything is stored on **Render**, and how **per-user API keys (BYOK)** work in both **Localhost** and **Deployed (Vercel + Render)** environments.

---

## 1. Is Any User Data Stored on Render?

**No.** The FastAPI backend on Render is **completely stateless**:
- It has **no database**.
- It writes **no user videos**, **no user reports**, **no user profiles**, and **no user API keys** to Render's filesystem.
- Even if Render restarts or sleeps after 15 minutes of inactivity, **nothing belonging to a user is lost**, because all user data lives inside **that user's own browser**.

---

## 2. Exact Storage Map: Localhost vs. Deployed

| Data | Localhost (`localhost:5173` + `:8000`) | Deployed (`Vercel` + `Render`) | Stored on Render? |
|---|---|---|---|
| **User's Personal API Key (BYOK)** | Browser `localStorage` (if "Remember" checked) or `sessionStorage` (tab only) | Browser `localStorage` or `sessionStorage` (strictly that user's browser) | **No** — sent per request over HTTPS header (`X-Gemini-Api-Key`, etc.) |
| **Owner's Optional Default Key** | `backend/.env` (gitignored, written only from loopback `localhost`) | Render Dashboard → Environment Variables (`GEMINI_API_KEY`) | Only if the **app owner** sets a server default in Render |
| **Webcam Video & `.webm` Recordings** | Browser `IndexedDB` (`max 3` recent videos) | Browser `IndexedDB` (`max 3` recent videos) | **No** (`0` bytes uploaded) |
| **Interview Reports & Scores** | Browser `localStorage` (`interviewmate_reports_v1`) | Browser `localStorage` (`interviewmate_reports_v1`) | **No** |
| **Candidate Profile / Account** | Browser `localStorage` (`interviewmate_profile_v1`) | Browser `localStorage` (`interviewmate_profile_v1`) | **No** (use **Backup / Import JSON** in Profile to move devices) |
| **Resume Text (PDF / DOCX)** | Parsed in backend RAM, discarded after response | Parsed in backend RAM, discarded after response | **No** |

---

## 3. How Per-User API Keys (BYOK) Work Step by Step

1. A visitor opens **Research → Your Personal API Key (BYOK)** and pastes (or imports from a `.env` file) their own free key:
   - `GEMINI_API_KEY` (recommended — [Google AI Studio](https://aistudio.google.com/apikey))
   - `GROQ_API_KEY` (optional backup + Whisper STT — [console.groq.com/keys](https://console.groq.com/keys))
   - `OPENROUTER_API_KEY` (optional backup — [openrouter.ai/keys](https://openrouter.ai/keys))
2. Choose persistence:
   - **Remember my key in this browser** (`localStorage`, key `interviewmate_byok_device_v1`) — stays saved for future visits on **your personal device**.
   - **Unchecked / Tab only** (`sessionStorage`, key `interviewmate_byok_session_v1`) — wiped automatically when the tab closes (best on shared/public computers).
3. On every API request (`GET /api/health`, `POST /api/interview/*`, `POST /api/stt`, `GET /api/settings/keys`, `POST /api/settings/keys/test`), `frontend/src/lib/api.js` attaches:
   - `X-Gemini-Api-Key`
   - `X-Groq-Api-Key`
   - `X-OpenRouter-Api-Key`
4. FastAPI middleware in `backend/app/main.py` stores those headers in a **request-scoped `ContextVar`** (`request_byok_keys`) and resets it cleanly in `finally` when the request ends.
   - **User A's key is used ONLY for User A's request.**
   - **User B with no key stays in offline demo mode** (or uses the owner's optional Render env var if set).
   - **Raw keys are never logged, never saved to disk on Render, and never echoed in JSON responses** (masked `••••abcd` only).

---

## 4. Why "Local backend/.env" Mode Is Hidden on Vercel

On the deployed site (`vercel.app`), `POST /api/settings/keys` is **blocked (`403 Forbidden`)** unless `ALLOW_REMOTE_KEY_UPDATES=true` is set, because writing one visitor's key into the shared server `.env` would let them overwrite the server for everyone else (and Render wipes local disk changes on every restart anyway).

Instead, **My Browser Key (Per-User)** works everywhere — both localhost and Vercel + Render — with zero risk of cross-user interference.

---

## 5. Common Errors & Quick Fixes

| Error in Research / Setup | Cause | Fix |
|---|---|---|
| `Server request timed out` on deployed site | Render free tier sleeps after ~15 min of inactivity (`20–40s` cold start) | Wait ~30 seconds and click **Refresh** (timeouts are now `35s` so cold starts succeed cleanly). |
| `Failed to fetch` after adding a key | Old Render deploy without `X-Gemini-Api-Key` in CORS `allow_headers`, OR wrong `VITE_API_URL` | Trigger **Manual Deploy → Deploy latest commit** on Render (`7cd9b61`+), verify `VITE_API_URL` on Vercel has no trailing `/`, and `CORS_ORIGINS` matches your exact Vercel URL. |
| `403` when saving to `backend/.env` | You are on a non-localhost domain | Switch to **My Browser Key (Per-User)** — that's the right mode for deployed users. |
| `Test Live AI` fails (`400` / `403` / `429`) | Key is invalid, disabled for Gemini API, or free quota hit | Create/verify a fresh key at Google AI Studio, or try a backup Groq key (`GROQ_API_KEY`). |
| Moving reports to another browser / phone | Reports & Profile live in browser `localStorage` | Open **Profile → Backup** (downloads JSON) and **Import** on the other browser. |
