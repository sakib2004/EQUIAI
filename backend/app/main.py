import asyncio, logging
from contextlib import asynccontextmanager
from typing import Dict, List, Optional

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from . import governance
from .config import settings
from .engine import Engine, EngineError
from .security import CurrentUser, User
from .supa import Supa, SupaError
from .worker import Worker

log = logging.getLogger("equiai.backend")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine, app.state.load_error, app.state.worker, app.state.task, app.state.worker_note = None, None, None, None, None
    app.state.supa = Supa()
    if not settings.supabase_url:
        log.error("SUPABASE_URL is not set: nobody can sign in to this backend")
    try:
        eng = Engine(settings.model_path, settings.explainer_file)
        if settings.warmup:                                           # the first Policy prediction is slow (up to ~9.8 s in the Run 3 log)
            await run_in_threadpool(eng.triage, "Introduce a campus recycling policy",
                                    "The university should adopt a recycling policy for all campus buildings. Can this be added to the rules?", True, False, False)
        app.state.engine = eng
        app.state.worker = Worker(eng, app.state.supa)
        if not settings.worker_enabled:
            app.state.worker_note = "disabled by WORKER_ENABLED=false"
        elif not (settings.supabase_url and settings.supabase_service_role_key):
            app.state.worker_note = "disabled: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for background triage"
            log.warning(app.state.worker_note)
        else:
            app.state.task = asyncio.create_task(app.state.worker.run())
        log.info("EquiAI models loaded; version=%s", eng.info()["model_version"])
    except Exception as e:                                           # noqa: BLE001  keep /health alive so the problem can be diagnosed
        app.state.load_error = f"{type(e).__name__}: {e}"
        log.exception("model initialisation failed: %s", e)
    yield
    if app.state.worker:
        app.state.worker.stop()
    if app.state.task:
        await app.state.task
    await app.state.supa.close()


app = FastAPI(title=settings.app_name, version="2.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_credentials=True,
                   allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["Authorization", "Content-Type", "apikey", "x-client-info"])


@app.exception_handler(SupaError)
async def supa_error(_, e: SupaError):
    return JSONResponse(status_code=e.status, content={"detail": e.message})


def engine() -> Engine:
    if app.state.engine is None:
        raise HTTPException(503, f"The AI models are not loaded: {app.state.load_error}")
    return app.state.engine


def supa() -> Supa:
    return app.state.supa


async def require_admin(u: User):
    rows = await supa().select("profiles", {"select": "role", "id": f"eq.{u.id}"}, token=u.token)
    if not rows or rows[0]["role"] != "admin":
        raise HTTPException(403, "Only the System Admin can do this")


# ------------------------------------------------------------------ request bodies
class AnalyzeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(..., min_length=1, max_length=settings.max_request_chars)
    description: str = Field(..., min_length=1, max_length=settings.max_request_chars)
    with_bandit: bool = False
    with_explanation: bool = True
    topk: int = Field(5, ge=1, le=10)


class ResubmitIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=settings.max_request_chars)
    description: str = Field(..., min_length=1, max_length=settings.max_request_chars)
    proposed: Optional[str] = Field(None, max_length=20000)


class PassPolicyIn(BaseModel):
    new_title: Optional[str] = Field(None, max_length=settings.max_request_chars)
    new_description: Optional[str] = Field(None, max_length=settings.max_request_chars)
    new_proposed: Optional[str] = Field(None, max_length=20000)
    flag_reason: Optional[str] = Field(None, max_length=2000)


class ResolveIn(BaseModel):
    resolution: str = Field(..., pattern="^(Policy|Non-policy)$")
    reasoning: str = Field(..., min_length=10, max_length=4000)
    ambiguous_reason: Optional[str] = Field(None, max_length=200)


class SuggestionIn(BaseModel):
    action: str = Field(..., pattern="^(accepted|ignored|replaced|removed)$")
    final_tags: List[str] = Field(..., min_length=1, max_length=4)


class RatingIn(BaseModel):
    rating: str = Field(..., pattern="^(helpful|no_rating|not_helpful)$")


class ConsentIn(BaseModel):
    version: str = Field(..., min_length=1, max_length=100)
    accept: bool


class ReasonIn(BaseModel):
    reasoning: str = Field(..., min_length=10, max_length=4000)


class NoteIn(BaseModel):
    note: Optional[str] = Field(None, max_length=2000)


class ModeIn(BaseModel):
    enabled: bool
    routing: bool


class Counts(BaseModel):
    Executive: int = Field(..., ge=0)
    Faculty: int = Field(..., ge=0)
    Student: int = Field(..., ge=0)


class GovIn(BaseModel):
    initiator_kind: str
    weights: Optional[Dict[str, float]] = None
    eligible: Counts
    voted: Counts
    support: Counts
    participation_floor: float = 0.5
    trigger: float = 0.6


class MetaIn(BaseModel):
    new_feedback_events: int = Field(..., ge=0)
    new_verified_labels: int = Field(..., ge=0)
    min_feedback_events: int = settings.min_feedback_events
    min_verified_labels: int = settings.min_verified_labels


# ------------------------------------------------------------------ public
@app.get("/health")
def health():
    w = app.state.worker
    return dict(status="ok", models_ready=app.state.engine is not None, model_error=app.state.load_error,
                worker=(dict(w.stats, note=app.state.worker_note) if w else dict(note=app.state.worker_note)))


api = APIRouter(prefix=settings.api_prefix)


@api.get("/models/status")
async def model_status(u: User = CurrentUser):
    if app.state.engine is None:
        return {"status": "not_ready", "detail": app.state.load_error}
    i = app.state.engine.info()
    return {"status": "ready", "version": i["model_version"], "freeze_hash": i["freeze_hash"], "pilot_notice": i["pilot_notice"]}


@api.post("/analyze")
async def analyze(b: AnalyzeIn, u: User = CurrentUser):
    """Stateless diagnostic run of the models on any text (System Admin only). Nothing is stored. Real requests are triaged automatically
    after they are created; this is not open to everyone because unlimited free previews would let people probe the classifier."""
    await require_admin(u)
    try:
        return await run_in_threadpool(engine().triage, b.title.strip(), b.description.strip(), True, b.with_bandit, b.with_explanation, b.topk)
    except ValueError as e:
        raise HTTPException(422, str(e))


# ------------------------------------------------------------------ request-level AI (the caller's own token is forwarded; the database enforces who may do what)
@api.get("/ai/public-info")
async def public_info(u: User = CurrentUser):
    return await supa().rpc("ai_public_info", token=u.token)


@api.get("/requests/{rid}/ai")
async def request_ai(rid: str, u: User = CurrentUser):
    return await supa().rpc("ai_get_prediction", {"p_request": rid}, token=u.token)


@api.post("/requests/{rid}/triage")
async def triage_now(rid: str, u: User = CurrentUser):
    """Run triage immediately instead of waiting for the background worker (author or System Admin only)."""
    rows = await supa().select("requests", {"select": "id,initiator_id", "id": f"eq.{rid}"}, token=u.token)      # row-level security hides other people's requests
    if not rows:
        raise HTTPException(404, "Request not found")
    if rows[0]["initiator_id"] != u.id:
        await require_admin(u)
    w = app.state.worker
    if w is None or not await w.check_model(force=True):          # an explicit action always re-checks the active model version
        raise HTTPException(503, (w.stats["model_reason"] if w else app.state.load_error) or "AI is not available")
    return await w.process_triage(rid)


@api.post("/requests/{rid}/resubmit")
async def resubmit(rid: str, b: ResubmitIn, u: User = CurrentUser):
    await supa().rpc("resubmit_request", {"p_request": rid, "p_title": b.title, "p_description": b.description, "p_proposed": b.proposed}, token=u.token)
    return dict(status="resubmitted", note="AI triage runs again on the new text")


@api.post("/requests/{rid}/suggestion-response")
async def suggestion_response(rid: str, b: SuggestionIn, u: User = CurrentUser):
    return await supa().rpc("ai_record_suggestion_response", {"p_request": rid, "p_action": b.action, "p_final_tags": b.final_tags}, token=u.token)


@api.post("/requests/{rid}/transparency-rating")
async def transparency_rating(rid: str, b: RatingIn, u: User = CurrentUser):
    return await supa().rpc("ai_record_transparency_rating", {"p_request": rid, "p_rating": b.rating}, token=u.token)


@api.post("/requests/{rid}/admin/pass-policy")
async def pass_policy(rid: str, b: PassPolicyIn, u: User = CurrentUser):
    await supa().rpc("admin_pass_policy", {"p_request": rid, "p_new_title": b.new_title, "p_new_description": b.new_description,
                                            "p_new_proposed": b.new_proposed, "p_flag_reason": b.flag_reason}, token=u.token)
    return dict(status="voting")


@api.post("/requests/{rid}/admin/resolve-ambiguous")
async def resolve_ambiguous(rid: str, b: ResolveIn, u: User = CurrentUser):
    await supa().rpc("admin_resolve_ambiguous", {"p_request": rid, "p_resolution": b.resolution, "p_reasoning": b.reasoning, "p_ambiguous_reason": b.ambiguous_reason}, token=u.token)
    return dict(status="resolved", resolution=b.resolution)


@api.post("/requests/{rid}/admin/ai-retry")
async def ai_retry(rid: str, u: User = CurrentUser):
    await supa().rpc("admin_ai_retry", {"p_request": rid}, token=u.token)
    return dict(status="queued")


@api.post("/consent")
async def consent(b: ConsentIn, u: User = CurrentUser):
    await supa().rpc("record_consent", {"p_version": b.version, "p_accept": b.accept}, token=u.token)
    return dict(status="recorded")


# ------------------------------------------------------------------ System Admin: AI console
@api.get("/admin/ai/engine")
async def admin_engine(u: User = CurrentUser):
    await require_admin(u)
    w = app.state.worker
    if w:
        try:
            await w.check_model(force=True)
        except SupaError:
            pass                                                       # keep the last known state if the database is briefly unreachable
    return dict(engine=engine().info(), worker=(dict(w.stats, note=app.state.worker_note) if w else dict(note=app.state.worker_note)))


@api.get("/admin/ai/learning-status")
async def learning_status(u: User = CurrentUser):
    return await supa().rpc("meta_update_status", token=u.token)


@api.get("/admin/ai/fairness")
async def fairness(u: User = CurrentUser):
    return await supa().rpc("fairness_metrics", token=u.token)


@api.get("/admin/ai/models")
async def models(u: User = CurrentUser):
    return await supa().select("model_versions", {"select": "*", "order": "created_at.desc"}, token=u.token)


@api.get("/admin/ai/settings")
async def ai_settings(u: User = CurrentUser):
    await require_admin(u)
    rows = await supa().select("governance_settings", {"select": "ai_enabled,ai_routing_enabled,ai_pending_minutes,max_resubmissions,exploration,min_feedback_events,min_verified_labels", "id": "eq.1"}, token=u.token)
    return rows[0] if rows else {}


@api.post("/admin/ai/models/{vid}/approve")
async def approve(vid: str, b: ReasonIn, u: User = CurrentUser):
    await supa().rpc("approve_model_version", {"p_version": vid, "p_reasoning": b.reasoning}, token=u.token)
    return dict(status="approved")


@api.post("/admin/ai/models/{vid}/reject")
async def reject(vid: str, b: ReasonIn, u: User = CurrentUser):
    await supa().rpc("reject_model_version", {"p_version": vid, "p_reasoning": b.reasoning}, token=u.token)
    return dict(status="rejected")


@api.post("/admin/ai/rollback")
async def rollback(b: ReasonIn, u: User = CurrentUser):
    await supa().rpc("rollback_model_version", {"p_reasoning": b.reasoning}, token=u.token)
    return dict(status="rolled_back")


@api.post("/admin/ai/labels/{review_id}/verify")
async def verify_label(review_id: str, b: NoteIn, u: User = CurrentUser):
    await supa().rpc("verify_admin_label", {"p_review": review_id, "p_note": b.note}, token=u.token)
    return dict(status="verified")


@api.post("/admin/ai/mode")
async def ai_mode(b: ModeIn, u: User = CurrentUser):
    """enabled=false: AI off. enabled=true, routing=false: SHADOW mode (the AI only attaches predictions; every request keeps its normal status).
    routing=true: requests are routed by the AI class; switch on only when the app has screens for the Non-policy and Ambiguous states."""
    return await supa().rpc("admin_set_ai_mode", {"p_enabled": b.enabled, "p_routing": b.routing}, token=u.token)


# ------------------------------------------------------------------ pure rules (no database access)
@api.post("/governance/evaluate")
def gov(b: GovIn, u: User = CurrentUser):
    try:
        return governance.evaluate_vote(b.initiator_kind, b.weights or settings.default_weights, b.eligible.model_dump(), b.voted.model_dump(),
                                        b.support.model_dump(), b.participation_floor, b.trigger)
    except (ValueError, KeyError) as e:
        raise HTTPException(422, str(e))


@api.post("/meta-update/check")
def meta(b: MetaIn, u: User = CurrentUser):
    return governance.meta_update_decision(b.new_feedback_events, b.new_verified_labels, b.min_feedback_events, b.min_verified_labels)


app.include_router(api)
