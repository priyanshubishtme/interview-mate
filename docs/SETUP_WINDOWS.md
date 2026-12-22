# Local setup on Windows

Install Git, Python 3.12 and a current Node.js 22 release. In PowerShell, clone the project and open its root directory.

```powershell
git clone https://github.com/priyanshubishtme/interview-matee.git interview-mate
cd interview-mate
```

Follow the [two-terminal startup commands](../README.md#run-locally). They use the virtual environment’s Python directly, so PowerShell script activation is optional. Keep both terminals open while practising.

## Choose a practice mode

- **Bank-only:** Open Research → API Keys and select bank-only practice to use the built-in interview bank. You can run the app without creating an environment file.
- **Personal keys:** On localhost, enter the desired credentials in Research → API Keys. Sign in first if you want account-scoped history. Refreshing or changing accounts clears the in-memory keys.
- **Server credentials:** For your own backend, copy `backend/.env.example` to `backend/.env`, enter the provider settings you use, then restart the API. Keep this file out of version control.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| PowerShell blocks npm.ps1 | Use `npm.cmd` for frontend commands. |
| Homepage loads but interview setup fails | Open the [API health endpoint](http://127.0.0.1:8000/api/health). Check that the backend is listening on port 8000. |
| Camera or microphone unavailable | Check site permissions for localhost and the Windows device privacy settings, then retry the device check. |
| Captions unavailable | Try a supported browser, or use typed input. Typed answers can still receive content feedback. |
| History looks empty | Use the original browser, frontend origin and local account used to save the session. |
| Model provider rejects a request | Check the provider status and quota, or switch to bank-only practice. |

[Keys and storage](API_KEYS_AND_STORAGE.md) · [Practice scenarios](TEST_QUESTIONS.md)
