"""Wraps the handover pipeline (Models 1-3 + simulated bandit) for serving.

Rules kept from the handover contract:
  * the models are used exactly as handed over, read-only: nothing here trains or updates them;
  * outputs are suggestions for human review, never decisions;
  * only title + description are model inputs (no author, role, tag or vote metadata);
  * bandit rewards are NOT handled here: they come from the author's own response, written by the database.
What this layer adds (architecture v7): fail-closed BGE loading, a documented 512-token truncation rule, the route reason,
advisory Models 2/3 for Ambiguous requests, snapshot explanations, and the display depth applied to provisions and words.
"""
import hashlib, json, os, sys, threading, time
import numpy as np

SERVICE_VERSION = "1.0.0"
BGE_MAX_TOKENS = 512


class EngineError(RuntimeError):
    pass


def _sha256(path, chunk=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(chunk)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


class Engine:
    def __init__(self, model_dir, explainer_path=None):
        self.model_dir = os.path.abspath(model_dir)
        if self.model_dir not in sys.path:
            sys.path.insert(0, self.model_dir)
        import equiai_core as core                      # shipped with the handover package; the pickles refer to it
        self.core = core
        self.started = time.time()
        self.pipe = core.EquiAIPipeline(self.model_dir)
        self.cfg = self.pipe.cfg
        self.lock = threading.Lock()

        # --- fail closed: the embedder must be the BGE weights shipped in the package, never a download or fallback
        bge_dir = os.path.join(self.model_dir, "bge_model")
        emb = self.pipe.ret.embedder
        emb.local_path = bge_dir
        try:
            emb._load()
        except Exception as e:                          # noqa: BLE001
            raise EngineError(f"BGE weights could not be loaded from {bge_dir}: {e}") from e
        if emb.kind != "bge" or emb.loaded_name != bge_dir:
            raise EngineError(f"unexpected embedder (kind={emb.kind}, loaded={emb.loaded_name}); refusing to serve")
        self.embedder = emb

        from tokenizers import Tokenizer
        self.tok = Tokenizer.from_file(os.path.join(bge_dir, "tokenizer.json"))
        self.tok.no_truncation(); self.tok.no_padding()

        self.explainer = None
        if explainer_path and os.path.exists(explainer_path):
            from .explain import Explainer
            self.explainer = Explainer(explainer_path)

        st_path = os.path.join(self.model_dir, "bandit_state.json")
        self.tag_names = {}
        if os.path.exists(st_path):
            st = json.load(open(st_path)).get("suggestion", {})
            tn = st.get("tag_names", {})
            self.tag_names = tn if isinstance(tn, dict) else {}
        self.file_hashes = {n: _sha256(os.path.join(self.model_dir, n)) for n in
                            ["model1.joblib", "model2.joblib", "model3_retriever.joblib", "bandit.joblib", "config.json",
                             "frozen_config.json", "bge_model/model.safetensors"] if os.path.exists(os.path.join(self.model_dir, n))}
        if self.explainer:
            self.file_hashes["explainer.joblib"] = _sha256(explainer_path)

    # ------------------------------------------------------------------ info
    @property
    def model_version(self):
        return str(self.cfg.get("version"))

    @property
    def freeze_hash(self):
        return self.cfg.get("freeze_hash")

    def info(self):
        return dict(service_version=SERVICE_VERSION, model_version=self.model_version, freeze_hash=self.freeze_hash,
                    core_version=self.core.CORE_VERSION, embedder=dict(kind=self.embedder.kind, loaded=self.embedder.loaded_name),
                    thresholds=dict(tau_amb=self.pipe.m1.get("tau_amb"), tau_conf=self.pipe.m1.get("tau_conf"), tau_retrieval=self.pipe.ret.tau),
                    explainer=bool(self.explainer), files_sha256=self.file_hashes, pilot_notice=self.cfg.get("pilot_notice"),
                    uptime_s=round(time.time() - self.started, 1))

    # ------------------------------------------------------------------ helpers
    def _token_info(self, title, description):
        """Both BGE inputs are built as title + ' . ' + description; the retriever query adds the BGE query prefix.
        Anything past 512 tokens is cut by the model, so the END of long descriptions is ignored. We report it."""
        text = self.core.QUERY_PREFIX + title.strip() + " . " + description.strip()
        n = len(self.tok.encode(text).ids)
        return dict(title_chars=len(title), description_chars=len(description), bge_tokens=n, bge_max_tokens=BGE_MAX_TOKENS,
                    truncated=bool(n > BGE_MAX_TOKENS),
                    truncation_rule="BGE reads at most 512 tokens (query prefix, title, description in that order); the rest of a long description is ignored by Models 2 and 3 only. Model 1 reads the full text.")

    def _route_reason(self, p1, classes, label):
        if label != "Ambiguous":
            return None
        tau_amb, tau_conf = self.pipe.m1.get("tau_amb"), self.pipe.m1.get("tau_conf")
        if classes[int(np.argmax(p1))] == "Ambiguous":
            return "ambiguous_class"
        if tau_amb is not None and p1[classes.index("Ambiguous")] >= tau_amb:
            return "ambiguous_threshold"
        if tau_conf is not None and float(np.max(p1)) < tau_conf:
            return "low_confidence"
        return "ambiguous_class"

    def _downstream(self, X, topk):
        core, pipe = self.core, self.pipe
        p2 = pipe.m2["model"].predict_proba(X)[0]; c2 = list(pipe.m2["classes"])
        top3 = [c2[i] for i in np.argsort(-p2)[:3]]
        m2 = dict(primary_category=c2[int(np.argmax(p2))], confidence=float(p2.max()), top3=top3,
                  probabilities=dict(zip(c2, map(float, p2))), secondary_categories_optional=None)
        full = np.zeros(len(core.CATS))
        for c, v in zip(c2, p2):
            full[core.CATS.index(c)] = v
        m3 = pipe.ret.retrieve(X["t"].iloc[0], X["d"].iloc[0], full, topk=topk)[0]
        return m2, m3

    def _bandit(self, X, primary_category, rng):
        b = self.pipe.bandit
        if b is None:
            return None
        core = self.core
        ctx = b["context"].transform(core.build_text(X, "C"))
        arms = b["tags_by_category"].get(primary_category, [])
        sug = None
        if arms:
            a, pr, _ = b["suggestion"].choose(ctx[0], arms, rng)
            sug = dict(tag_id=a, tag_name=self.tag_names.get(a), propensity=pr, eligible_arms=list(arms))
        d, pr, _ = b["transparency"].choose(ctx[0], core.DEPTHS, rng)
        return dict(suggestion=sug, transparency=dict(depth=d, propensity=pr, eligible_arms=list(core.DEPTHS)),
                    context=[float(v) for v in ctx[0]], exploration=float(b["suggestion"].eps), simulated=True,
                    note="Simulated learners; rewards must come from the author only.")

    @staticmethod
    def _non_policy_message(expl):
        words = []
        if expl:
            words = [t["text"] for t in expl.get("toward", []) if t["kind"] == "content word"][:4]
        base = ("This looks like a service issue, a general question or a comment rather than a request to change a university policy, "
                "so it is not sent to voting.")
        if words:
            base += " Words that pointed that way: " + ", ".join(words) + "."
        return base + " You can edit your request to describe the policy you want changed and submit it again."

    # ------------------------------------------------------------------ main entry point
    def triage(self, title, description, advisory_for_ambiguous=True, with_bandit=True, with_explanation=True, topk=5, rng=None):
        core = self.core
        core.validate_input(title, description)         # ValueError: empty or longer than 5,000 characters
        t0 = time.perf_counter()
        rng = rng or np.random.default_rng()
        with self.lock:
            X = core.prep_frame(title, description, self.cfg.get("text_variant", "raw"))
            p1 = self.pipe.m1["model"].predict_proba(X)[0]; c1 = list(self.pipe.m1["classes"])
            label, route = core.route_m1(p1, c1, self.pipe.m1.get("tau_amb"), self.pipe.m1.get("tau_conf"))
            out = dict(model_version=self.model_version, freeze_hash=self.freeze_hash, service_version=SERVICE_VERSION,
                       pilot_notice=self.cfg.get("pilot_notice"), input=self._token_info(title, description),
                       model1=dict(predicted_class=label, probabilities=dict(zip(c1, map(float, p1))), routing=route,
                                   route_reason=self._route_reason(p1, c1, label), calibrated=bool(self.pipe.m1.get("calibrated"))),
                       model2=None, model3=None, advisory=False, bandit=None, display=None, explanation=None)
            run_down = label == "Policy" or (label == "Ambiguous" and advisory_for_ambiguous)
            if run_down:
                out["model2"], out["model3"] = self._downstream(X, topk)
                out["advisory"] = label != "Policy"
                if out["advisory"]:
                    out["advisory_note"] = ("Models 2 and 3 were trained and evaluated on Policy requests only; for an Ambiguous request "
                                            "their output is not evaluated and is shown to the System Admin as a hint.")
            if label == "Policy" and with_bandit:
                out["bandit"] = self._bandit(X, out["model2"]["primary_category"], rng)
            if with_explanation and self.explainer is not None:
                e1 = self.explainer.explain("M1", X, label)
                e2 = self.explainer.explain("M2", X, out["model2"]["primary_category"]) if out["model2"] else None
                out["explanation"] = dict(model1=e1, model2=e2)
        # display depth (architecture: Transparency Agent depth controls how much explanation the author sees)
        if out["bandit"]:
            d = out["bandit"]["transparency"]["depth"]; n = core.DEPTH_N[d]
            out["display"] = dict(depth=d, n=n, provisions=out["model3"]["provisions"][:n],
                                  explanation_words=(out["explanation"]["model1"]["toward"][:n] if out["explanation"] else []))
        if label == "Non-policy":
            out["author_message"] = self._non_policy_message(out["explanation"]["model1"] if out["explanation"] else None)
        out["timings_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        return out

    def decide_bandit(self, title, description, primary_category, rng=None):
        """Used when a request becomes eligible without a Policy label at triage (Admin resolved an Ambiguous request as Policy)."""
        self.core.validate_input(title, description)
        if primary_category not in self.core.CATS:
            raise ValueError("primary_category must be one of C01..C12")
        with self.lock:
            X = self.core.prep_frame(title, description, self.cfg.get("text_variant", "raw"))
            return self._bandit(X, primary_category, rng or np.random.default_rng())
