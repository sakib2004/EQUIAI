# Review of EquiAI_Full_Stack and what was changed

Everything below was checked by running it (test environment, real models), not only by reading.

## What was already right
* The model bundle in `model_artifacts/` is byte-identical to the handover package that was tested (same SHA-256 for every file, including the BGE weights).
* Frontend `src/` was unchanged from the original app, and migrations `001`–`005` are identical to the original.
* `006_ai_backend.sql` is valid SQL and applies cleanly; the original backend loads the real models and returns the documented fields; token checks reject missing, bad and expired tokens.

## Mismatches found, and the correction
| # | Found | Evidence | Correction |
|---|---|---|---|
| 1 | The Admin's **"Decline with a reason"** button threw (`setErr` and `moderateText` do not exist in that screen). The same Admin card was also rendered **twice**. | `tsc` errors; code read | One review panel; decline works and is moderated like other text. |
| 2 | The TypeScript type-check failed (the real errors in item 1 and in the dashboard, plus the Deno function compiled as if it were app code). | `tsc --noEmit` | Fixed; `tsc` now reports 0 errors (strict). |
| 3 | The backend **blocked the whole server during every model run**. | `/health` stalled 0.80 s of a 0.89 s call; a first call can take ~9.8 s | Models run in a worker thread; `/health` stays instant. |
| 4 | **Every preview call logged a prediction and two bandit decisions with no link to a request or an author's answer.** | 5 identical calls → 5 + 10 rows; no request column | Decisions are made once per real request, linked to it, and rewards come only from the author's own response (checked by a database constraint). |
| 5 | No notice when text exceeds BGE's 512 tokens (the end is silently ignored). | A 4,990-character description gave no notice | The result reports `truncated` and the app shows it. |
| 6 | No explanation layer; no reason for Non-policy; no category hint for Ambiguous (diagram step 4, 5). | Responses lacked all three | Linear-SHAP explanation (rebuilt, reproduces the notebook's saved top-20 exactly), Non-policy reason, advisory category for Ambiguous. |
| 7 | Backend did not check that the BGE weights folder loads; a missing/unreadable folder falls back to **downloading** models at the first Policy request. | `model_service.py` required-files list; core's embedder fallback chain | Fail-closed: the backend refuses to serve and says why (tested with the library missing). |
| 8 | Docker web build never received the AI API address; backend CORS omitted the Docker app's port 8080. | `Dockerfile`, `docker-compose.yml`, `config.py` | Build argument added; 8080 allowed. |
| 9 | Backend `Settings` only read the shell, so a `.env` beside the code worked only from one folder; `MODEL_DIR=./models` depended on the current directory. | code read; tested from another folder | `.env` and paths resolve against the backend folder (tested from `/tmp`, no env vars). |
| 10 | `bandit_interactions.reward_source = 'author'` was just a label anyone with the service key could set. | `006` | New `rl_interactions`: the reward must equal the function of the author's response, enforced by a CHECK. |
| 11 | Nothing connected a **real request** to the models; no Admin review steps (grammar-only edit with original kept, flag, Ambiguous decision), no Non-policy resubmission, no AI console. | `README` ("phase 1") | Built: migrations `007`–`009`, background worker, REST endpoints, and the screens. |
| 12 | The app crashes on a status it does not know (`STATUS[r.status].tone`). | code read | New statuses added to the app; and **shadow mode** never produces them. |
| 13 | `DOCKER.md` listed migrations 001–004. | doc read | Updated (001–009, seeds). |

## Decisions I made (change any of them)
* **Two modes.** Shadow (default) keeps the original app flow untouched; Routing implements the v7 diagram. Reason: with routing on, requests wait in states the original app could not show.
* **006 is kept** (it may already be applied). `ai_predictions` / `bandit_interactions` are now legacy and unused; `007`–`009` add the request-linked tables the architecture names (`model_predictions`, `rl_interactions`, `model_versions`, `training_events`, `tag_provenance`, `admin_reviews`).
* **`/api/v1/analyze` is System-Admin-only and stores nothing.** An open preview would give unlimited free probing of the classifier, defeating the resubmission cap.
* **Token check** asks Supabase Auth by default (works for every project; no secret). A local-verification option exists for legacy HS256 projects.
* In **routing mode** the Admin cannot decline an AI-confirmed Policy request (diagram step 9: raise a concern instead). In shadow mode every original option remains.
* No approval reference or personal data is stored with predictions; raw request text is never stored in prediction rows.

## First-run checklist (about 15 minutes, in your real project)
1. `GET /health` shows `models_ready: true`; **Admin → AI console** shows model v1.0-pilot, freeze hash `3e42d2dd9c09a527`, embedder `bge`, worker running, model matches the database.
2. Submit a request as a student: after a few seconds the request page shows "What the system suggests" (shadow mode, status unchanged).
3. As Admin: approve it exactly as before.
4. Switch to **Routing**: submit a clearly policy-like request (goes to policy review with a suggested tag), a service complaint (stops with a reason; edit and resubmit), and an unclear one (waits for you; resolve with reasoning).
5. As the author accept or decline the suggested tag; confirm the AI console's learning counters move only on the author's own choices.
6. Stop the backend, submit a request, wait the configured time (or lower `ai_pending_minutes`): it must continue with manual review.
