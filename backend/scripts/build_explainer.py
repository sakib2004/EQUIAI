"""Rebuild the SHAP proxy ("explainer") that the Kaggle notebook fitted but did not save.

What it is: a transparent word-level model (TF-IDF 1-2 grams that keeps "?" as a token, title and description as
separate fields, logistic regression with balanced class weights) fitted on the DEVELOPMENT rows only.
Linear SHAP for class c and feature j is coef[c, j] * (x_j - mean_j) on the class log-odds scale (notebook PART 9a).
The locked test partition is never read for fitting.  The explainer describes this proxy, not the deployed models.

Usage:
  python scripts/build_explainer.py --data clean_text_v1.csv --out models/explainer.joblib [--m1-c 10 --m2-c 1] [--check top20_M1.csv]
"""
import argparse, hashlib, json, sys, time
import numpy as np, pandas as pd, joblib, sklearn
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

WORDQ_TOK = r"(?u)\b\w\w+\b|\?"
CATS = [f"C{i:02d}" for i in range(1, 13)]
CLASSES_M1 = ["Ambiguous", "Non-policy", "Policy"]


def proxy(C):
    feat = ColumnTransformer([(f"{c}_wordq", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, token_pattern=WORDQ_TOK), c) for c in ["t", "d"]])
    return Pipeline([("feat", feat), ("clf", LogisticRegression(C=C, class_weight="balanced", max_iter=2000))])


def feat_names(pipe):
    raw = pipe.named_steps["feat"].get_feature_names_out()
    return np.array([("title:" if r.startswith("t_") else "desc:") + r.split("__", 1)[1] for r in raw])


def fit_task(X, y, C, K, labels):
    pipe = proxy(C).fit(X, y)
    Xt = pipe.named_steps["feat"].transform(X).tocsr()
    mu = np.asarray(Xt.mean(0)).ravel(); clf = pipe.named_steps["clf"]
    coef = np.zeros((K, Xt.shape[1])); coef[clf.classes_] = clf.coef_
    A = np.abs(Xt.toarray().astype(np.float32) - mu.astype(np.float32)[None, :]).mean(0)
    mean_abs = np.abs(coef) * A[None, :]
    return dict(pipe=pipe, mu=mu, coef=coef, names=feat_names(pipe), labels=list(labels), C=C, mean_abs_shap=mean_abs, n_fit=int(len(y)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--m1-c", type=float, default=10); ap.add_argument("--m2-c", type=float, default=1)
    ap.add_argument("--check", nargs="*", default=[], help="saved global top-20 overall CSVs to compare: M1=path M2=path")
    a = ap.parse_args()
    raw = open(a.data, "rb").read(); d = pd.read_csv(a.data)
    dev = d[d["split_similarity_group"] != "test"].reset_index(drop=True)       # development rows only
    X = pd.DataFrame({"t": dev["request_title_clean"].values, "d": dev["request_description_clean"].values})
    y1 = dev["class_label"].map({c: i for i, c in enumerate(CLASSES_M1)}).to_numpy()
    pol = (dev["class_label"] == "Policy").to_numpy()
    y2 = dev.loc[pol, "primary_category_id"].map({c: i for i, c in enumerate(CATS)}).to_numpy()
    t0 = time.time()
    tasks = {"M1": fit_task(X, y1, a.m1_c, 3, CLASSES_M1), "M2": fit_task(X[pol].reset_index(drop=True), y2, a.m2_c, 12, CATS)}
    openers = pd.Series([str(t).lower().split()[0] for t in dev["request_title_clean"] if str(t).split()]).value_counts().head(10).index.tolist()
    meta = dict(kind="shap_proxy_wordq_lr", title_openers=openers, derived_artifact=True, explains="a transparent word-level proxy, not the deployed models",
                data_sha256=hashlib.sha256(raw).hexdigest(), dev_rows=int(len(dev)), policy_dev_rows=int(pol.sum()),
                sklearn=sklearn.__version__, built_seconds=round(time.time() - t0, 1), c=dict(M1=a.m1_c, M2=a.m2_c))
    for t in tasks.values(): t.pop("mean_abs_shap_full", None)
    joblib.dump(dict(meta=meta, tasks={k: {kk: vv for kk, vv in v.items() if kk != "mean_abs_shap"} for k, v in tasks.items()}), a.out)
    print(json.dumps(meta, indent=1))
    ok = True
    for spec in a.check:
        task, path = spec.split("="); ref = pd.read_csv(path); t = tasks[task]
        tot = t["mean_abs_shap"].mean(0); o = np.argsort(-tot)[:20]
        mine = pd.DataFrame(dict(rank=range(1, 21), feature=t["names"][o], v=tot[o].round(4)))
        same_feat = (mine.feature.values == ref.feature.values).sum(); max_diff = np.abs(mine.v.values - ref.iloc[:, 2].values).max()
        print(f"{task}: top-20 features identical in order for {same_feat}/20, max |value diff| {max_diff:.4f}")
        ok &= bool(same_feat >= 18 and max_diff < 0.002)
    sys.exit(0 if ok else 2)


if __name__ == "__main__":
    main()
