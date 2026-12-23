# Rehearse Lift

Rehearse Lift helps you practise a job interview aloud with a pixel interviewer. Bring your resume and a target role, rehearse under timed conditions, then review what you said alongside your recording. You can use the built-in question banks without a provider account or enable an AI provider for tailored questions and feedback.

![Rehearse Lift homepage with a pixel interviewer and controls to start an interview or prepare questions](docs/screenshots/home.png)

Open the Dashboard to find preparation, tests, interview reports, history and research. Company resources and speaking guidance have their own pages. See the [40-point change and verification log](docs/REVIEW.md) for the changes, test coverage and remaining limits.

## What you can practise

| Area | What you can do |
| --- | --- |
| Resume & ATS | Upload a file or paste text, compare it with job requirements and see a transparent readiness estimate. Select roadmap topics and save progress before or after a mock interview. |
| Tests | Run private timed sets for aptitude, DSA, coding, language fundamentals or a mixed round. Mark questions for review and resume the latest test in the same browser. |
| Assessments | Choose up to 25 questions from the 306-item library. Filter by skill, try the daily rotation, reorder questions, set a timer and share a candidate link. Review code runs, written answers and activity in Candidates. |
| Resume and job | Upload a PDF or DOCX, paste text or try the sample. Add the job description and generate an editable question sheet. |
| Company interviews | Select from 124 original practice prompts across TCS, Cognizant, Infosys, Accenture, Amazon, Microsoft, Google, Atlassian and Adobe. Filter by company and topic, review answer outlines and export selected questions. |
| Aptitude | Solve 160 multiple-choice questions across general aptitude (104), DSA (28) and language fundamentals (28). Search by topic, check worked answers or export a filtered PDF. Practice, Question list and Cheat sheet each have their own URL. |
| Coding | Choose Tests → Coding to practise with 22 JavaScript challenges and 132 test cases. Run examples and review submitted results. Optional camera checks and tab visibility events appear separately from the score. |
| Live interview | Choose the role, level, duration, interviewer and voice. Check devices, answer aloud or type, and work through follow-ups. Answer feedback appears after the session. |
| Report and history | Read answer-specific feedback, export a report, replay recent recordings and compare attempts. Speech measurements and timestamped proctor events appear separately from the content score. |
| Research and settings | Read the rationale behind the rubric, inspect data flow and manage optional provider keys. |

## Inside the app

![Interview setup showing session length, difficulty, focus and follow-ups](docs/screenshots/format.png)

![Assessment library with filters, previews and selection controls](docs/screenshots/library.png)

![Aptitude practice and topic controls](docs/screenshots/aptitude.png)

## Run locally

Use Python 3.12 and a current Node.js 22 release to match the repository’s CI. From the repository root, open two terminals. These commands use Windows PowerShell.

**1. Start the interview API**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --no-proxy-headers
```

**2. Start the web app**

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

On macOS or Linux, use `python3` to create the environment, `.venv/bin/python` for the next two Python commands and `npm` for the frontend. Both practice modes use the API. The Vite development server forwards requests under `/api` to port 8000.

Open the app, select **Prepare questions**, then **Aptitude → Question list** for a quick check. For a first mock interview, choose **Start interview**, try the sample resume, and complete the device check. [Local app](http://localhost:5173) · [API health](http://127.0.0.1:8000/api/health) · [Interactive API reference](http://127.0.0.1:8000/docs)

## Technology and data

| Layer | Implementation |
| --- | --- |
| Web interface | React, Vite, Tailwind CSS, Three.js particle portraits and SVG report charts |
| Voice and video | Browser media capture, MediaRecorder, Web Audio, browser speech APIs, Edge TTS and MediaPipe Tasks Vision |
| Interview API | Python, FastAPI, Uvicorn and Pydantic. The parser uses pypdf and python-docx. |
| Question generation | Built-in role and company banks, with optional Gemini, Groq or OpenRouter requests |
| Persistence | IndexedDB for interview recordings and sessions, browser storage for profiles and drafts, and SQLite on the API server for shared assessments and candidate submissions. |

A local sign-in groups practice history in the same browser. A different browser, device or site origin has separate storage. Bank-only mode bypasses model generation and server transcription. Voice services and vision-model downloads can still require network access. [Architecture and database design](docs/ARCHITECTURE.md) · [API keys and local accounts](docs/API_KEYS_AND_STORAGE.md)

## Deployment and testing

The repository includes a Docker service definition for the API on Render and a Vercel configuration for the frontend. Configure the frontend API URL and the backend’s allowed origin together. [Deployment steps and smoke test](docs/DEPLOYMENT.md)

From the repository root with the local dependencies installed, run the backend suite and the frontend checks.

```powershell
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
cd frontend
npm.cmd run check
```

The frontend command runs lint, formatting checks, the aptitude and studio tests, and a production build. Use the sample interview scripts for hands-on device and recording checks. [Test scenarios](docs/TEST_QUESTIONS.md)

## Further reading

- [Windows setup and troubleshooting](docs/SETUP_WINDOWS.md)
- [Company resources, speaking drills and workbooks](docs/PRACTICE.md)
- [Scoring rubric](docs/SCORING_RUBRIC.md)
- [Research and evidence](docs/RESEARCH_AND_EVIDENCE.md)
- [Privacy and measurement limits](docs/PRIVACY_AND_LIMITS.md)
- [Design system](docs/DESIGN_SYSTEM.md)

## Credits

The original three coding challenges, highlighted editor, tokenizer and browser test runner are adapted from [Code Trial](https://github.com/priyanshubishtme/x/tree/08204f064d38cd1bca99477dbc8b2617e4569dd5).

Created by **Priyanshu Bisht**. [GitHub profile](https://github.com/priyanshubishtme)
