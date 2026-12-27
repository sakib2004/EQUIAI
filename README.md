# EquiAI — Full Stack (frontend + FastAPI backend + Supabase database)

Participatory AI governance for university policy-making. The **app** (Expo / React Native, web + mobile) talks to **Supabase** (sign-in, database, row-level security).
The **FastAPI backend** runs the three pilot models, the explanation layer and the simulated agent, triages every new request in the background, and exposes the AI
workflow (System Admin review, author feedback, AI console) to the app.

```
EquiAI_Full_Stack/
├─ frontend/          Expo app. supabase/migrations 001–009 + seed/ (database), supabase/functions/issue-credentials (unchanged)
├─ backend/           FastAPI: models, worker, API (/api/v1), tests.   models/explainer.joblib is included
├─ model_artifacts/   EquiAI_Handover_v1.0-pilot.zip (the frozen models; ~259 MB)
├─ tools/             test-only: Supabase-API stand-in and the end-to-end check (tools/e2e)
├─ docs/              REVIEW_AND_CHANGES.md (what was found and changed), ARCHITECTURE.md
└─ docker-compose.yml web app + backend together
```

## How a request flows

1. A user submits a request in the app (unchanged screen). The database stores it and marks it `ai_status = pending`.
2. The backend's **background worker** picks it up within about two seconds, runs Model 1 (policy / non-policy / ambiguous), then Models 2–3 (category, closest provisions), builds a
   word-level explanation, and stores the result **through database functions only** (they check the text hash, the active model version and the routing rules).
3. **Shadow mode (default):** nothing is rerouted. Every request keeps its normal status and the original screens work exactly as before; the Admin sees the AI suggestion on the request.
   **Routing mode:** Non-policy stops with a reason (the author may edit and resubmit); Ambiguous waits for the System Admin; Policy goes to policy review where the Admin may fix
   spelling/grammar (original kept) and raise a concern (never blocks voting, voters never see it, the author is told). Switch in the app: **Admin → AI console → Mode**.
4. The author sees a suggested reason tag and an explanation; their own response is the **only** reward the agent ever receives. Votes, approvals and Admin or Executive decisions are never rewards.
5. Learning is controlled: a candidate model needs ≥150 author feedback events and ≥15 verified labels, an Admin's written approval, and can be rolled back (AI console).

If the backend is down or too slow, a request simply continues with manual review after the configured wait (15 minutes by default). Nothing is lost.

## Run it

### 1. Supabase (once)
In the SQL Editor run, in order, `frontend/supabase/migrations/001…009` (each once). On a **new, empty** project also run `seed/policies.sql` and then `seed/ai_seed.sql`.
On a project that already has policies and requests run only `007`, `008`, `009` and then `ai_seed.sql` (it does not touch your data; **do not** run `policies.sql` there, it clears requests and votes).
Make yourself the System Admin: `update public.profiles set role = 'admin' where email = 'you@example.com';`
Deploy the unchanged credential function if you use it: `supabase functions deploy issue-credentials`.

### 2. Backend (Windows PowerShell; macOS/Linux: use `python3`, `source .venv/bin/activate`, `cp`)
```powershell
cd backend
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python scripts\extract_models.py
copy .env.example .env      # then edit: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Check `http://localhost:8000/health` → `"models_ready": true`. The first start loads the models and warms them up; wait until `models_ready` is true. The **service-role key is for the backend only**; never put it in the app.

### 3. Frontend
```powershell
cd frontend
copy .env.example .env      # SUPABASE URL + anon key, and EXPO_PUBLIC_EQUIAI_API_URL=http://localhost:8000/api/v1
npm install --legacy-peer-deps
npm run web
```
On a physical phone replace `localhost` with your computer's LAN address, in `.env` and in the backend's `CORS_ORIGINS` if you test in a browser.

### Docker (web app + backend)
`copy backend\.env.example backend\.env` (fill in), `python backend\scripts\extract_models.py`, put the `EXPO_PUBLIC_*` values in a root `.env` (see `frontend/.env.example`), then `docker compose up -d --build`.
App on http://localhost:8080, backend on http://localhost:8000. The web build bakes in `EXPO_PUBLIC_EQUIAI_API_URL`, so it must be the address the **browser** can reach.

## What was verified (in a test environment, with the real models)
* Backend: 41 automated tests pass (engine vs the handover's recorded outputs, governance rule vs the handover core on 20,000 random cases, every database function and security boundary on PostgreSQL 16, the HTTP API through a PostgREST/Supabase-API stand-in), run under the pinned requirements.
* Frontend: `tsc --noEmit` clean (strict, 0 errors; it had errors before); production web build succeeds and contains the AI screens and API address.
* End to end: **47/47 checks** run the app's own `api.ts` and `ai.ts` against the running backend and a database with all nine migrations: shadow mode leaves the original flow untouched; routing, Admin review, rewards, resubmission, Ambiguous resolution, the AI console, permission boundaries. Re-run with `tools/e2e` (see `tools/README.md`).

**Not verified here** (no access in the test environment): your real Supabase project, Python 3.13 and the real `sentence-transformers`/PyTorch path (the tests ran Python 3.12 with a test-only BGE re-implementation that reproduces the model's recorded outputs), Docker builds, phones/native builds, and a browser click-through. Please do a first run through the checklist in `docs/REVIEW_AND_CHANGES.md`.

## Open decisions for you
* **Voting weights.** The architecture diagrams and the database use Executive 40 / Faculty 30 / Student 30 for student-initiated requests; the model package's `equiai_core.py` and the reports use 30/30/40. The database setting rules and the backend uses it; confirm which the approved protocol specifies.
* **Consent.** The backend stores consent (`POST /api/v1/consent`) but the app has no consent screen yet, because the approved wording and scope are needed. Learning counts only consenting authors.
* The agent is the pilot's simulated ridge ε-greedy learner. Thompson Sampling, LinUCB and LIME (in the diagrams) are not in the model package and are not built.
