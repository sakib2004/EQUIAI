# EquiAI backend (FastAPI)

Runs the pilot models read-only (nothing here trains or edits them), the explanation layer and the simulated agent, and triages every new request in the background.
See the root `README.md` for setup and `docs/ARCHITECTURE.md` for how it maps to the architecture.

* Config: `backend/.env` (copy `.env.example`). Supabase URL + anon key + **service-role key** (server only).
* Models: `python scripts/extract_models.py` (unzips `../model_artifacts/…zip` into `models/`). `models/explainer.joblib` ships with the project.
  Rebuild it: `python scripts/build_explainer.py --data clean_text_v1.csv --out models/explainer.joblib --check M1=<top20_M1.csv> M2=<top20_M2.csv>` (development rows only; the locked test is never read).
* Start: `uvicorn app.main:app --host 0.0.0.0 --port 8000` (**one worker**: the models load once; the background worker runs in the same process). `/health` → `models_ready`.
* The service **refuses to start the models** if the BGE weights cannot be loaded from `models/bge_model` (it never downloads or falls back).
* If the loaded model is not the version the database marks `active`, triage pauses and the AI console says so.

## Tests
```
pip install -r requirements-dev.txt
pytest tests/test_engine.py tests/test_governance.py        # models and rules, no database
# with PostgreSQL + PostgREST (see tests/db/replay.sh and tools/README.md):
bash tests/db/replay.sh eq
DATABASE_URL="host=/tmp port=5544 dbname=eq user=postgres" POSTGREST_BIN=/path/to/postgrest pytest tests
```
Without PyTorch the tests use `tests/numpy_bge.py` (a BGE re-implementation on the saved weights, test-only); set `USE_NUMPY_BGE=0` to use sentence-transformers.
