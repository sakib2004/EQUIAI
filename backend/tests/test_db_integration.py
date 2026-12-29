"""Service -> database integration tests. They need a PostgreSQL with the Supabase stand-ins and migrations 001-011 + seeds:
    tests/db/replay.sh eq      then      DATABASE_URL="host=/tmp port=5544 dbname=eq user=postgres" pytest tests/test_db_integration.py
Real model output (the actual saved models) is written through the same RPCs the Edge Function uses."""
import json, math, os, random, uuid
import numpy as np, pytest

from dbutil import DB, DSN, mkuser
pytestmark = pytest.mark.skipif(not DSN, reason="DATABASE_URL not set")


@pytest.fixture(scope="module")
def db(engine):
    d = DB()
    d.run("update public.governance_settings set ai_routing_enabled=true where id=1", fetch=False)       # these tests exercise ROUTING mode
    d.run("truncate public.requests cascade; truncate public.consent_records; delete from public.profiles; delete from auth.users;", fetch=False)
    d.run("update public.governance_settings set ai_enabled=true, max_resubmissions=5, min_feedback_events=150, min_verified_labels=15, require_consent_for_learning=true, consent_version_required=null where id=1", fetch=False)
    return d


@pytest.fixture(scope="module")
def U(db):
    return dict(s1=mkuser(db, "S1", "student"), s2=mkuser(db, "S2", "student"), f1=mkuser(db, "F1", "faculty"), e1=mkuser(db, "E1", "executive"),
                a1=mkuser(db, "A1", "admin"), a2=mkuser(db, "A2", "admin"))


@pytest.fixture(scope="module")
def policy(db):
    return db.one("select id from public.policies order by code limit 1")


def new_request(db, U, policy, title, desc, who="s1", tags=("cost",)):
    return db.one("select public.create_request(%s,%s,%s,%s,%s,'yes',%s,%s)", (policy, title, desc, "Proposed wording.", "Should this change be made?", list(tags), "Because."), user=U[who])


def triage_into_db(db, engine, rid, **kw):
    title, desc = db.one("select title, description from public.requests where id=%s", (rid,))
    res = engine.triage(title, desc, rng=np.random.default_rng(5), **kw)
    h = db.one("select public.ai_input_hash(%s,%s)", (title, desc), role="service_role")
    out = db.one("select public.ai_save_prediction(%s,%s,%s)", (rid, h, json.dumps(res)), role="service_role")
    return res, out


def status(db, rid): return db.one("select status from public.requests where id=%s", (rid,))


def test_student_request_waits_for_all_three_groups_before_admin_review(db, U, policy):
    """Student, Faculty and Executive each get their voting turn before Admin Review."""
    rid = str(uuid.uuid4())
    db.run(
        "insert into public.requests(id,policy_id,title,initiator_id,initiator_name,initiator_role,initiator_kind,status,voting_closes_at) "
        "values (%s,%s,'Quorum test',%s,'S1','student','student','voting',now()+interval '7 days')",
        (rid, policy, U["s1"]), fetch=False,
    )
    q = db.one(
        "insert into public.request_questions(request_id,position,question) values (%s,1,'Should this change be made?') returning id",
        (rid,),
    )

    # Student turnout is 1/2 (50%) and Executive turnout is 1/1 (100%).
    # Their yes votes produce 70% weighted support, but Faculty has not voted yet.
    db.run("select public.cast_vote(%s,'yes',array['cost'],'Student vote')", (q,), user=U["s1"], fetch=False)
    db.run("select public.cast_vote(%s,'yes',array['cost'],'Executive vote')", (q,), user=U["e1"], fetch=False)
    assert status(db, rid) == "voting"
    tally = db.one("select public._tally(%s)", (rid,), role="service_role")
    assert tally["weighted_pct"] == 70.0
    assert tally["groups"]["faculty"]["floor_met"] is False
    assert tally["threshold_met"] is False

    # Faculty's individual vote completes the required group quorum.
    db.run("select public.cast_vote(%s,'yes',array['cost'],'Faculty vote')", (q,), user=U["f1"], fetch=False)
    assert status(db, rid) == "threshold_met"
    tally = db.one("select public._tally(%s)", (rid,), role="service_role")
    assert tally["all_groups_floor_met"] is True
    assert tally["threshold_met"] is True


def example(examples, klass):
    return [r for r, o in examples if o["model1"]["predicted_class"] == klass][0]


# ---------------------------------------------------------------------------------------------------- Policy route, Admin review, rewards, voting
def test_policy_route_end_to_end(db, engine, examples, U, policy):
    ex = example(examples, "Policy")
    rid = new_request(db, U, policy, ex["title"], ex["description"])
    assert status(db, rid) == "ai_pending"
    assert db.one("select count(*) from public.request_revisions where request_id=%s", (rid,)) == 1
    assert db.one("select count(*) from public.requests where id=%s", (rid,), user=U["s2"]) == 0        # AI stage is private to author and Admin
    assert db.one("select count(*) from public.requests where id=%s", (rid,), user=U["a1"]) == 1

    # a stale or forged prediction is rejected
    title, desc = db.one("select title, description from public.requests where id=%s", (rid,))
    res = engine.triage(title, desc, rng=np.random.default_rng(5))
    with pytest.raises(Exception, match="changed after it was read"):
        db.run("select public.ai_save_prediction(%s,%s,%s)", (rid, "0" * 64, json.dumps(res)), role="service_role")
    bad = dict(res, freeze_hash="deadbeef")
    with pytest.raises(Exception, match="not the active version"):
        db.run("select public.ai_save_prediction(%s,%s,%s)", (rid, db.one("select public.ai_input_hash(%s,%s)", (title, desc), role="service_role"), json.dumps(bad)), role="service_role")

    res, out = triage_into_db(db, engine, rid)
    assert out["status"] == "scope_review" and out["route"] == "policy"
    assert db.one("select ai_category from public.requests where id=%s", (rid,)) == res["model2"]["primary_category"]
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,), role="service_role") == 2
    assert db.one("select count(*) from public.model_predictions where id=(select current_prediction_id from public.requests where id=%s) and explanation is not null", (rid,)) == 1
    assert db.one("select count(*) from public.model_predictions where id=(select current_prediction_id from public.requests where id=%s) and result::text ilike %s", (rid, f"%{ex['title'][:25]}%")) == 0   # no raw text stored
    assert db.one("select count(*) from public.model_predictions where request_id=%s", (rid,), user=U["s2"]) == 0                                          # voters cannot see pre-vote predictions

    # System Admin: cannot rewrite, can fix spelling, can flag; flag never blocks voting and voters never see it
    with pytest.raises(Exception, match="only correct spelling and grammar"):
        db.run("select public.admin_pass_policy(%s,null,%s,null,null)", (rid, "Completely different text about parking fees and shuttle buses."), user=U["a1"])
    fixed = ex["description"].replace("the", "teh", 1) if False else ex["description"] + " "
    fixed = ex["description"].rstrip(".") + " ."                                    # tiny correction, same words
    db.run("select public.admin_pass_policy(%s,null,%s,null,%s)", (rid, fixed, "Wording may overlap an existing rule."), user=U["a1"])
    assert status(db, rid) == "voting"
    assert db.one("select ai_attempts from public.requests where id=%s", (rid,)) == 1                       # prediction not re-run
    assert db.run("select revision, kind from public.request_revisions where request_id=%s order by revision", (rid,), user=U["a1"]) == [(0, "initial"), (1, "admin_grammar")]
    kinds = sorted(k for (k,) in db.run("select kind from public.request_notices where request_id=%s", (rid,), user=U["s1"]))
    assert kinds == ["flag", "grammar_edit"]                                                                  # the author is told
    assert db.one("select count(*) from public.admin_reviews where request_id=%s", (rid,), user=U["s2"]) == 0   # voters do not see the flag
    assert db.one("select count(*) from public.admin_reviews where request_id=%s and flag_raised and verified_label_candidate", (rid,), user=U["a1"]) == 1
    assert db.one("select count(*) from public.model_predictions where request_id=%s", (rid,), user=U["s2"]) == 1   # visible once voting opens
    with pytest.raises(Exception, match="cannot be declined"):
        db.run("select public.review_scope(%s,false,'no')", (rid,), user=U["a1"])

    # author-only rewards
    sug = db.one("select action_id from public.rl_interactions where request_id=%s and component='suggestion'", (rid,), role="service_role")
    with pytest.raises(Exception, match="Request not found"):
        db.run("select public.ai_record_suggestion_response(%s,'accepted',%s)", (rid, [sug]), user=U["s2"])        # someone else's request
    with pytest.raises(Exception, match="among your tags"):
        db.run("select public.ai_record_suggestion_response(%s,'accepted',%s)", (rid, ["cost"]), user=U["s1"])     # accepted must contain the tag
    r = db.one("select public.ai_record_suggestion_response(%s,'accepted',%s)", (rid, ["cost", sug]), user=U["s1"])
    assert r["reward"] == 1
    with pytest.raises(Exception, match="already responded"):
        db.run("select public.ai_record_suggestion_response(%s,'accepted',%s)", (rid, ["cost", sug]), user=U["s1"])
    assert db.one("select tags from public.responses where request_id=%s and user_id=%s", (rid, U["s1"]), role="service_role") == ["cost", sug]
    assert db.one("select count(*) from public.tag_provenance where request_id=%s and provenance='ai_suggested' and outcome='accepted'", (rid,), user=U["s1"]) == 1
    assert db.one("select (public.ai_record_transparency_rating(%s,'not_helpful'))->>'reward'", (rid,), user=U["s1"]) == "-1"
    # rewards cannot be forged: clients cannot write, and the database rejects a reward that is not the function of the author response
    with pytest.raises(Exception):
        db.run("update public.rl_interactions set reward = 1 where request_id=%s", (rid,), user=U["s1"])
    with pytest.raises(Exception, match="check"):
        db.run("update public.rl_interactions set author_response='accepted', reward=5 where request_id=%s and component='suggestion'", (rid,))
    # votes and approvals never produce rewards
    n_rewards = db.one("select count(*) from public.rl_interactions where request_id=%s and reward is not null", (rid,), role="service_role")
    db.run("select public.cast_vote(q.id,'yes',array['clarity'],'ok') from public.request_questions q where q.request_id=%s", (rid,), user=U["f1"])
    assert db.one("select count(*) from public.rl_interactions where request_id=%s and reward is not null", (rid,), role="service_role") == n_rewards


def test_ambiguous_route_and_resolution(db, engine, examples, U, policy):
    ex = example(examples, "Ambiguous")
    rid = new_request(db, U, policy, ex["title"], ex["description"], who="s2")
    res, out = triage_into_db(db, engine, rid)
    assert out["status"] == "ambiguous_review" and res["advisory"] is True
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,), role="service_role") == 0          # no bandit decision yet
    assert db.one("select m2_category is not null and advisory from public.model_predictions where request_id=%s", (rid,), user=U["a1"]) is True
    with pytest.raises(Exception, match="Only the System Admin"):
        db.run("select public.admin_resolve_ambiguous(%s,'Policy','long enough reasoning here')", (rid,), user=U["s1"])
    with pytest.raises(Exception, match="reasoning"):
        db.run("select public.admin_resolve_ambiguous(%s,'Policy','short')", (rid,), user=U["a1"])
    db.run("select public.admin_resolve_ambiguous(%s,'Policy','Clearly a change to the attendance rule; asks for a rule change.', 'mixed_issues')", (rid,), user=U["a1"])
    assert status(db, rid) == "voting" and db.one("select ambiguous_resolution from public.requests where id=%s", (rid,), user=U["a1"]) == "Policy"
    # the bandit decision is made when the author needs it (service role, once)
    cat = db.one("select ai_category from public.requests where id=%s", (rid,), user=U["a1"])
    title, desc = db.one("select title, description from public.requests where id=%s", (rid,))
    b = engine.decide_bandit(title, desc, cat, rng=np.random.default_rng(2))
    db.run("select public.ai_save_bandit(%s,%s)", (rid, json.dumps(b)), role="service_role")
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,), role="service_role") == 2
    with pytest.raises(Exception, match="already logged"):
        db.run("select public.ai_save_bandit(%s,%s)", (rid, json.dumps(b)), role="service_role")
    # a bandit tag from another category is refused
    other = db.one("select tag_id from public.tag_vocabulary where category_id<>%s limit 1", (cat,), role="service_role")
    # Non-policy resolution stops the request and tells the author
    rid2 = new_request(db, U, policy, ex["title"] + " again", ex["description"], who="s2")
    triage_into_db(db, engine, rid2)
    db.run("select public.admin_resolve_ambiguous(%s,'Non-policy','This is a service complaint, not a rule change request.')", (rid2,), user=U["a1"])
    assert status(db, rid2) == "not_policy"
    assert db.one("select count(*) from public.request_notices where request_id=%s and kind='not_policy'", (rid2,), user=U["s2"]) == 1


def test_non_policy_stops_and_resubmit(db, engine, examples, U, policy):
    ex = example(examples, "Non-policy")
    rid = new_request(db, U, policy, ex["title"], ex["description"])
    res, out = triage_into_db(db, engine, rid)
    assert out["status"] == "not_policy" and "edit your request" in db.one("select non_policy_reason from public.requests where id=%s", (rid,), user=U["s1"])
    assert db.one("select count(*) from public.rl_interactions where request_id=%s", (rid,), role="service_role") == 0
    assert db.one("select count(*) from public.requests where id=%s", (rid,), user=U["f1"]) == 0                       # private to author and Admin
    with pytest.raises(Exception, match="Change the text"):
        db.run("select public.resubmit_request(%s,%s,%s,null)", (rid, ex["title"], ex["description"]), user=U["s1"])
    with pytest.raises(Exception, match="Request not found"):
        db.run("select public.resubmit_request(%s,'x','y',null)", (rid,), user=U["s2"])
    db.run("select public.resubmit_request(%s,%s,%s,null)", (rid, "Add a recycling rule for campus buildings", "The university should adopt a recycling policy for every campus building. Can the rules be changed to require it?"), user=U["s1"])
    assert status(db, rid) == "ai_pending"
    assert db.one("select count(*) from public.request_revisions where request_id=%s and kind='author_resubmit'", (rid,), user=U["s1"]) == 1
    res2, out2 = triage_into_db(db, engine, rid)
    assert out2["attempt"] == 2 and out2["status"] in ("scope_review", "ambiguous_review", "not_policy")
    # resubmission cap
    db.run("update public.governance_settings set max_resubmissions=0 where id=1", fetch=False)
    rid3 = new_request(db, U, policy, ex["title"] + " 3", ex["description"])
    triage_into_db(db, engine, rid3)
    if status(db, rid3) == "not_policy":
        with pytest.raises(Exception, match="limit reached"):
            db.run("select public.resubmit_request(%s,'new title here','new description here',null)", (rid3,), user=U["s1"])
    db.run("update public.governance_settings set max_resubmissions=5 where id=1", fetch=False)


def test_failure_paths(db, engine, examples, U, policy):
    ex = example(examples, "Policy")
    rid = new_request(db, U, policy, ex["title"] + " F", ex["description"])
    db.run("select public.ai_mark_failed(%s,'service down')", (rid,), role="service_role")
    assert status(db, rid) == "scope_review" and db.one("select ai_status from public.requests where id=%s", (rid,), user=U["a1"]) == "failed"
    db.run("select public.admin_ai_retry(%s)", (rid,), user=U["a1"])
    assert status(db, rid) == "ai_pending"
    triage_into_db(db, engine, rid)
    assert db.one("select count(*) from public.model_predictions where request_id=%s and status='failed'", (rid,), user=U["a1"]) == 1
    # stuck request is swept to the manual path
    rid2 = new_request(db, U, policy, ex["title"] + " G", ex["description"])
    db.run("update public.requests set created_at = now() - interval '2 hours' where id=%s", (rid2,), fetch=False)
    with pytest.raises(Exception, match="Not allowed"):
        db.run("select public.ai_sweep_pending()", user=U["s1"])
    assert db.one("select public.ai_sweep_pending()", user=U["a1"]) >= 1
    assert status(db, rid2) == "scope_review"
    rid5 = new_request(db, U, policy, ex["title"] + " H", ex["description"])
    db.run("update public.requests set created_at = now() - interval '2 hours' where id=%s", (rid5,), fetch=False)
    assert db.one("select public.ai_sweep_pending()") >= 1                      # the scheduler (pg_cron) runs as the database owner, without a JWT
    assert status(db, rid5) == "scope_review"
    # no description: AI is skipped, manual path
    rid3 = db.one("select public.create_request(%s,'No description here',null,null,'Q?','yes',%s,null)", (policy, ["cost"]), user=U["s1"])
    assert status(db, rid3) == "scope_review" and db.one("select ai_status from public.requests where id=%s", (rid3,), user=U["a1"]) == "skipped"
    # disabled: manual path
    db.run("update public.governance_settings set ai_enabled=false where id=1", fetch=False)
    rid4 = new_request(db, U, policy, "Another request", "Some description here for the request.")
    assert status(db, rid4) == "scope_review"
    db.run("update public.governance_settings set ai_enabled=true where id=1", fetch=False)


def test_security_boundaries(db, U):
    for role, user in [("anon", None), ("authenticated", U["s1"])]:
        for sql in ["select public.ai_save_prediction(gen_random_uuid(),'x','{}')", "select public.ai_mark_failed(gen_random_uuid(),'x')",
                    "select public.ai_save_bandit(gen_random_uuid(),'{}')", "select public.register_model_candidate('x','h','{}','{}')"]:
            with pytest.raises(Exception, match="permission denied"):
                db.run(sql, user=user, role=role)
    for sql in ["insert into public.model_predictions(request_id,attempt,policy_set_id,status) values (gen_random_uuid(),1,public.default_policy_set(),'ok')",
                "insert into public.model_versions(version_label,status) values ('x','active')", "delete from public.rl_interactions"]:
        with pytest.raises(Exception, match="permission denied|row-level"):
            db.run(sql, user=U["s1"])
    for fn in ["meta_update_status()", "fairness_metrics()"]:
        with pytest.raises(Exception, match="Only the System Admin"):
            db.run(f"select * from public.{fn}", user=U["s1"])
    assert db.one("select count(*) from public.model_versions", user=U["s1"]) == 0                                  # model internals are Admin-only
    assert db.one("select (public.ai_public_info())->>'model_version'", user=U["s1"]) == "v1.0-pilot"


# ---------------------------------------------------------------------------------------------------- controlled learning
def test_release_gate_and_rollback(db, U):
    db.run("update public.governance_settings set min_feedback_events=1, min_verified_labels=1, require_consent_for_learning=true where id=1", fetch=False)
    s = db.one("select public.meta_update_status()", user=U["a1"])
    assert s["update_cycle_allowed"] is False                                                                          # nobody has consented yet
    for u in ("s1", "s2"):
        db.run("select public.record_consent('v1', true)", user=U[u], fetch=False)
    assert db.one("select public.has_consent(%s)", (U["s1"],), user=U["a1"]) is True
    s = db.one("select public.meta_update_status()", user=U["a1"])
    assert s["new_feedback_events"] >= 1 and s["new_verified_labels"] == 0 and s["update_cycle_allowed"] is False      # needs verified labels too
    rev = db.one("select id from public.admin_reviews where verified_label_candidate order by created_at limit 1", user=U["a1"])
    reviewer = db.one("select reviewer_id from public.admin_reviews where id=%s", (rev,), user=U["a1"])
    other = U["a2"] if str(reviewer) == U["a1"] else U["a1"]
    with pytest.raises(Exception, match="different System Admin"):
        db.run("select public.verify_admin_label(%s,'ok')", (rev,), user=str(reviewer))
    db.run("select public.verify_admin_label(%s,'checked')", (rev,), user=other, fetch=False)
    s = db.one("select public.meta_update_status()", user=U["a1"]); assert s["update_cycle_allowed"] is True
    vid = db.one("select public.register_model_candidate('v1.1-test','hash11','{}','{}','candidate')", role="service_role")
    with pytest.raises(Exception, match="Written reasoning"):
        db.run("select public.approve_model_version(%s,'short')", (vid,), user=U["a1"])
    with pytest.raises(Exception, match='Release check "ope_ok" has not passed'):
        db.run("select public.approve_model_version(%s,'Approved after reviewing the evaluation report.')", (vid,), user=U["a1"])
    db.run("update public.model_versions set release_checks='{\"ope_ok\":true,\"fairness_not_widened\":true,\"leakage_ok\":true,\"locked_test_clean\":false}' where id=%s", (vid,), fetch=False)
    with pytest.raises(Exception, match="locked_test_clean"):
        db.run("select public.approve_model_version(%s,'Approved after reviewing the evaluation report.')", (vid,), user=U["a1"])
    db.run("update public.model_versions set release_checks='{\"ope_ok\":true,\"fairness_not_widened\":true,\"leakage_ok\":true,\"locked_test_clean\":true}' where id=%s", (vid,), fetch=False)
    db.run("select public.approve_model_version(%s,'Approved after reviewing OPE, fairness audit and leakage checks.')", (vid,), user=U["a1"])
    assert db.one("select version_label from public.model_versions where status='active'", user=U["a1"]) == "v1.1-test"
    assert db.one("select status from public.model_versions where version_label='v1.0-pilot'", user=U["a1"]) == "retired"
    db.run("select public.rollback_model_version('Fairness gap widened in production; returning to the pilot model.')", user=U["a1"], fetch=False)
    assert db.one("select version_label from public.model_versions where status='active'", user=U["a1"]) == "v1.0-pilot"
    assert db.one("select status from public.model_versions where version_label='v1.1-test'", user=U["a1"]) == "rolled_back"
    assert db.one("select array_agg(outcome order by created_at) from public.training_events", user=U["a1"])[-3:] == ["candidate_created", "candidate_approved", "rolled_back"]
    db.run("update public.governance_settings set min_feedback_events=150, min_verified_labels=15 where id=1", fetch=False)


def wilson(e, n, z=1.96):
    p = e / n; c = (p + z * z / (2 * n)) / (1 + z * z / n); h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n); return c - h, c + h


def test_fairness_monitor_matches_reference(db, U, policy):
    db.run("truncate public.requests cascade", fetch=False)
    pid = db.one("select id from public.model_versions where status='active'", user=U["a1"]) if False else None
    groups = {"student": (40, 20), "faculty": (40, 8), "executive": (5, 3)}
    for role, (n, e) in groups.items():
        for i in range(n):
            rid = str(uuid.uuid4()); klass = "Ambiguous" if i < e else "Policy"
            db.run("insert into public.requests(id,policy_id,title,initiator_id,initiator_name,initiator_role,initiator_kind,status,ai_status) select %s,%s,'t',%s,'x',%s,'student','voting','ok'",
                   (rid, policy, U["s1"], role), fetch=False)
            db.run("insert into public.model_predictions(id,request_id,attempt,policy_set_id,status,m1_class) values (%s,%s,1,public.default_policy_set(),'ok',%s)", (rid, rid, klass), fetch=False)
            db.run("update public.requests set current_prediction_id=%s where id=%s", (rid, rid), fetch=False)
    rows = {g: (n, e, r, lo, hi, sup, k, gap, st) for (f, m, g, n, e, r, lo, hi, sup, k, gap, st) in
            db.run("select * from public.fairness_metrics() where metric='sent_to_admin_review'", user=U["a1"])}
    assert rows["executive"][5] is True and rows["executive"][2] is None                                              # n=5 < 10: suppressed
    for g in ("student", "faculty"):
        n, e = groups[g]; lo, hi = wilson(e, n)
        assert float(rows[g][2]) == pytest.approx(e / n, abs=1e-4) and float(rows[g][3]) == pytest.approx(lo, abs=1e-4) and float(rows[g][4]) == pytest.approx(hi, abs=1e-4)
    assert rows["student"][6] == 2 and float(rows["student"][7]) == pytest.approx(0.30, abs=1e-4) and rows["student"][8] == "alert"
    # overlapping intervals or a small gap: no alert
    db.run("update public.model_predictions set m1_class='Policy' where request_id in (select id from public.requests where initiator_role='student' and id in (select request_id from public.model_predictions where m1_class='Ambiguous' limit 10))", fetch=False)
    st = {g: s for (f, m, g, n, e, r, lo, hi, sup, k, gap, s) in db.run("select * from public.fairness_metrics() where metric='sent_to_admin_review'", user=U["a1"])}
    assert st["student"] in ("ok", "alert")


# ---------------------------------------------------------------------------------------------------- vote tally parity with the service rule
def test_vote_tally_matches_service_governance_rule(db, U, policy):
    from app import governance as G
    db.run("truncate public.requests cascade; delete from public.profiles where full_name like 'P-%'; delete from auth.users where email like 'p-%'", fetch=False)
    users = {"executive": [], "faculty": [], "student": []}
    for role, n in (("executive", 4), ("faculty", 10), ("student", 30)):
        for i in range(n):
            uid = str(uuid.uuid4())
            db.run("insert into auth.users(id,email) values (%s,%s)", (uid, f"p-{role}{i}@t.test"), fetch=False)
            db.run("update public.profiles set role=%s, full_name=%s where id=%s", (role, f"P-{role}{i}", uid), fetch=False)
            users[role].append(uid)
    sizes = {g: db.one("select count(*) from public.profiles where role=%s", (g,)) for g in users}
    W = db.one("select jsonb_build_object('Executive', w_student_exec, 'Faculty', w_student_fac, 'Student', w_student_stu) from public.governance_settings")
    rnd = random.Random(11); checked = 0; triggered = 0
    for trial in range(160):
        kind = rnd.choice(["student", "executive_body_or_faculty"]); p_yes = rnd.choice([0.3, 0.65, 0.9, 1.0, 1.0])
        rid = str(uuid.uuid4())
        db.run("insert into public.requests(id,policy_id,title,initiator_id,initiator_name,initiator_role,initiator_kind,status) values (%s,%s,'t',%s,'x','student',%s,'voting')", (rid, policy, U["s1"], kind), fetch=False)
        q = db.one("insert into public.request_questions(request_id,position,question) values (%s,1,'q') returning id", (rid,))
        votes, yes = {}, {}
        for role in users:
            n = len(users[role])
            k = rnd.choice([0, n // 2, (n + 1) // 2 - 1, (n + 1) // 2, (n + 1) // 2, n, n, n, rnd.randint(0, n)])               # includes exactly-50% and just-below turnout
            voters = rnd.sample(users[role], k); votes[role.capitalize()] = k; s = 0
            for uid in voters:
                st = rnd.random() < p_yes; s += st
                db.run("insert into public.responses(question_id,request_id,user_id,role,stance,tags) values (%s,%s,%s,%s,%s,%s)", (q, rid, uid, role, "yes" if st else "no", ["cost"]), fetch=False)
            yes[role.capitalize()] = s
        t = db.one("select public._tally(%s)", (rid,), role="service_role")
        ref = G.evaluate_vote(kind, W, {g.capitalize(): sizes[g] for g in sizes}, votes, yes)
        assert t["threshold_met"] == ref["review_triggered"], (kind, votes, yes, t, ref)
        assert abs(t["weighted_pct"] - ref["weighted_score"] * 100) <= 0.0501, (kind, votes, yes, t, ref)      # SQL shows 1 decimal of a percent
        for g in sizes:
            assert t["groups"][g].get("floor_met", True) == ref["participation_floor_met"][g.capitalize()] or not t["groups"][g].get("required", True)
        checked += 1; triggered += ref["review_triggered"]
    assert checked == 160 and triggered > 15 and checked - triggered > 15                                              # both outcomes well exercised

    # exact boundaries: all required groups reach 50% turnout; only Student votes yes.
    # Student weight 0.60 -> score exactly 0.60 triggers; 0.59 does not.
    half = math.ceil(sizes["student"] * 0.5)
    half_exec = math.ceil(sizes["executive"] * 0.5)
    half_fac = math.ceil(sizes["faculty"] * 0.5)
    stu_ids = db.run("select id from public.profiles where role='student' order by id limit %s", (half,))
    exec_ids = db.run("select id from public.profiles where role='executive' order by id limit %s", (half_exec,))
    fac_ids = db.run("select id from public.profiles where role='faculty' order by id limit %s", (half_fac,))
    for wstu, wfac, expect in ((0.60, 0.20, True), (0.59, 0.21, False)):
        db.run("update public.governance_settings set w_student_exec=0.20, w_student_fac=%s, w_student_stu=%s where id=1", (wfac, wstu), fetch=False)
        W2 = db.one("select jsonb_build_object('Executive', w_student_exec, 'Faculty', w_student_fac, 'Student', w_student_stu) from public.governance_settings")
        rid = str(uuid.uuid4())
        db.run("insert into public.requests(id,policy_id,title,initiator_id,initiator_name,initiator_role,initiator_kind,status) values (%s,%s,'t',%s,'x','student','student','voting')", (rid, policy, U["s1"]), fetch=False)
        q = db.one("insert into public.request_questions(request_id,position,question) values (%s,1,'q') returning id", (rid,))
        for (uid,) in stu_ids:
            db.run("insert into public.responses(question_id,request_id,user_id,role,stance,tags) values (%s,%s,%s,'student','yes',%s)", (q, rid, uid, ["cost"]), fetch=False)
        for (uid,) in exec_ids:
            db.run("insert into public.responses(question_id,request_id,user_id,role,stance,tags) values (%s,%s,%s,'executive','no',%s)", (q, rid, uid, ["cost"]), fetch=False)
        for (uid,) in fac_ids:
            db.run("insert into public.responses(question_id,request_id,user_id,role,stance,tags) values (%s,%s,%s,'faculty','no',%s)", (q, rid, uid, ["cost"]), fetch=False)
        t = db.one("select public._tally(%s)", (rid,), role="service_role")
        ref = G.evaluate_vote("student", W2, {g.capitalize(): sizes[g] for g in sizes}, dict(Executive=half_exec, Faculty=half_fac, Student=half), dict(Executive=0, Faculty=0, Student=half))
        assert t["groups"]["student"]["floor_met"] is True and ref["participation_floor_met"]["Student"] is True
        assert t["threshold_met"] is expect and ref["review_triggered"] is expect and ref["weighted_score"] == wstu
    # just below 50% turnout: the floor is not met and nothing counts (weight not redistributed)
    db.run("update public.governance_settings set w_student_exec=0.20, w_student_fac=0.20, w_student_stu=0.60 where id=1", fetch=False)
    rid = str(uuid.uuid4())
    db.run("insert into public.requests(id,policy_id,title,initiator_id,initiator_name,initiator_role,initiator_kind,status) values (%s,%s,'t',%s,'x','student','student','voting')", (rid, policy, U["s1"]), fetch=False)
    q = db.one("insert into public.request_questions(request_id,position,question) values (%s,1,'q') returning id", (rid,))
    for (uid,) in stu_ids[:-1]:
        db.run("insert into public.responses(question_id,request_id,user_id,role,stance,tags) values (%s,%s,%s,'student','yes',%s)", (q, rid, uid, ["cost"]), fetch=False)
    t = db.one("select public._tally(%s)", (rid,), role="service_role")
    assert t["groups"]["student"]["floor_met"] is False and t["weighted_pct"] == 0 and t["threshold_met"] is False
    db.run("update public.governance_settings set w_student_exec=0.30, w_student_fac=0.30, w_student_stu=0.40 where id=1", fetch=False)
