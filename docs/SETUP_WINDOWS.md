# Beginner Setup Guide (Windows PowerShell)

Your machine already has:
- **Python 3.15.3**
- **Node.js v26.15.0**
- **Git 2.56.1**

> **Windows PowerShell tip:** Running `npm` directly shows a script execution-policy error on this machine. Always type **`npm.cmd`** instead of `npm` (or run commands inside Command Prompt `cmd.exe`).

---

## Step 1: Get a Free API Key (No Credit Card Needed)

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in.
2. Click **Create API key** and copy it.
3. *(Optional backup)* Create a free key at [Groq Console](https://console.groq.com/keys) for fallback LLM / Whisper STT.

---

## Step 2: Backend Setup (Once Phase a is Built)

Open a PowerShell terminal in the project folder:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Open .env in VS Code / Notepad and paste your GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

You should see: `Uvicorn running on http://127.0.0.1:8000`.
Bonus: visit `http://127.0.0.1:8000/docs` to test backend endpoints visually!

---

## Step 3: Frontend Setup (Once Phase a is Built)

Open a **second** PowerShell terminal in the project folder:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open the shown URL (usually `http://localhost:5173`) in **Google Chrome** or **Microsoft Edge** for the best camera, fullscreen, and live-caption support.

---

## Common Beginner Errors

| Error | Fix |
|---|---|
| `npm.ps1 cannot be loaded` | Use `npm.cmd` instead of `npm` |
| `Camera/Mic permission denied` | Click the padlock/site-settings icon next to `localhost:5173` in Chrome's address bar → allow Camera & Microphone → refresh |
| `429 RESOURCE_EXHAUSTED` | You hit the free-tier per-minute or daily limit; wait 60 seconds or switch to the Flash model / Groq backup in `backend/.env` |
| `Backend unreachable` | Make sure the first PowerShell window running `uvicorn` is still open |
