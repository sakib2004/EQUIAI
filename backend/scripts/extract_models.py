"""Extracts the model bundle into backend/models (cross-platform; works on Windows).
Usage:  python scripts/extract_models.py [path-to-EquiAI_Handover_*.zip]
Default: the zip in ../model_artifacts. Existing model files are replaced; explainer.joblib is left alone."""
import glob, os, shutil, sys, tempfile, zipfile

HERE = os.path.dirname(os.path.abspath(__file__)); BACKEND = os.path.dirname(HERE)
src = sys.argv[1] if len(sys.argv) > 1 else next(iter(sorted(glob.glob(os.path.join(os.path.dirname(BACKEND), "model_artifacts", "EquiAI_Handover_*.zip")))), None)
if not src or not os.path.exists(src):
    sys.exit("Model bundle zip not found. Pass its path: python scripts/extract_models.py <zip>")
dest = os.path.join(BACKEND, "models"); os.makedirs(dest, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile(src) as z: z.extractall(tmp)
    root = next((r for r, _, f in os.walk(tmp) if "model1.joblib" in f), None)
    if root is None: sys.exit("This zip does not contain model1.joblib: it is not the EquiAI model bundle.")
    need = ["model1.joblib", "model2.joblib", "model3_retriever.joblib", "bandit.joblib", "config.json", "equiai_core.py", os.path.join("bge_model", "model.safetensors")]
    missing = [n for n in need if not os.path.exists(os.path.join(root, n))]
    if missing: sys.exit("The bundle is incomplete, missing: " + ", ".join(missing))
    for name in os.listdir(root):
        a, b = os.path.join(root, name), os.path.join(dest, name)
        if os.path.isdir(a):
            shutil.rmtree(b, ignore_errors=True); shutil.copytree(a, b)
        else: shutil.copy2(a, b)
print("Model bundle extracted to", dest)
print("explainer.joblib present:", os.path.exists(os.path.join(dest, "explainer.joblib")))
