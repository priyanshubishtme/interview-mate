# Checking interview questions and scoring

## 1. Compare a practice sheet with a live interview

In **Question prep**, choose a role, level, focus and count. Optionally choose a company and a skill. Upload or paste a resume, add the job description and generate a sheet. The preview endpoint (`POST /api/interview/preview`) prepares questions for study. Edit the sheet, reload its page and check that the saved version opens.

In **Interview setup**, choose the role, format, voice and resume. The five plans allow 5, 10, 20, 30 or 40 minutes for 4, 6, 9, 12 or 15 planned main questions respectively. Choose a balanced mix, project deep dive, technical depth, behavioral STAR, HR or communication. Switch follow-ups off for a fixed sequence. With them enabled, an eligible question can receive one follow-up. The countdown can end the session before the plan is complete.

Check the extracted profile before proceeding. During device setup the app prepares the live plan using `POST /api/interview/start`. The plan is generated separately from your study sheet. The built-in live round uses applied cases and separates company prompts from the study set. The same skills can recur. Independently generated provider prompts and manually edited questions may overlap. Bank-only mode uses the built-in questions. Optional providers can generate questions, with built-in questions available as a fallback.

## 2. Sample prompts by role

### Frontend Developer
| Category | Test Question | Example concepts |
|---|---|---|
| Technical | How do you prevent unnecessary re-renders and keep a complex React interface smooth at 60fps? | `memo`, `state`, `re-render`, `usememo`, `virtual`, `bundle`, `profiler`, `layout` |
| Technical | When building a form or data view that calls an API, how do you handle loading states, errors, accessibility, and race conditions? | `loading`, `error`, `aria`, `abort`, `keyboard`, `validation`, `retry`, `focus` |
| Technical | How do you test critical frontend user flows before shipping a release? | `unit`, `integration`, `playwright`, `jest`, `edge`, `regression`, `ci`, `accessibility` |

### Python Backend Developer
| Category | Test Question | Example concepts |
|---|---|---|
| Technical | Suppose a FastAPI or REST endpoint suddenly becomes slow under concurrent load. How do you diagnose and fix it step by step? | `logs`, `metrics`, `latency`, `database`, `index`, `async`, `cache`, `explain` |
| Technical | How do you design idempotent, reliable API endpoints that stay safe when clients retry failed requests? | `idempotency`, `retry`, `timeout`, `status`, `validation`, `transaction`, `rollback`, `rate` |
| Technical | What trade-offs do you weigh when choosing SQL indexes, normalization, and caching strategies? | `index`, `write`, `read`, `cache`, `ttl`, `invalidation`, `normalization`, `consistency` |

### Full-Stack Engineer
| Category | Test Question | Example concepts |
|---|---|---|
| Technical | Walk through what happens end-to-end when a user submits a form — from browser click to DB write and UI update. | `validation`, `http`, `auth`, `api`, `transaction`, `database`, `response`, `error` |
| Technical | Suppose a feature suddenly slows down for users. How do you narrow down whether the bottleneck is frontend, API, or database? | `devtools`, `network`, `logs`, `metrics`, `latency`, `isolate`, `query`, `verify` |

### Data Analyst / ML Intern / DevOps / PM
Find the role banks in [question_gen.py](../backend/app/services/question_gen.py). Pick a role in Question prep to generate a study sheet. Compare the prompts with the role and your extracted projects. The concepts above illustrate what an explanation could cover.

## 3. Verify feedback and the score

1. End a mock after one answer. The report should explain that at least two substantive responses are needed for an overall score. Review the available transcript.
2. Try another session. Give one vague answer and one answer with a decision, a reason and a check. For a slow API, describe how you would isolate the slow request, inspect its query plan and compare latency under the same load. Check the feedback against your own words.
3. In bank-only mode, check the concept matches and missing terms. Repeating a term should not create new matches. A list of keywords alone is insufficient. The built-in rubric estimates coverage and can miss synonyms or misunderstand a claim. Verify technical accuracy independently.
4. Check the weighted breakdown. Depth contributes 55% and relevance 45% when both are measured. The built-in scorer averages responses within each main question before averaging across questions. A follow-up therefore shares its parent question’s weight. Delivery and monitoring events are separate coaching signals.
5. Inspect the summary, answer reviews and roadmap. Check that copied text and the exported report describe the session you selected. Where a provider is enabled, inspect the reported provider or fallback notice before comparing results.

## 4. Check the room and recording

- Preview the interviewer voice and test microphone playback in device check. Try a spoken answer in a supported browser. When recognition is unavailable, type a response and submit it.
- Confirm that the interview proceeds without showing answer reviews between questions. Check the timer during a pause and watch for a reason and timestamp when you leave the tab.
- Enable recording and use **End & save** early. Check History in the same browser profile. The app attempts the local save before scoring. A failed report request should leave the saved recording accessible. Closing the browser abruptly may interrupt the save.
- For a repeatable local check, run `backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests` from the repository root and `npm.cmd run check` inside `frontend`.
