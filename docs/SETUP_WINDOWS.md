# Beginner Setup Guide (Windows PowerShell)

Your machine already has:
- **Python 3.15.3**
- **Node.js v26.15.0**
- **Git 2.56.1**

> **Windows PowerShell tip:** If running `npm` fails with a script execution-policy error, always use **`npm.cmd`** instead of `npm` (or run commands in `cmd.exe`).

---

## Step 1: Configure API Keys in `backend/.env`

Copy `backend/.env.example` to `backend/.env` (never commit `.env` to git):

```powershell
cd backend
Copy-Item .env.example .env
```

All keys are **optional to boot** (the app works in clearly labeled offline demo mode without keys). To unlock live AI questions, natural follow-ups, and deep rubric scoring, add a **free** key:

| Key | Free Signup Link | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) | Primary LLM (`gemini-2.5-flash`) |
| `GROQ_API_KEY` *(optional)* | [Groq Console](https://console.groq.com/keys) | Backup LLM + Whisper Turbo fallback STT |
| `OPENROUTER_API_KEY` *(optional)* | [OpenRouter Keys](https://openrouter.ai/keys) | Tertiary `:free` model fallback |

*Text-to-Speech (`edge-tts`) and Face/Pose Tracking (`@mediapipe/tasks-vision`) need **no API key**.*

---

## Step 2: Start Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Visit `http://127.0.0.1:8000/docs` to test every endpoint interactively.

---

## Step 3: Start Frontend (React + Vite)

In a **second** PowerShell window:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open **`http://localhost:5173`** in **Google Chrome** or **Microsoft Edge**.

---

## Common Errors & Fixes

| Error | Fix |
|---|---|
| `npm.ps1 cannot be loaded` | Use `npm.cmd` instead of `npm` |
| `Camera/Mic permission denied` | Click the padlock icon next to `localhost:5173` → Allow Camera & Microphone → click **Retry Check** |
| `Backend unreachable` | Make sure Terminal 1 (`uvicorn app.main:app --reload --port 8000`) is running |
| `429 RESOURCE_EXHAUSTED` | Wait 60 s for the free-tier per-minute quota to reset, or add `GROQ_API_KEY` as automatic backup |
| `No live captions in Firefox` | Chrome/Edge have built-in Web Speech API; otherwise use the **Keyboard** typed box or configure `GROQ_API_KEY` for Whisper fallback |
