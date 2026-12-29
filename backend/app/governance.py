"""Deterministic governance rules (Governance Agent: no learning) with CONFIGURABLE weights.

Rules (architecture v7 and the validated pilot rules):
  - the System Admin never votes;
  - a group counts only if its turnout is at least the participation floor (50%); a group below the floor contributes 0
    and its weight is NOT redistributed;
  - weighted score = sum over counted groups of weight * (support / votes), rounded half-up to 4 decimals;
  - every required group must first reach the participation floor; then score >= trigger (0.60) moves the request to Admin Review.
Exact rational arithmetic is used so the result matches the SQL tally (numeric) at the boundaries.
"""
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

GROUPS = ("Executive", "Faculty", "Student")
STAFF_WEIGHTS = dict(Executive=Fraction(1, 2), Faculty=Fraction(1, 2), Student=Fraction(0))
KIND_ALIASES = {"student": "student", "Student": "student", "executive_body_or_faculty": "staff", "Faculty": "staff",
                "Executive Body": "staff", "staff": "staff"}


def _frac(x):
    return x if isinstance(x, Fraction) else Fraction(str(x))


def initiator_weights(kind, student_weights):
    k = KIND_ALIASES.get(kind)
    if k is None:
        raise ValueError(f"unknown initiator kind: {kind}")
    if k == "staff":
        return dict(STAFF_WEIGHTS)
    w = {g: _frac(student_weights[g]) for g in GROUPS}
    return w


def evaluate_vote(kind, student_weights, eligible, voted, support, floor="0.5", trigger="0.6"):
    w = initiator_weights(kind, student_weights)
    floor, trigger = _frac(floor), _frac(trigger)
    score = Fraction(0); floor_met = {}; all_required_floor_met = True
    for g in GROUPS:
        e, v, s = int(eligible[g]), int(voted[g]), int(support[g])
        if v < 0 or e < 0 or s < 0 or v > e or s > v:
            raise ValueError(f"inconsistent counts for {g}: eligible={e} voted={v} support={s}")
        ok = bool(e > 0 and v > 0 and Fraction(v, e) >= floor)
        floor_met[g] = ok
        if w[g] > 0 and not ok:
            all_required_floor_met = False
        if ok:
            score += w[g] * Fraction(s, v)
    rounded = Decimal(score.numerator) / Decimal(score.denominator)
    rounded = rounded.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    return dict(weighted_score=float(rounded), participation_floor_met=floor_met,
                all_required_groups_ready=all_required_floor_met,
                review_triggered=bool(all_required_floor_met and rounded >= Decimal(str(float(trigger)))), trigger=float(trigger),
                weights={g: float(w[g]) for g in GROUPS},
                note="A trigger sends the request to Admin Review; it is NOT an approval. Every required group must reach the floor. A group below the "
                     "participation floor contributes 0 and its weight is not redistributed. The System Admin never votes.")


def meta_update_decision(new_feedback_events, new_verified_labels, min_feedback=150, min_verified=15):
    ok = bool(new_feedback_events >= min_feedback and new_verified_labels >= min_verified)
    return dict(update_cycle_allowed=ok, needs=dict(feedback_events=min_feedback, verified_labels=min_verified),
                have=dict(feedback_events=int(new_feedback_events), verified_labels=int(new_verified_labels)),
                note="Allowed means a CANDIDATE model may be built. Promotion needs evaluation against the frozen test "
                     "partition (never real user data) and System Admin sign-off with written reasoning.")
