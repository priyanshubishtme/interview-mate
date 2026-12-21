# Testable Question Bank & Scoring Verification Guide

Use these ready-made sample resumes, role question banks, and good/bad answer scripts to verify **question generation**, **resume grounding**, **voice turn-taking**, and **zero-base scoring (`0–100`)** inside InterviewMate.

---

## 1. How Questions Are Generated (3-Step Flow)

1. **`POST /api/interview/preview`** (called in Setup Step 3 — *Question Test List*):
   - Combines `config.role`, `config.difficulty`, `config.focus` (`balanced` | `project_deep_dive` | `technical` | `behavioral`), `config.length_minutes` (`5m` → 4 Qs, `10m` → 6 Qs, `20m` → 9 Qs), and your parsed `ResumeProfile`.
   - When `GEMINI_API_KEY` (or backup Groq/OpenRouter) is set, the LLM writes role+resume grounded questions with `expected_keywords` and `ideal_answer_hint`.
   - Without an API key (`offline_fallback`), InterviewMate uses **7 dedicated role banks** (`frontend`, `backend`, `fullstack`, `data`, `ml`, `devops`, `pm`) matched tightly to `config.focus` — never fabricating fake resume projects.
2. **Inline Editing & Approval:** On Setup Step 3 you can edit wording, delete questions, add custom questions with custom `expected_keywords`, preview spoken Edge TTS audio, copy Markdown, or export JSON.
3. **`POST /api/interview/start`** locks your `custom_questions` directly into the live Interview Room so the AI asks **the exact questions you approved**.

---

## 2. Role-Specific Test Question Banks

### Frontend Developer
| Category | Test Question | Expected Grading Keywords |
|---|---|---|
| Technical | How do you prevent unnecessary re-renders and keep a complex React interface smooth at 60fps? | `memo`, `state`, `re-render`, `usememo`, `virtual`, `bundle`, `profiler`, `layout` |
| Technical | When building a form or data view that calls an API, how do you handle loading states, errors, accessibility, and race conditions? | `loading`, `error`, `aria`, `abort`, `keyboard`, `validation`, `retry`, `focus` |
| Technical | How do you test critical frontend user flows before shipping a release? | `unit`, `integration`, `playwright`, `jest`, `edge`, `regression`, `ci`, `accessibility` |

### Python Backend Developer
| Category | Test Question | Expected Grading Keywords |
|---|---|---|
| Technical | Suppose a FastAPI or REST endpoint suddenly becomes slow under concurrent load. How do you diagnose and fix it step by step? | `logs`, `metrics`, `latency`, `database`, `index`, `async`, `cache`, `explain` |
| Technical | How do you design idempotent, reliable API endpoints that stay safe when clients retry failed requests? | `idempotency`, `retry`, `timeout`, `status`, `validation`, `transaction`, `rollback`, `rate` |
| Technical | What trade-offs do you weigh when choosing SQL indexes, normalization, and caching strategies? | `index`, `write`, `read`, `cache`, `ttl`, `invalidation`, `normalization`, `consistency` |

### Full-Stack Engineer
| Category | Test Question | Expected Grading Keywords |
|---|---|---|
| Technical | Walk through what happens end-to-end when a user submits a form — from browser click to DB write and UI update. | `validation`, `http`, `auth`, `api`, `transaction`, `database`, `response`, `error` |
| Technical | Suppose a feature suddenly slows down for users. How do you narrow down whether the bottleneck is frontend, API, or database? | `devtools`, `network`, `logs`, `metrics`, `latency`, `isolate`, `query`, `verify` |

### Data Analyst / ML Intern / DevOps / PM
All four dedicated banks are built directly into [`backend/app/services/question_gen.py`](../backend/app/services/question_gen.py) (`ROLE_TECH_BANKS`) and previewable in Setup Step 3 by picking the matching role preset.

---

## 3. Scoring Verification Test Scripts (Check Zero-Base Accuracy)

Speak or type these test answers to verify the scorer responds accurately across all verdict tiers:

| Test Case | Sample Answer | Expected Verdict & Score Range |
|---|---|---|
| **Empty / Skip** | *(blank or `"nothing"` or `"idk"`)* | `Unanswered / No Substance` (`0–4 / 100`) |
| **Off-topic Nonsense** | `"purple banana elephant soup flying toaster microwave"` | `Off-topic / Incorrect` (`5–10 / 100`) |
| **Weak 1-Liner** | `"I add logging and unit tests."` | `Off-topic / Incorrect` or `Weak / Incomplete` (`18–35 / 100`) |
| **Partial Answer** | `"First I reproduce the slow endpoint and check logs and database indexes."` | `Weak / Incomplete` or `Partially Correct` (`40–65 / 100`) |
| **Strong Answer** | `"First I reproduce the slow endpoint, inspect logs and latency metrics, isolate the database query with EXPLAIN ANALYZE, add an index or Redis cache with TTL, fix the root cause, and verify with tests that latency dropped 60 percent."` | `Correct` (`75–95 / 100`) |

---

## 4. Testing Voice Turn-Taking & Processing

1. **Pre-warmed voice:** Q1 & Q2 neural TTS audio is prefetched automatically when the session starts, and clicking **Repeat** plays from cache in `0ms`.
2. **Preparing vs Speaking:** The top status pill shows `Preparing Voice...` while synthesizing MP3, then switches to `Interviewer Speaking` the moment audio begins.
3. **Barge-in / Interrupt:** Click **`Interrupt & Speak Now`** mid-sentence to stop AI speech cleanly and begin answering right away.
4. **Smart Auto-Send on Pause:** With `Auto-send ON` (default), speak at least 4 words and pause:
   - Ends cleanly after **`3.2s`** of silence (`Pause detected · sending answer in 2s...` progress bar).
   - Trailing incomplete thoughts ending in `"and"`, `"because"`, `"or"`, `"um"`, `"like"` automatically extend the window to **`4.8s`**.
   - Click **`Keep talking`** (or just keep speaking) to cancel immediately.
5. **F11 Proctoring Check:** Press `F11` mid-interview to verify immediate exit, locked controls, and `Locked — F11 Violation` inside the report and History vault.
