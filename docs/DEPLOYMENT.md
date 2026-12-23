# Deploy the frontend and API

The repository provides two deployment configurations. The React build runs as a static site. The Python API runs as a Docker service. Browser profiles, reports and recordings remain scoped to each visitor’s frontend origin.

## 1. Deploy the API on Render

Shared assessments use SQLite. The API creates the file at `~/.rehearse-lift/assessments.sqlite3` by default. Set `ASSESSMENT_DB` to a writable file on persistent storage for links and candidate records to survive service replacement. Use a single API instance for this file. The included free-service configuration uses an ephemeral filesystem.

1. Create a Blueprint from the repository. The root configuration selects the `backend` directory, its Dockerfile and the health path `/api/health`. The image uses Python 3.12 and starts Uvicorn on the port supplied by the host.
2. Set `CORS_ORIGINS` to the exact frontend origin, including HTTPS. Replace the template domain once your frontend address is known.
3. For provider-backed interviews, configure the desired server credentials in the service environment. Supported variables include `GEMINI_API_KEY`, `GROQ_API_KEY` and `OPENROUTER_API_KEY`. Bank-only interviews require no provider credential.
4. Open `https://<api-host>/api/health` and check for `"status": "ok"`.

[Render configuration](../render.yaml) · [Dockerfile](../backend/Dockerfile) · [Backend environment example](../backend/.env.example)

## 2. Deploy the web app on Vercel

1. Import the repository, choose the **frontend** root directory and the **Vite** framework. Use Node.js 22, build command `npm run build` and output directory `dist`.
2. Set `VITE_API_URL` to the HTTPS origin of the deployed API, for example `https://<api-host>`. The client appends endpoint paths. Keep provider credentials in the backend environment.
3. Deploy and update the backend’s allowed origins. Rebuild the frontend whenever its API URL changes. The Vite development proxy applies only during local development.

[Frontend routing and permissions headers](../frontend/vercel.json) · [API client](../frontend/src/lib/api.js)

## 3. Check the deployed pair

Open Questions and generate a sheet with the sample resume in bank-only mode. This checks the frontend, CORS, parsing and interview preview together. Start a short interview, grant device permissions, finish, open History and replay the recording on the same browser and origin. If the API health check succeeds but the sheet fails, check the built frontend’s API URL and the exact origin allowed by the API.

Local browser accounts organize practice data on one device. Before offering a publicly reachable provider-funded API, put server-side access and spending controls in place. [Key handling and deployment boundaries](API_KEYS_AND_STORAGE.md)
