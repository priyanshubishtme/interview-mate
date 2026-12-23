# Rehearse Lift review

This checklist follows the 40 browser annotations. Open the [local app](http://localhost:5173) after following the [setup instructions](../README.md#run-locally). The Dashboard is the starting point for the workspaces below.

## Audit result

The table records all 40 requests. A working control alone does not establish the quality of its result. The review used source inspection, automated checks and Edge interactions. Visual checks included the original 778 × 782 viewport. These six items have qualifications.

- **11** — Masking, removal, routing and diagnostics were exercised with test values. Live provider authentication and charges were outside the check.
- **23** — The original audio transcription was unclear. We interpreted it as the candidate review flow. A disposable SQLite test checked saving, opening, starting, submitting and reviewing an assessment with separate owner and candidate credentials.
- **24** — Counts now reflect other active filters. Daily rotation changes the order of the 306 existing questions. It does not add fresh questions automatically.
- **32** — Six TCS and Infosys URLs returned 400 or 403 in the test environment. They are marked as access-dependent. For each company, search its name and use **Download workbook** for an original set. The two additional community links for TCS and Infosys returned 200. These resources have different provenance from the official papers.
- **36** — Exact prompt reuse was checked for the built-in bank. This cannot establish that two questions cover different concepts, or that an external model will always give a different answer.
- **40** — Synthetic samples test the thresholds for multiple faces, possible phones and audio without visible speech. The recorded mock exercised an actual missing-face warning on simulated video. Real recognition accuracy and speaker identity remain unverified. Monitoring evidence stays separate from the answer score.

## Navigation and preparation

| Comment | Where to check | Expected behavior |
| --- | --- | --- |
| 1 | Home tour | Scroll from the pixel interviewer through a question, room and report preview without an assessment-builder prompt. |
| 2 | Footer | The footer groups useful destinations and omits the duplicate copyright line. |
| 3 | Home navigation | A single account entry opens sign-in with a registration option. |
| 4 | Dashboard | Preparation, tests, assessments, history, research, roadmap and reports live here. |
| 5 | Workspace header | The Dashboard button takes you back directly, including after a reload or deep link. |
| 6 | Resume & ATS | Roadmap selection has its own dashboard entry. |
| 7 | Application form | Required and optional fields are labelled. Choose a file or paste text and verify the extraction. |
| 8 | ATS estimate | Inspect points, coverage bars and missing terms. Structure and evidence contribute up to 60 points. Target keyword coverage adds up to 40. This is a text checklist and cannot predict an employer’s decision. |
| 9 | Timed tests | Choose a subject directly without a detour through the assessment library. |
| 10 | Test setup | Pick aptitude, DSA, languages, coding or a mixed set. Adjust available topics, question count, duration and hints. A private test has a countdown and submits at expiry. |

## Research and review

| Comment | Where to check | Expected behavior |
| --- | --- | --- |
| 11 | API keys | Inputs are masked. Reveal while editing, test providers, inspect individual results or clear the keys. Key security explains the request path and limits. |
| 12 | Research | Find Data flow from research search. Check the paths for audio, video, resume data and credentials. |
| 13 | Article index | Each entry identifies the topic, practical question, study and authors. Open the full article directly. |
| 14 | Interview anxiety | Compare a stalled answer with a clarification and try the rehearsal exercise. A pause alone cannot establish its cause. |
| 15 | Article pages | Follow the illustration, study explanation, example and drill. Use the source link or return to Research without unrelated mock-interview prompts. |
| 16 | History → Progress & storage | Compare prior scores and inspect the session count, recording usage and available space where supported. |
| 17 | Storage explanation | Reports and transcripts stay in this browser. Up to three recent recordings are retained. Download important footage before clearing site data. |
| 18 | Interview → End & save | With recording enabled, check History after leaving early, even if the report request fails. Abrupt browser closure, device failure or insufficient storage can prevent saving. |
| 19 | Report | The empty page explains what a report contains. After a session, inspect the weight breakdown, evidence, suggested answers, summary and roadmap. See the [scoring checks](TEST_QUESTIONS.md). |
| 20 | Section navigation | The compact header replaces the route dropdown. During a live interview use the room controls. |

## Tests, questions and resources

| Comment | Where to check | Expected behavior |
| --- | --- | --- |
| 21 | Assessments | Private timed practice stays in Tests. |
| 22 | Question library | Assessments opens the library. Preview and add questions, then open the draft to order them and save a shareable assessment. |
| 23 | Candidates | This comment was unclear. The page now explains where attempts come from. Search by candidate or assessment, filter by review stage and open an attempt to save notes. |
| 24 | Library filters | Filter 306 questions by type, skill or level and see counts. Sort by title, skill, duration or daily rotation. Rotation changes the first matching item each UTC day on reopening the page. It uses the existing bank. |
| 25 | Preview | The centered dialog scrolls within the viewport. Review the problem and examples before adding it. |
| 26 | Question prep | The page selector replaces nested tabs and repeated test links. Coding is available under Tests. Older solo bookmarks still work. |
| 27 | Resume & job | Choose a preset or custom role, skill, company, focus, level, count and voice. Generate a separate editable sheet and reload it in the same tab. |
| 28 | Aptitude | Try a quick quiz or configure a timed test in a new tab. If popups are blocked, the current tab opens the room. A signed-in user unlocks the same local profile in the new tab. Question list includes PDF export. |
| 29 | Cheat sheet | Search 77 reference cards by topic or rule. |
| 30 | Companies | Filter the numbered prompts, inspect answer outlines and show your selection. PDF and JSON exports follow the results. |
| 31 | PDF library | Open resources alongside company practice and preview or download original topic workbooks. |
| 32 | Source materials | Search external guides and sample papers separately from original drills. [Practice resources](PRACTICE.md) link to the publishers. External documents stay on the publisher’s server and require a connection. |
| 33 | Practice navigation | Each destination has its own page heading and reloadable URL. |
| 34 | Speaking guide | Rehearse a timed example, structure a STAR answer, manage fillers and practise what to say when unsure. |

## Interview setup and room

| Comment | Where to check | Expected behavior |
| --- | --- | --- |
| 35 | Role | Choose a job, one of nine company banks or General, an optional skill and a job description. |
| 36 | Format | Choose 5–40 minutes, 4–15 planned main questions, level and focus including HR and communication. Follow-ups are optional. The built-in live round uses applied cases and a separate selection of company prompts. Similar topics can recur. |
| 37 | Step actions | The action row follows the content, with a summary and one forward action. Back on the first step opens the dashboard. |
| 38 | Resume | Upload PDF, DOCX or TXT, paste text or use a sample. Editing pasted text invalidates the old extraction. A failed replacement blocks Device check, including after a reload, until a successful retry or an explicit choice to reuse the old resume. |
| 39 | Parsed profile | Check the extracted skills, projects, experience and how the interview will use them before proceeding. |
| 40 | Rules and monitoring | Read the checklist before device access. Review timestamped flags and monitoring coverage afterwards. Face count, possible phones, sound without visible speech, camera interruptions and browser activity depend on device and model availability. They cannot identify a speaker or prove outside help. They carry no answer-score penalty. |

## Defects reproduced and retested

| Reproduction | Earlier behavior | Result of the follow-up check |
| --- | --- | --- |
| Open a 40-minute full-stack study sheet and start a bank-only interview for the same Python/SQL resume | 13 of the 15 prompts repeated verbatim | Zero exact repeats. The five durations and three configurations were also compared through the running API. |
| Choose a five-minute TCS round with Python and a job description | The same prompts could appear for HR and communication | The job question now reflects the selected focus. |
| Select Coding in Assessments | Unrelated skills such as Ages remained in the menu | Visible skill counts sum to 22 coding problems. |
| Choose Ages in the quick quiz and open timed setup | The topic reverted to All topics | Ages remains selected after reloading settings. The room opens in a new tab. |
| Sign into a private test in another tab and reload | Signing in could replace the room address with the profile address | The room URL survives sign-in and the user can unlock the attempt after reload. |
| Load the sample and replace it with an invalid DOCX | Device check could start with the previous resume | The user must explicitly keep the previous resume or recover the failed upload. |

An additional local sweep compared 25,200 pairs of study and live plans using five durations, six focuses, seven role banks, ten company choices including General, three levels, optional Python focus and an optional job description. A synthetic resume listed Python and SQL. All pairs had the planned number of unique prompts with no exact matches across the two sets. This was a generation check, not 25,200 browser sessions.

## Verification and limits

- The backend suite passed 18 tests. Frontend checks covered 160 multiple-choice answers, 22 JavaScript problems, 38 page renders, key routing, PDFs and phone event gating. Lint, formatting and the production build passed.
- Edge layout checks covered 26 routes at 390, 778 and 1280 CSS pixels. The check measured horizontal overflow. The preview dialog was also checked for equal vertical margins at 778 × 782.
- Browser flows covered selected-question PDF download, study-sheet reload, ATS results, provider masking with a simulated response, the daily sort, and timed practice in new tabs. The guest test retained its review flag on reload. A separate profile check exercised sign-in in the new tab.
- A bank-only session used a synthetic DOCX, four typed responses and simulated camera and microphone streams. It produced four answer reviews, a numeric score, a missing-face event and a saved recording. The History player opened the recording and playback advanced. A separate forced scoring failure left a nonempty video in the local database after an early exit with zero submitted answers.
- Live provider credentials, physical devices, spoken recognition quality, actual phone and multiple-person detection accuracy, and other browser engines remain unverified. For an in-person check, use the [room checklist](TEST_QUESTIONS.md#4-check-the-room-and-recording).


### Reproducing the browser checks

Start the API and frontend per the [README](../README.md). In a separate PowerShell terminal at the repository root, run the optional check below if Playwright Core and Edge are already available. Set `PLAYWRIGHT_PATH` to the installed module directory if Node cannot resolve it. The test uses a fresh browser context, sample data and a deliberately invalid DOCX. It does not need personal keys or a webcam.

```powershell
$env:STUDIO_URL = 'http://127.0.0.1:5173/'
node frontend/tests/review.cjs
```

For a production preview set `STUDIO_URL` to the local preview address. The script checks research navigation, library filters and preview, the selected aptitude topic, a new test tab, company downloads and failed resume recovery. It is separate from the full recorded mock described above.
