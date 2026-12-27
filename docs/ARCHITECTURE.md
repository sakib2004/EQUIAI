# How the code maps to the EquiAI v7 architecture

| v7 step | Where |
|---|---|
| 1 Submit (title, description, reasoning, tags) | unchanged app screen → `create_request` |
| 2 Preprocess; 512-token BGE rule | models' own preprocessing; `engine._token_info` reports truncation |
| 3 Policy identification (Policy / Non-policy / Ambiguous, calibrated, abstain) | Model 1 via `backend/app/engine.py` (handover models, unchanged) |
| 4 Individual explanation (SHAP) | `backend/app/explain.py` (linear SHAP on a word-level proxy; snapshot stored in `model_predictions.explanation`). LIME is not built |
| 5 Eligibility routing | `ai_save_prediction` (routing mode); Ambiguous also runs Models 2–3 as an advisory hint |
| 6 12-category prediction | Model 2 (primary + top 3; secondary categories were rejected in the final evaluation) |
| 7 Subcategory retrieval (364 provisions, no-match hint) | Model 3; `policies.model_provision_id` maps `CAPnnn ↔ PRV-nnn` |
| 8 Contextual-bandit layer | the pilot's simulated learners; decisions logged with propensity in `rl_interactions` (≤10% exploration) |
| 9 System Admin review | `admin_pass_policy`, `admin_resolve_ambiguous`, `admin_reviews`, `request_revisions`, `request_notices` |
| 10 Voting and Executive Body | unchanged (`_tally` now rounds to 4 decimals before comparing with 0.60, as the validated rule does) |
| 11 Policy versioning | unchanged (`policy_versions`); AI model versions are separate (`model_versions`) |
| 12 Controlled continuous learning | `meta_update_status`, `register_model_candidate`, `approve_model_version`, `rollback_model_version`, `verified_labels`, `training_events`, `fairness_metrics` |

## Database objects added (007–009)
Tables: `policy_sets`, `policy_categories`, `tag_vocabulary` (108), `model_versions`, `request_revisions`, `model_predictions`, `admin_reviews`, `request_notices`, `rl_interactions`, `tag_provenance`, `verified_labels`, `training_events`, `consent_records`.
All are read-only for app users (row-level security); writes go through functions. Service-only functions (`ai_save_prediction`, `ai_mark_failed`, `ai_work_queue`, `ai_save_bandit`, `register_model_candidate`) are closed to `anon` and `authenticated`.

## Backend endpoints (`/api/v1`, Bearer = the user's Supabase access token)
`GET /models/status` · `GET /ai/public-info` · `GET /requests/{id}/ai` · `POST /requests/{id}/triage|resubmit|suggestion-response|transparency-rating` ·
`POST /requests/{id}/admin/pass-policy|resolve-ambiguous|ai-retry` · `POST /consent` · `POST /analyze` (Admin, stores nothing) ·
Admin: `GET /admin/ai/engine|settings|learning-status|fairness|models`, `POST /admin/ai/mode`, `POST /admin/ai/models/{id}/approve|reject`, `POST /admin/ai/rollback`, `POST /admin/ai/labels/{id}/verify` · `POST /governance/evaluate`, `POST /meta-update/check`.
Public: `GET /health`.
