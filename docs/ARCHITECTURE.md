# System architecture and database design

The browser runs the interview room and keeps the practice history. FastAPI parses resumes, prepares questions, chooses follow-ups and assembles the report. Local development runs both processes on the same computer. A hosted frontend sends API requests to its configured backend.

```mermaid
flowchart TD
    Resume[Resume and target role] --> UI[React interview studio]
    Devices[Camera and microphone] --> Capture[Browser capture and MediaPipe]
    Capture -->|Recording blob| Vault[(IndexedDB sessions)]
    Capture -->|Events and delivery metrics| UI
    UI -->|Resume, config, turns and metrics| API[FastAPI]
    UI -->|Optional answer audio for transcription| API
    API --> Parser[Resume parser]
    API --> Bank[Question banks and scoring rubric]
    API -->|When enabled, prompt data| LLM[Configured model provider]
    API -->|When enabled, answer audio| STT[Transcription provider]
    API -->|Interviewer text| TTS[Edge TTS]
    API -->|Questions, voice playback or final report| UI
    UI -->|Final session and report| Vault
    UI -->|Draft, profile and recent reports| Local[(Browser local storage)]
```

## An interview from setup to replay

1. Setup collects a role, format, voice and resume. FastAPI extracts text and returns structured resume details for the candidate to inspect.
2. The preview and start routes build question plans. The browser carries the interview state and submits turns. The turn handler can ask a follow-up or advance the interview.
3. The browser processes camera frames, plays the interviewer voice and captures the candidate’s answer. Where supported, browser dictation can use the browser vendor’s speech service. Optional server transcription sends answer audio to FastAPI and a supported provider.
4. Finish sends the turns and available measurements to the scorer. The report separates answer quality, speech measurements and integrity events. Insufficient evidence can leave a measure unavailable.
5. The browser saves the report and session locally. History retrieves a session by ID for review and recording playback.

## Browser database

The vault uses IndexedDB version 1. Its database name is `interviewmate_vault_v1` for a guest. Local accounts append a colon and normalized account email. The `sessions` object store uses `session_id` as its primary key and has a non-unique index on `created_at`. Turns, the report and the event arrays are embedded in each session record.

| Data | Fields or keys | How the app uses it |
| --- | --- | --- |
| Session identity | `session_id`, `created_at`, role, company, difficulty, duration | History ordering, lookup and comparison |
| Interview evidence | `turns`, `detection_log`, `integrity_events`, `report` | Answer review, event timeline and score explanation |
| Recording | `video_blob`, `video_size_bytes`, `has_video`, recording type and quality | Replay. Saving a recording retains the three most recent videos and clears older blobs while preserving their session records. |
| Recent reports | Account-scoped `interviewmate_reports_v1` in local storage | Up to ten reports, newest first, deduplicated by session ID |
| Setup and profile | Account-scoped local storage entries | Resume practice with saved settings and coaching context |
| Local sign-in | Local storage entry keyed by normalized email | Stores a random salt and password verifier. The active account lives in page memory. |

Clearing site data removes that origin’s local history. Export a report or recording you want to keep before clearing it. [Vault implementation](../frontend/src/lib/vault.js) · [Report and setup storage](../frontend/src/lib/storage.js) · [Account implementation](../frontend/src/lib/account.js)

## Shared assessments

The builder saves a draft in browser storage. Saving an assessment creates a SQLite record through FastAPI. Share the resulting link with candidates who can reach the same deployment. A localhost link opens on the same computer.

The creator’s browser keeps a workspace credential scoped to the local account or guest profile. Clearing site storage loses access to that workspace. Candidate links contain only the assessment ID. Each attempt has its own submission credential. SQLite stores digests of the credentials.

| Table | Contents |
| --- | --- |
| assessments | Assessment ID, owner digest, question order, title, role, timer and assistant setting |
| attempts | Assessment reference, ticket digest, candidate name and email, timestamps, answers, browser-reported test results, activity, review stage and notes |

The assistant uses guided hints. The timeline retains up to 150 events and the last four tested code snapshots per question. The browser runs JavaScript and reports the results. Treat these as practice scores. Written questions require manual review. Deleting an assessment removes its server-side attempts. Browser drafts and previously opened local results have a separate lifecycle.

## API boundaries and source map

| Responsibility | Source |
| --- | --- |
| Screen navigation, setup and in-progress state | [App.jsx](../frontend/src/App.jsx) and [pages](../frontend/src/pages/) |
| Capture, speech, persistence and request headers | [Browser libraries](../frontend/src/lib/) |
| Health, questions, resume parsing, interview turns, speech and key status | [FastAPI routes](../backend/app/routes/) |
| Parser, model adapters, question planning and scoring | [Backend services](../backend/app/services/) |
| Request and response schemas | [Pydantic models](../backend/app/models.py) |

In local personal-key mode the page holds credentials in memory and includes the appropriate credentials on eligible requests to the local API. The backend calls the selected provider. Hosted deployments use backend environment settings. Key status exposes configuration state. Camera frames and saved video stay in the browser. [Key lifecycle](API_KEYS_AND_STORAGE.md) · [Interactive endpoint schemas when running locally](http://127.0.0.1:8000/docs)
