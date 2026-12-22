# Privacy, External Data Flow & Free-Tier Limits

## Practice data

The configured backend receives uploaded resume files or pasted text, job requirements, interview transcripts, selected coaching memory, event logs and aggregate delivery and camera metrics. Parsed resumes and reports can remain in browser storage. When enabled, LLM providers receive prompt data including resume details. Gemini or Groq may receive answer audio if dictation fails. Browser speech recognition and Edge TTS may use network services even with no key.

Video and face landmarks stay on device. Up to three recent videos are kept in IndexedDB when recording succeeds. Vision runtime files ship with the frontend. Face and pose models load from Google storage. Blocked downloads or poor lighting can leave metrics unavailable.

Fullscreen is voluntary and browser-controlled. Events flag focus changes, missing or extra faces and sustained audio without visible mouth opening. They can reflect background noise or tracking errors. The app cannot identify a second speaker, prove cheating, or prevent operating-system navigation. Events do not change the grade.

For key handling and local account limitations see [storage](API_KEYS_AND_STORAGE.md).

## Free-Tier Limits & Automatic Fallbacks

| Service | Free Tier Limit | Fallback Behavior |
|---|---|---|
| **Google Gemini API (Flash)** | Project RPM/TPM/RPD quotas (see AI Studio Rate Limits) | Falls back to Groq → OpenRouter → deterministic offline mode |
| **Groq API** | Free-tier model RPM/RPD + Whisper limits | Falls back to OpenRouter → offline mode |
| **OpenRouter (`:free` models)** | Limited daily requests on rotating free models | Falls back to offline mode |
| **`edge-tts`** | Unofficial free consumer endpoint | Falls back to browser `window.speechSynthesis` |
| **MediaPipe Tasks Vision** | Unlimited & free (Apache-2.0, local WASM) | Body language marked `Unmeasured` honestly if unavailable |
