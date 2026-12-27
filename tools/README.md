# Test tools (not used in production)

* `supabase_gateway.py` — a small stand-in for Supabase's public API (`/rest/v1/*` → PostgREST, `/auth/v1/user`) so the app, the backend and the tests can run against a local PostgreSQL.
* `e2e/` — the end-to-end check: bundles the app's own `frontend/src/lib/api.ts` and `ai.ts` and runs a 47-step scenario through the running backend.
  `cd tools/e2e && npm i && node build.mjs`, then `python run_e2e.py` (needs PostgreSQL, the PostgREST binary, the model bundle and the backend's Python requirements; see the header of `run_e2e.py`).
