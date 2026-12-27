"""The FastAPI backend through HTTP, against Postgres + PostgREST (Supabase's REST layer) with the real saved models.
Run: tests/db/replay.sh eq ; POSTGREST_BIN=/path/postgrest DATABASE_URL="host=/tmp port=5544 dbname=eq user=postgres" pytest tests/test_backend.py"""
import json, os, uuid
import httpx, numpy as np, pytest
from conftest import GATEWAY_URL, JWT_SECRET, make_token
from dbutil import DB, DSN, mkuser

pytestmark = pytest.mark.skipif(not DSN or not os.environ.get("POSTGREST_BIN"), reason="needs DATABASE_URL and POSTGREST_BIN")


@pytest.fixture(scope="module")
def db():
    d = DB()
    d.run("truncate public.requests cascade; truncate public.consent_records; delete from public.profiles; delete from auth.users;", fetch=False)
    d.run("update public.governance_settings set ai_enabled=true, ai_routing_enabled=false, max_resubmissions=5, ai_pending_minutes=15, min_feedback_events=150, min_verified_labels=15 where id=1", fetch=False)
    d.run("update public.model_versions set freeze_hash='3e42d2dd9c09a527' where version_label='v1.0-pilot'", fetch=False)
    return d


@pytest.fixture(scope="module")
def U(db):
    return dict(s1=mkuser(db, "S1", "student"), s2=mkuser(db, "S2", "student"), f1=mkuser(db, "F1", "faculty"), e1=mkuser(db, "E1", "executive"),
                a1=mkuser(db, "A1", "admin"), a2=mkuser(db, "A2", "admin"))


@pytest.fixture(scope="module")
def policy(db):
    return db.one("select id from public.policies order by code limit 1")


@pytest.fixture(scope="module")
def client(postgrest, db, U):
    from fastapi.testclient import TestClient
    import app.main as m
    with TestClient(m.app) as c:
        yield c


def H(uid): return {"Authorization": f"Bearer {make_token(uid)}"}


def rpc(uid, fn, args):
    """What the unchanged app does: call a database function through Supabase's REST layer with the user's own token."""
    r = httpx.post(f"{GATEWAY_URL}/rest/v1/rpc/{fn}", json=args, headers={**H(uid), "apikey": "x"})
    assert r.status_code < 300, (fn, r.status_code, r.text)
    return r.json() if r.content else None


def select(uid, table, query):
    r = httpx.get(f"{GATEWAY_URL}/rest/v1/{table}?{query}", headers={**H(uid), "apikey": "x"}); assert r.status_code < 300, r.text; return r.json()


def worker_cycle(client):
    w = client.app.state.worker; w._last_model_check = 0; w.stats["model_ok"] = None; w._last_sweep = 0
    return client.portal.call(w.run_once)


def create(db, U, policy, ex, who="s1", suffix=""):
    return rpc(U[who], "create_request", dict(p_policy=policy, p_title=ex["title"] + suffix, p_description=ex["description"], p_proposed="Proposed wording.",
                                                p_question="Should this change be made?", p_stance="yes", p_tags=["cost"], p_reasoning="Because."))


def example(examples, klass): return [r for r, o in examples if o["model1"]["predicted_class"] == klass][0]
def row(db, rid): return db.run("select status, ai_status, ai_route, ai_category, current_prediction_id is not null, ai_attempts from public.requests where id=%s", (rid,))[0]


def set_mode(db, routing): db.run("update public.governance_settings set ai_routing_enabled=%s where id=1", (routing,), fetch=False)


# ------------------------------------------------------------------------------------------------------------ auth
def test_authentication(client, U):
    assert client.get("/health").json()["models_ready"] is True
    assert client.get("/api/v1/ai/public-info").status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(U['s1'], secret='another-secret-that-is-long-enough-123')}"}).status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(U['s1'], exp=-10)}"}).status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(U['s1'], aud='other')}"}).status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(None, role='anon')}"}).status_code == 401
    r = client.get("/api/v1/ai/public-info", headers=H(U["s1"]))
    assert r.status_code == 200 and r.json()["model_version"] == "v1.0-pilot" and r.json()["ai_enabled"] is True


# ------------------------------------------------------------------------------------------------------------ shadow mode (the unchanged app)
def test_shadow_mode_leaves_the_app_flow_untouched(client, db, U, policy, examples):
    set_mode(db, False)
    ex = example(examples, "Policy")
    rid = create(db, U, policy, ex)
    assert row(db, rid)[:2] == ("scope_review", "pending")                               # the app sees its usual status immediately
    assert worker_cycle(client) >= 1
    st, ai, route, cat, has_pred, attempts = row(db, rid)
    assert (st, ai, route) == ("scope_review", "ok", "policy") and cat and has_pred and attempts == 1
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,)) == 0   # no bandit decisions are made in shadow mode
    p = client.get(f"/api/v1/requests/{rid}/ai", headers=H(U["s1"])).json()
    assert p["prediction"]["class"] == "Policy" and p["prediction"]["explanation"] and p["author"]["suggestion"] is None
    assert client.get(f"/api/v1/requests/{rid}/ai", headers=H(U["s2"])).status_code == 400   # other people do not see it before voting
    rpc(U["a1"], "review_scope", dict(p_request=rid, p_pass=True, p_reason=""))              # the original app's own admin action still works
    assert row(db, rid)[0] == "voting"
    # in shadow mode the Admin keeps every original option, including declining a request the AI classified as Policy
    rid_d = create(db, U, policy, ex, suffix=" decline me")
    worker_cycle(client); assert row(db, rid_d)[2] == "policy"
    rpc(U["a1"], "review_scope", dict(p_request=rid_d, p_pass=False, p_reason="Out of scope for this pilot."))
    assert row(db, rid_d)[0] == "declined"
    assert rpc(U["s1"], "ai_public_info", {})["ai_routing_enabled"] is False

    # an Admin can pass the request before the AI has finished; the prediction is still attached and the status does not move back
    rid2 = create(db, U, policy, ex, suffix=" two")
    rpc(U["a1"], "review_scope", dict(p_request=rid2, p_pass=True, p_reason=""))
    assert worker_cycle(client) >= 1
    assert row(db, rid2)[:3] == ("voting", "ok", "policy")

    # Non-policy and Ambiguous requests are NOT routed in shadow mode: the status stays as the app knows it
    for klass, route in (("Non-policy", "non_policy"), ("Ambiguous", "ambiguous")):
        r3 = create(db, U, policy, example(examples, klass), suffix="")                      # the exact example text: the classifier is sensitive to small edits near its decision boundary
        worker_cycle(client)
        assert row(db, r3)[:3] == ("scope_review", "ok", route)
        assert db.one("select count(*) from public.request_notices where request_id=%s", (r3,)) == 0


# ------------------------------------------------------------------------------------------------------------ routing mode through the API
def test_admin_mode_switch_and_routing_flow(client, db, U, policy, examples):
    assert client.post("/api/v1/admin/ai/mode", json=dict(enabled=True, routing=True), headers=H(U["s1"])).status_code == 400   # only the System Admin
    r = client.post("/api/v1/admin/ai/mode", json=dict(enabled=True, routing=True), headers=H(U["a1"]))
    assert r.status_code == 200 and r.json()["ai_routing_enabled"] is True
    ex = example(examples, "Policy")
    rid = create(db, U, policy, ex, suffix=" routed")
    assert row(db, rid)[:2] == ("ai_pending", "pending")
    assert db.one("select count(*) from public.requests where id=%s", (rid,)) == 1
    assert select(U["s2"], "requests", f"id=eq.{rid}") == []                                  # private to the author and the Admin while the AI decides
    # leaving routing mode while a request is waiting would strand it
    r = client.post("/api/v1/admin/ai/mode", json=dict(enabled=True, routing=False), headers=H(U["a1"]))
    assert r.status_code == 400 and "waiting" in r.json()["detail"]
    worker_cycle(client)
    assert row(db, rid)[:3] == ("scope_review", "ok", "policy")
    p = client.get(f"/api/v1/requests/{rid}/ai", headers=H(U["s1"])).json()
    sug = p["author"]["suggestion"]; assert sug and sug["tag_id"] in sug["eligible_arms"] and sug["tag_name"] and p["author"]["transparency"]["depth"] in ("none", "top1", "top3", "top5")

    # Admin: spelling fix only, may flag, never blocks voting
    r = client.post(f"/api/v1/requests/{rid}/admin/pass-policy", json=dict(new_description="Completely different text about parking fees and shuttle buses."), headers=H(U["a1"]))
    assert r.status_code == 400 and "only correct spelling" in r.json()["detail"]
    r = client.post(f"/api/v1/requests/{rid}/admin/pass-policy", json=dict(new_description=ex["description"].rstrip(".") + " .", flag_reason="Wording may overlap an existing rule."), headers=H(U["a1"]))
    assert r.status_code == 200 and row(db, rid)[0] == "voting"
    assert sorted(n["kind"] for n in select(U["s1"], "request_notices", f"request_id=eq.{rid}")) == ["flag", "grammar_edit"]
    assert select(U["s2"], "admin_reviews", f"request_id=eq.{rid}") == []

    # author-only rewards
    tag = sug["tag_id"]
    assert client.post(f"/api/v1/requests/{rid}/suggestion-response", json=dict(action="accepted", final_tags=["cost"]), headers=H(U["s1"])).status_code == 400
    r = client.post(f"/api/v1/requests/{rid}/suggestion-response", json=dict(action="accepted", final_tags=["cost", tag]), headers=H(U["s1"]))
    assert r.status_code == 200 and r.json()["reward"] == 1
    assert client.post(f"/api/v1/requests/{rid}/suggestion-response", json=dict(action="accepted", final_tags=["cost", tag]), headers=H(U["s1"])).status_code == 400
    assert client.post(f"/api/v1/requests/{rid}/suggestion-response", json=dict(action="accepted", final_tags=["cost", tag]), headers=H(U["s2"])).status_code == 400
    assert client.post(f"/api/v1/requests/{rid}/transparency-rating", json=dict(rating="helpful"), headers=H(U["s1"])).json()["reward"] == 1
    assert client.post(f"/api/v1/requests/{rid}/suggestion-response", json=dict(action="nope", final_tags=["cost"]), headers=H(U["s1"])).status_code == 422


def test_non_policy_stops_and_author_resubmits(client, db, U, policy, examples):
    ex = example(examples, "Non-policy")
    rid = create(db, U, policy, ex)
    worker_cycle(client)
    assert row(db, rid)[:3] == ("not_policy", "ok", "non_policy")
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,)) == 0
    assert "edit your request" in client.get(f"/api/v1/requests/{rid}/ai", headers=H(U["s1"])).json()["non_policy_reason"]
    assert client.post(f"/api/v1/requests/{rid}/resubmit", json=dict(title=ex["title"], description=ex["description"]), headers=H(U["s1"])).status_code == 400   # unchanged text
    assert client.post(f"/api/v1/requests/{rid}/resubmit", json=dict(title="Add a recycling rule for campus buildings", description="The university should adopt a recycling policy for every campus building. Can the rules be changed to require it?"), headers=H(U["s2"])).status_code == 400
    r = client.post(f"/api/v1/requests/{rid}/resubmit", json=dict(title="Add a recycling rule for campus buildings", description="The university should adopt a recycling policy for every campus building. Can the rules be changed to require it?"), headers=H(U["s1"]))
    assert r.status_code == 200 and row(db, rid)[:2] == ("ai_pending", "pending")
    worker_cycle(client)
    assert row(db, rid)[1] == "ok" and row(db, rid)[5] == 2                                      # a second attempt, on the new text


def test_ambiguous_admin_resolution_then_bandit(client, db, U, policy, examples):
    ex = example(examples, "Ambiguous")
    rid = create(db, U, policy, ex, who="s2")
    worker_cycle(client)
    assert row(db, rid)[:3] == ("ambiguous_review", "ok", "ambiguous")
    assert db.one("select advisory from public.model_predictions where request_id=%s", (rid,)) is True
    assert client.post(f"/api/v1/requests/{rid}/admin/resolve-ambiguous", json=dict(resolution="Policy", reasoning="short"), headers=H(U["a1"])).status_code == 422
    assert client.post(f"/api/v1/requests/{rid}/admin/resolve-ambiguous", json=dict(resolution="Policy", reasoning="Clearly asks for a rule change to the attendance policy."), headers=H(U["s1"])).status_code == 400
    r = client.post(f"/api/v1/requests/{rid}/admin/resolve-ambiguous", json=dict(resolution="Policy", reasoning="Clearly asks for a rule change to the attendance policy.", ambiguous_reason="mixed_issues"), headers=H(U["a1"]))
    assert r.status_code == 200 and row(db, rid)[0] == "voting"
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,)) == 0
    worker_cycle(client)                                                                          # the worker makes the bandit decisions now
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,)) == 2
    assert worker_cycle(client) == 0                                                              # and only once


# ------------------------------------------------------------------------------------------------------------ failures never lose a request
def test_worker_failure_paths(client, db, U, policy, examples, monkeypatch):
    ex = example(examples, "Policy"); eng = client.app.state.engine
    rid = create(db, U, policy, ex, suffix=" boom")
    monkeypatch.setattr(eng, "triage", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("model exploded")))
    worker_cycle(client)
    assert row(db, rid)[:2] == ("scope_review", "failed")                                         # manual path, request not lost
    assert db.one("select error from public.model_predictions where request_id=%s and status='failed'", (rid,)) == "engine error: RuntimeError"
    monkeypatch.undo()
    assert client.post(f"/api/v1/requests/{rid}/admin/ai-retry", headers=H(U["s1"])).status_code == 400
    assert client.post(f"/api/v1/requests/{rid}/admin/ai-retry", headers=H(U["a1"])).status_code == 200
    assert row(db, rid)[:2] == ("ai_pending", "pending")
    worker_cycle(client); assert row(db, rid)[1] == "ok"

    # the text is edited while the model is running: the prediction is rejected and the request is picked up again
    rid2 = create(db, U, policy, ex, suffix=" stale"); real = eng.triage
    def edit_then_triage(*a, **k):
        db.run("update public.requests set title = title || ' edited' where id=%s", (rid2,), fetch=False); return real(*a, **k)
    monkeypatch.setattr(eng, "triage", edit_then_triage)
    worker_cycle(client)
    assert row(db, rid2)[:2] == ("ai_pending", "pending")
    monkeypatch.undo(); worker_cycle(client); assert row(db, rid2)[1] == "ok"

    # a request nobody triaged within the configured time moves to the manual path (the worker runs the sweep itself)
    rid3 = create(db, U, policy, ex, suffix=" old")
    db.run("update public.requests set created_at = now() - interval '2 hours' where id=%s", (rid3,), fetch=False)
    w = client.app.state.worker; w._last_sweep = 0
    monkeypatch.setattr(eng, "triage", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("x")))
    worker_cycle(client); monkeypatch.undo()
    assert row(db, rid3)[1] == "failed"
    # empty description: the AI is skipped and the request goes the manual way
    rid4 = rpc(U["s1"], "create_request", dict(p_policy=policy, p_title="No description", p_description=None, p_proposed=None, p_question="Q?", p_stance="yes", p_tags=["cost"], p_reasoning=None))
    assert row(db, rid4)[:2] == ("scope_review", "skipped")


def test_engine_must_match_the_active_model_version(client, db, U, policy, examples):
    rid = create(db, U, policy, example(examples, "Policy"), suffix=" mismatch")
    db.run("update public.model_versions set freeze_hash='other' where status='active'", fetch=False)
    try:
        assert worker_cycle(client) == 0 and row(db, rid)[1] == "pending"                           # triage paused, nothing is rejected or lost
        h = client.get("/health").json()["worker"]
        assert h["model_ok"] is False and "not the database's active version" in h["model_reason"]
        assert client.post(f"/api/v1/requests/{rid}/triage", headers=H(U["s1"])).status_code == 503
    finally:
        db.run("update public.model_versions set freeze_hash='3e42d2dd9c09a527' where status='active'", fetch=False)
    assert client.post(f"/api/v1/requests/{rid}/triage", headers=H(U["s2"])).status_code == 404       # someone else's request is invisible
    r = client.post(f"/api/v1/requests/{rid}/triage", headers=H(U["s1"]))
    assert r.status_code == 200 and r.json()["outcome"] == "ok" and row(db, rid)[1] == "ok"
    assert client.post(f"/api/v1/requests/{rid}/triage", headers=H(U["s1"])).json()["outcome"] == "noop"   # safe to call twice


# ------------------------------------------------------------------------------------------------------------ System Admin console
def test_admin_console_endpoints(client, db, U):
    for path in ("/api/v1/admin/ai/engine",):
        assert client.get(path, headers=H(U["s1"])).status_code == 403
    e = client.get("/api/v1/admin/ai/engine", headers=H(U["a1"])).json()
    assert e["engine"]["freeze_hash"] == "3e42d2dd9c09a527" and e["worker"]["model_ok"] is True and e["engine"]["embedder"]["kind"] == "bge"
    assert client.get("/api/v1/admin/ai/learning-status", headers=H(U["s1"])).status_code == 400
    ls = client.get("/api/v1/admin/ai/learning-status", headers=H(U["a1"])).json()
    assert ls["update_cycle_allowed"] is False and ls["min_feedback_events"] == 150
    assert isinstance(client.get("/api/v1/admin/ai/fairness", headers=H(U["a1"])).json(), list)
    models = client.get("/api/v1/admin/ai/models", headers=H(U["a1"])).json()
    assert [m["version_label"] for m in models] == ["v1.0-pilot"] and client.get("/api/v1/admin/ai/models", headers=H(U["s1"])).json() == []
    vid = models[0]["id"]
    assert client.post(f"/api/v1/admin/ai/models/{vid}/approve", json=dict(reasoning="short reason"), headers=H(U["a1"])).status_code == 400     # not a candidate / too short
    assert client.post("/api/v1/admin/ai/rollback", json=dict(reasoning="A long enough reason to roll back."), headers=H(U["a1"])).status_code == 400   # nothing to roll back to
    assert client.post("/api/v1/consent", json=dict(version="v1", accept=True), headers=H(U["s1"])).status_code == 200
    assert db.one("select public.has_consent(%s)", (U["s1"],)) is True


def test_pure_rules_need_a_token_and_match(client, U):
    body = dict(initiator_kind="student", eligible=dict(Executive=5, Faculty=20, Student=300), voted=dict(Executive=5, Faculty=20, Student=300), support=dict(Executive=5, Faculty=20, Student=300))
    assert client.post("/api/v1/governance/evaluate", json=body).status_code == 401
    r = client.post("/api/v1/governance/evaluate", json=body, headers=H(U["s1"])).json()
    assert r["weighted_score"] == 1.0 and r["review_triggered"] is True
    assert client.post("/api/v1/governance/evaluate", json=dict(body, initiator_kind="alien"), headers=H(U["s1"])).status_code == 422
    assert client.post("/api/v1/meta-update/check", json=dict(new_feedback_events=150, new_verified_labels=15), headers=H(U["s1"])).json()["update_cycle_allowed"] is True


def test_leave_routing_mode_and_database_down(client, db, U, policy, examples):
    # resolve whatever is waiting, then leaving routing mode is allowed again
    db.run("update public.requests set status='scope_review', ai_status='ok' where status in ('ai_pending','ambiguous_review')", fetch=False)
    r = client.post("/api/v1/admin/ai/mode", json=dict(enabled=True, routing=False), headers=H(U["a1"]))
    assert r.status_code == 200 and r.json()["ai_routing_enabled"] is False
    assert client.post("/api/v1/admin/ai/mode", json=dict(enabled=False, routing=True), headers=H(U["a1"])).status_code == 400    # routing needs AI
    # the database layer being unreachable is reported, not hidden
    from app.supa import Supa
    import asyncio
    dead = Supa(base_url="http://127.0.0.1:9", service_key="x", anon_key="x", timeout=1)
    with pytest.raises(Exception, match="unreachable"):
        asyncio.run(dead.rpc("ai_work_queue", {}))


# ------------------------------------------------------------------------------------------------------------ merged-package additions
def test_analyze_is_an_admin_only_stateless_diagnostic(client, db, U, examples):
    ex = example(examples, "Policy"); before = db.one("select count(*) from public.model_predictions") + db.one("select count(*) from public.rl_interactions")
    assert client.post("/api/v1/analyze", json=ex, headers=H(U["s1"])).status_code == 403          # unlimited free previews would let people probe the classifier
    assert client.post("/api/v1/analyze", json=ex).status_code == 401
    r = client.post("/api/v1/analyze", json=dict(ex, with_bandit=True), headers=H(U["a1"]))
    j = r.json(); assert r.status_code == 200 and j["model1"]["predicted_class"] == "Policy" and j["model2"] and j["explanation"]["model1"]["toward"] and j["input"]["truncated"] is False
    assert db.one("select count(*) from public.model_predictions") + db.one("select count(*) from public.rl_interactions") == before   # nothing is stored, no bandit rows
    assert client.post("/api/v1/analyze", json=dict(ex, title=""), headers=H(U["a1"])).status_code == 422
    assert client.post("/api/v1/analyze", json=dict(ex, unknown=1), headers=H(U["a1"])).status_code == 422
    long = client.post("/api/v1/analyze", json=dict(title="Add a recycling policy", description=("The campus needs a clear sustainability policy covering recycling, energy and waste. " * 70)[:4990]), headers=H(U["a1"])).json()
    assert long["input"]["truncated"] is True and long["input"]["bge_tokens"] > 512                  # the 512-token limit is reported, not silent
    amb = client.post("/api/v1/analyze", json=example(examples, "Ambiguous"), headers=H(U["a1"])).json()
    assert amb["advisory"] is True and amb["model2"] and amb["model1"]["route_reason"]


def test_status_health_and_cors(client, U):
    h = client.get("/health").json()
    assert h["status"] == "ok" and h["models_ready"] is True and h["model_error"] is None
    s = client.get("/api/v1/models/status", headers=H(U["s1"])).json()
    assert s["status"] == "ready" and s["version"] == "1.0-pilot" and s["freeze_hash"] == "3e42d2dd9c09a527" and "suggestions" in s["pilot_notice"]
    assert client.get("/api/v1/models/status").status_code == 401
    for origin in ("http://localhost:8081", "http://localhost:8080", "http://localhost:19006"):      # Expo web dev, the Docker frontend, Expo classic web
        r = client.options("/api/v1/models/status", headers={"Origin": origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"})
        assert r.status_code == 200 and r.headers["access-control-allow-origin"] == origin
    assert "access-control-allow-origin" not in client.options("/api/v1/models/status", headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "GET"}).headers


def test_local_token_verification_mode(client, U, monkeypatch):
    import app.security as sec
    monkeypatch.setattr(sec.settings, "supabase_jwt_secret", JWT_SECRET)
    assert client.get("/api/v1/ai/public-info", headers=H(U["s1"])).status_code == 200
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(U['s1'], secret='another-secret-that-is-long-enough-123')}"}).status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(U['s1'], exp=-5)}"}).status_code == 401
    assert client.get("/api/v1/ai/public-info", headers={"Authorization": f"Bearer {make_token(None, role='anon')}"}).status_code == 401
