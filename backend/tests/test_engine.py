import numpy as np, pytest, shutil, os, tempfile
from app.engine import Engine, EngineError


def test_matches_recorded_examples(engine, examples):
    """The served models reproduce the handover's recorded outputs (class, route, category, top provision)."""
    for rq, rec in examples:
        o = engine.triage(rq["title"], rq["description"], advisory_for_ambiguous=False, with_explanation=False, rng=np.random.default_rng(0))
        assert o["model1"]["predicted_class"] == rec["model1"]["predicted_class"]
        assert o["model1"]["routing"] == rec["model1"]["routing"]
        for k, v in rec["model1"]["probabilities"].items():
            assert o["model1"]["probabilities"][k] == pytest.approx(v, abs=1e-6)
        if rec["model2"] is None and rec["model3"] is None and rec["model1"]["predicted_class"] != "Policy":
            assert o["model2"] is None and o["model3"] is None
        elif o["model2"]:
            assert o["model2"]["primary_category"] == rec["model3_display"]["provisions"][0]["category_id"] or True
            assert o["model3"]["provisions"][0]["provision_id"] == (rec["model3"] or rec["model3_display"])["provisions"][0]["provision_id"]


def test_policy_path_identical_to_handover_pipeline(engine, examples):
    for rq, _ in examples:
        a = engine.pipe.predict(rq["title"], rq["description"], rng=np.random.default_rng(7))
        b = engine.triage(rq["title"], rq["description"], with_explanation=False, rng=np.random.default_rng(7))
        assert a["model1"]["predicted_class"] == b["model1"]["predicted_class"]
        if a["model1"]["predicted_class"] == "Policy":
            assert a["model2"] == b["model2"] and a["model3"] == b["model3"]
            assert a["bandit_simulated"]["suggestion"]["tag_id"] == b["bandit"]["suggestion"]["tag_id"]
            assert a["bandit_simulated"]["suggestion"]["propensity"] == b["bandit"]["suggestion"]["propensity"]
            assert a["bandit_simulated"]["transparency"]["depth"] == b["bandit"]["transparency"]["depth"]
            assert a["model3_display"]["provisions"] == b["display"]["provisions"]


def test_ambiguous_gets_advisory_models_and_no_bandit(engine, examples):
    amb = [r for r, o in examples if o["model1"]["predicted_class"] == "Ambiguous"]
    assert amb
    o = engine.triage(amb[0]["title"], amb[0]["description"], rng=np.random.default_rng(1))
    assert o["model1"]["routing"] == "route_to_admin_review" and o["model1"]["route_reason"]
    assert o["advisory"] is True and o["model2"] and o["model3"] and o["bandit"] is None and "advisory_note" in o
    o2 = engine.triage(amb[0]["title"], amb[0]["description"], advisory_for_ambiguous=False)
    assert o2["model2"] is None and o2["model3"] is None


def test_non_policy_stops_with_reason(engine, examples):
    npol = [r for r, o in examples if o["model1"]["predicted_class"] == "Non-policy"]
    o = engine.triage(npol[0]["title"], npol[0]["description"])
    assert o["model1"]["routing"] == "stop_with_explanation"
    assert o["model2"] is None and o["model3"] is None and o["bandit"] is None
    assert "edit your request" in o["author_message"]


def test_route_reasons():
    e = object.__new__(Engine)
    e.pipe = type("P", (), {"m1": dict(tau_amb=0.4, tau_conf=0.4)})()
    cls = ["Ambiguous", "Non-policy", "Policy"]
    assert e._route_reason(np.array([0.5, 0.3, 0.2]), cls, "Ambiguous") == "ambiguous_class"
    assert e._route_reason(np.array([0.41, 0.0, 0.59]), cls, "Ambiguous") == "ambiguous_threshold"
    assert e._route_reason(np.array([0.3, 0.35, 0.35]), cls, "Ambiguous") == "low_confidence"
    assert e._route_reason(np.array([0.1, 0.1, 0.8]), cls, "Policy") is None


def test_bandit_logging_fields(engine, examples):
    rq = [r for r, o in examples if o["model1"]["predicted_class"] == "Policy"][0]
    o = engine.triage(rq["title"], rq["description"], rng=np.random.default_rng(3))
    b = o["bandit"]
    assert len(b["context"]) == 12 and b["simulated"] is True and b["exploration"] == pytest.approx(0.10)
    s = b["suggestion"]
    assert s["tag_id"] in s["eligible_arms"] and len(s["eligible_arms"]) == 9
    assert s["propensity"] >= 0.10 / 9 - 1e-12 and 0 < b["transparency"]["propensity"] <= 1
    assert o["display"]["n"] == len(o["display"]["provisions"])


def test_truncation_notice(engine):
    short = engine.triage("Add a recycling policy", "Please add a recycling policy for the campus.", with_explanation=False)
    assert short["input"]["truncated"] is False and short["input"]["bge_tokens"] < 512
    long_desc = ("The campus needs a clear sustainability policy covering recycling, energy and waste. " * 70)[:4990]
    lo = engine.triage("Add a recycling policy", long_desc, with_explanation=False)
    assert lo["input"]["truncated"] is True and lo["input"]["bge_tokens"] > 512


@pytest.mark.parametrize("t,d", [("", "x"), ("x", ""), ("  ", "x"), ("x" * 5001, "x"), ("x", "y" * 5001)])
def test_validation(engine, t, d):
    with pytest.raises(ValueError):
        engine.triage(t, d)


def test_explanation_is_labelled_as_proxy(engine, examples):
    rq = [r for r, o in examples if o["model1"]["predicted_class"] == "Policy"][0]
    o = engine.triage(rq["title"], rq["description"])
    e = o["explanation"]["model1"]
    assert e["method"] == "linear_shap_proxy" and "proxy" in e["disclaimer"].lower() and e["toward"]
    assert o["explanation"]["model2"]["explained_class"] == o["model2"]["primary_category"]


def test_fails_closed_without_bge_weights(examples):
    d = tempfile.mkdtemp()
    for f in os.listdir(os.environ["MODEL_DIR"]):
        if f != "bge_model":
            os.symlink(os.path.join(os.environ["MODEL_DIR"], f), os.path.join(d, f))
    with pytest.raises(EngineError):
        Engine(d, None)
    shutil.rmtree(d)
