import random, sys, os
import pytest
from app import governance as G

W = dict(Executive=0.30, Faculty=0.30, Student=0.40)


def cnt(e, f, s): return dict(Executive=e, Faculty=f, Student=s)


def ev(kind, el, vo, su, w=W):
    return G.evaluate_vote(kind, w, cnt(*el), cnt(*vo), cnt(*su))


def test_student_initiated_weights_and_floor():
    r = ev("student", (5, 20, 300), (5, 20, 300), (5, 20, 300))
    assert r["weighted_score"] == 1.0 and r["review_triggered"] is True
    # student group below the floor contributes 0, weight NOT redistributed;
    # the workflow waits for every required group to reach its own floor.
    r = ev("student", (10, 60, 300), (10, 60, 100), (10, 60, 100))
    assert r["participation_floor_met"]["Student"] is False
    assert r["weighted_score"] == 0.6 and r["all_required_groups_ready"] is False
    assert r["review_triggered"] is False


def test_staff_initiated_5050_student_zero():
    r = ev("executive_body_or_faculty", (10, 60, 300), (10, 60, 300), (10, 0, 300))
    assert r["weights"]["Student"] == 0 and r["weighted_score"] == 0.5 and r["review_triggered"] is False


def test_boundaries_exactly_50_percent_and_60_trigger():
    assert ev("student", (10, 10, 10), (5, 0, 0), (5, 0, 0))["participation_floor_met"]["Executive"] is True       # exactly 50%
    assert ev("student", (10, 10, 10), (4, 0, 0), (4, 0, 0))["participation_floor_met"]["Executive"] is False      # just below
    r = G.evaluate_vote("student", dict(Executive=0.6, Faculty=0.2, Student=0.2), cnt(10, 10, 10), cnt(10, 10, 10), cnt(10, 0, 0))
    assert r["weighted_score"] == 0.6 and r["review_triggered"] is True                                           # exactly 0.60
    r = G.evaluate_vote("student", dict(Executive=0.59, Faculty=0.2, Student=0.21), cnt(10, 10, 10), cnt(10, 10, 10), cnt(10, 0, 0))
    assert r["weighted_score"] == 0.59 and r["review_triggered"] is False


def test_nobody_votes_and_bad_counts():
    r = ev("student", (3, 3, 3), (0, 0, 0), (0, 0, 0))
    assert r["weighted_score"] == 0 and not any(r["participation_floor_met"].values())
    with pytest.raises(ValueError):
        ev("student", (3, 3, 3), (4, 0, 0), (0, 0, 0))
    with pytest.raises(ValueError):
        ev("student", (3, 3, 3), (2, 0, 0), (3, 0, 0))
    with pytest.raises(ValueError):
        G.evaluate_vote("nobody", W, cnt(1, 1, 1), cnt(0, 0, 0), cnt(0, 0, 0))


def test_matches_handover_core_rule_on_random_cases(engine):
    """Weighted scores and per-group floors match the ZIP core. The app adds a workflow gate:
    every group with non-zero weight must reach its 50% floor before Admin Review can open.
    The 4-decimal score can differ by 0.0001 only on exact half-way rounding cases."""
    from fractions import Fraction
    core = engine.core
    saved = {k: dict(v) for k, v in core.WEIGHTS.items()}
    try:
        core.WEIGHTS["Student"] = dict(Executive=0.30, Faculty=0.30, Student=0.40)
        rnd = random.Random(1); score_diffs = 0
        for _ in range(20000):
            kind = rnd.choice(["Student", "Faculty", "Executive Body"])
            el = {g: rnd.randint(0, 40) for g in G.GROUPS}; vo = {g: rnd.randint(0, el[g]) for g in G.GROUPS}; su = {g: rnd.randint(0, vo[g]) for g in G.GROUPS}
            a = core.evaluate_vote(kind, el, vo, su); b = G.evaluate_vote(kind, W, el, vo, su)
            assert b["review_triggered"] == (a["review_triggered"] and b["all_required_groups_ready"])
            assert a["participation_floor_met"] == b["participation_floor_met"]
            if a["weighted_score"] != b["weighted_score"]:
                score_diffs += 1
                w = G.initiator_weights(kind, W)
                exact = sum((w[g] * Fraction(su[g], vo[g]) for g in G.GROUPS if b["participation_floor_met"][g]), Fraction(0))
                assert (exact * 10000) % 1 == Fraction(1, 2)            # an exact tie, nothing else
                assert abs(a["weighted_score"] - b["weighted_score"]) < 0.00011
        assert score_diffs < 400
    finally:
        core.WEIGHTS.update(saved)


def test_meta_update_rule(engine):
    for fe, vl in [(149, 15), (150, 14), (150, 15), (0, 0), (500, 100)]:
        assert G.meta_update_decision(fe, vl)["update_cycle_allowed"] == engine.core.meta_update_decision(fe, vl)["update_cycle_allowed"]
