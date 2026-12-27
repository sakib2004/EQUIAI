"""Linear-SHAP explanations from the rebuilt word-level proxy (see scripts/build_explainer.py).

This explains a TRANSPARENT PROXY model fitted on the same data, not the deployed Model 1 (word+char TF-IDF) or
Model 2 (BGE).  Every response says so, and the UI must show that wording.  SHAP here is closed-form for a softmax
linear model: shap[c, j] = coef[c, j] * (x_j - mean_j), on the class log-odds scale.
"""
import re
import numpy as np
import joblib
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

DISCLAIMER = ("Explains a transparent word-level proxy model fitted on the same pilot data, not the deployed model itself. "
              "It shows which words push a word-based model toward a class; it is not proof of why a request is or is not policy.")


def _bare(f): return f.split(":", 1)[1]


class Explainer:
    def __init__(self, path):
        z = joblib.load(path)
        self.meta, self.tasks = z["meta"], z["tasks"]
        self.openers = set(self.meta.get("title_openers", []))

    def feature_type(self, f):
        w = _bare(f); toks = w.split()
        if w == "?": return "question mark"
        if all(t in ENGLISH_STOP_WORDS for t in toks): return "generic stop-word"
        if f.startswith("title:") and toks and toks[0] in self.openers: return "title opener"
        return "content word"

    def explain(self, task, X, target_label, top=5):
        """X: frame with columns t and d (already normalised like the models' input). Returns a JSON-able dict."""
        m = self.tasks[task]
        x = m["pipe"].named_steps["feat"].transform(X).toarray().ravel()
        logits = m["coef"] @ x + self._intercept(m)
        p = np.exp(logits - logits.max()); p /= p.sum()
        proxy_c = int(p.argmax())
        labels = m["labels"]; c = labels.index(target_label) if target_label in labels else proxy_c
        sh = m["coef"][c] * (x - m["mu"]); names = m["names"]
        present = x != 0
        order = np.argsort(-np.abs(sh))
        mk = lambda j: dict(feature=names[j], field=names[j].split(":", 1)[0], text=_bare(names[j]), shap=round(float(sh[j]), 4), kind=self.feature_type(names[j]))
        toward = [mk(j) for j in order if present[j] and sh[j] > 0][:top]
        away = [mk(j) for j in order if present[j] and sh[j] < 0][:top]
        generic = [t for t in toward if t["kind"] != "content word"]
        return dict(method="linear_shap_proxy", explained_class=labels[c], proxy_predicted_class=labels[proxy_c],
                    proxy_agrees=bool(proxy_c == c), proxy_probability=round(float(p[proxy_c]), 4),
                    toward=toward, away=away,
                    generic_feature_warning=bool(toward and len(generic) >= max(1, len(toward) // 2)),
                    disclaimer=DISCLAIMER, proxy_meta=dict(data_sha256=self.meta["data_sha256"], dev_rows=self.meta["dev_rows"]))

    @staticmethod
    def _intercept(m):
        clf = m["pipe"].named_steps["clf"]; K = m["coef"].shape[0]; ic = np.zeros(K)
        for k, c in enumerate(clf.classes_): ic[c] = clf.intercept_[k]
        return ic
