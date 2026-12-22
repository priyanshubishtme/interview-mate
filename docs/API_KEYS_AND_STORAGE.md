# Keys and local accounts

Open Research → API Keys. Use the local UI on port 5173 with its built-in Vite proxy to FastAPI on 127.0.0.1 port 8000. Bind both services to loopback. Do not expose them through a tunnel or forwarding proxy.

- Bank-only mode sends X-Practice-Mode with value bank. The backend ignores every LLM and transcription key for those requests.
- Replace active keys accepts Gemini, Groq and OpenRouter values. It replaces all personal keys and switches out of bank-only mode. Each request with personal keys uses only the supplied providers. Otherwise backend environment settings apply.
- The app uses page memory. It removes legacy saved keys on startup. Refresh, sign-in, sign-out or Clear keys removes personal keys. Enabling bank-only mode clears them. Avoid saving secrets in a password manager prompt on a shared machine.
- The UI adds personal credentials only to interview preview, start, turn, finish, provider test and supported audio transcription requests. Health, public banks, voice synthesis and resume parsing receive none. Redirects are rejected. FastAPI checks the client address, host and any browser origin, and clears the request context on completion. GET /api/settings/keys returns configured status without revealing any key characters. API responses use no-store. The endpoint to write .env has been removed.
- Providers still receive their own credential and request data. Page memory is accessible to scripts in the page and potentially browser extensions. Never put secrets in a VITE_ variable. Rotate previously exposed keys.
- Hosted sites do not accept personal keys. Configure host-managed secrets outside the browser. Do not deploy publicly without server authentication and spending controls. Browser accounts do not authenticate API callers.

## Local profiles

Sign-up uses the browser Web Crypto API with a random salt and PBKDF2-HMAC-SHA256 at 600,000 iterations. A verifier and email are stored locally. The signed-in session exists only in memory. There is no password recovery, email verification or cross-device synchronization.

Each local account has separate browser storage for drafts, profile, reports and an IndexedDB recording vault. Existing data remains in Guest. These files are unencrypted. Someone with browser storage access can read or modify them. Use a trusted operating system account and separate browser profiles on shared machines. Clearing site data removes local accounts and history. Profile backups contain sensitive information and omit video.

See [OWASP storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html) and [password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
