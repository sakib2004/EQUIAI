"""Full-stack check. Brings up: PostgreSQL (migrations 001-009 + seeds), PostgREST + a Supabase-API stand-in, the FastAPI backend (models + background worker),
then runs the app's OWN client code (frontend/src/lib/api.ts and ai.ts) through a real scenario. Exit code 0 only if every check passes.

Needs (sandbox defaults, override with env): PY (python with the backend's requirements + psycopg2), POSTGREST_BIN, MODEL_DIR (the model bundle folder),
a PostgreSQL server reachable as PGHOST_TEST/PGPORT_TEST, and `npm i && node build.mjs` once in this folder."""
import json, os, subprocess, sys, time, uuid
import httpx, jwt, psycopg2

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BACKEND = os.path.join(ROOT, "backend")
PY = os.environ.get("PY", sys.executable); PGRST = os.environ.get("POSTGREST_BIN", "/tmp/pgrst/postgrest")
MODEL_DIR = os.environ.get("MODEL_DIR", os.path.join(BACKEND, "models"))
HOST, PORT, DB = os.environ.get("PGHOST_TEST", "/tmp"), os.environ.get("PGPORT_TEST", "5544"), os.environ.get("E2E_DB", "eq_e2e")
SECRET = "test-secret-with-at-least-thirty-two-characters!"
tok = lambda sub=None, role="authenticated", exp=3600: jwt.encode(dict(role=role, aud="authenticated", exp=int(time.time()) + exp, **({"sub": sub, "email": f"{sub[:8]}@t.test"} if sub else {})), SECRET, algorithm="HS256")
procs = []


def start(cmd, env, cwd=None, log=None):
    p = subprocess.Popen(cmd, env=env, cwd=cwd, stdout=open(log, "w") if log else subprocess.DEVNULL, stderr=subprocess.STDOUT, start_new_session=True); procs.append(p); return p


def wait(url, ok=lambda r: r.status_code < 500, secs=90):
    for _ in range(secs * 2):
        try:
            if ok(httpx.get(url, timeout=2)): return True
        except httpx.HTTPError: pass
        time.sleep(0.5)
    return False


def main():
    subprocess.run(["bash", os.path.join(BACKEND, "tests", "db", "replay.sh"), DB], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=dict(os.environ, PGHOST_TEST=HOST, PGPORT_TEST=PORT))
    c = psycopg2.connect(f"host={HOST} port={PORT} dbname={DB} user=postgres"); c.autocommit = True; cur = c.cursor()
    users = {}
    for name, role in (("s1", "student"), ("s2", "student"), ("f1", "faculty"), ("e1", "executive"), ("admin", "admin")):
        uid = str(uuid.uuid4()); users[name] = uid
        cur.execute("insert into auth.users(id,email,raw_user_meta_data) values (%s,%s,%s)", (uid, f"{name}@t.test", json.dumps({"full_name": name.upper()})))
        cur.execute("update public.profiles set role=%s, full_name=%s where id=%s", (role, name.upper(), uid))
    cur.execute("select id from public.policies order by code limit 1"); policy = cur.fetchone()[0]
    ex = json.load(open(os.path.join(MODEL_DIR, "example_requests.json"))); out = json.load(open(os.path.join(MODEL_DIR, "example_outputs.json")))
    examples = {k: next(e for e, o in zip(ex, out) if o["output"]["model1"]["predicted_class"] == k) for k in ("Policy", "Non-policy", "Ambiguous")}

    base = dict(os.environ, PGRST_DB_URI=f"postgresql://authenticator@/{DB}?host={HOST}&port={PORT}", PGRST_DB_SCHEMAS="public", PGRST_DB_ANON_ROLE="anon", PGRST_JWT_SECRET=SECRET,
                PGRST_SERVER_PORT="3000", PGRST_SERVER_HOST="127.0.0.1", PGRST_LOG_LEVEL="warn")
    start([PGRST], base, log="/tmp/e2e_pgrst.log")
    start([PY, "-m", "uvicorn", "supabase_gateway:app", "--app-dir", os.path.join(ROOT, "tools"), "--port", "54321", "--host", "127.0.0.1", "--log-level", "warning"],
          dict(base, PGRST_URL="http://127.0.0.1:3000", SUPABASE_JWT_SECRET=SECRET), log="/tmp/e2e_gw.log")
    assert wait("http://127.0.0.1:54321/auth/v1/user", lambda r: r.status_code == 401), "gateway did not start"
    benv = dict(os.environ, SUPABASE_URL="http://127.0.0.1:54321", SUPABASE_ANON_KEY=tok(role="anon", exp=10 ** 7), SUPABASE_SERVICE_ROLE_KEY=tok(role="service_role", exp=10 ** 7),
                MODEL_DIR=MODEL_DIR, EXPLAINER_PATH=os.environ.get("EXPLAINER_PATH", os.path.join(BACKEND, "models", "explainer.joblib")), WORKER_INTERVAL_S="1", WARMUP="true")
    shim = f"import sys; sys.path.insert(0, {os.path.join(BACKEND, 'tests')!r}); import numpy_bge; numpy_bge.install(); import uvicorn; uvicorn.run('app.main:app', host='127.0.0.1', port=8000, log_level='warning')"
    start([PY, "-c", shim] if os.environ.get("USE_NUMPY_BGE", "1") == "1" else [PY, "-m", "uvicorn", "app.main:app", "--port", "8000"], benv, cwd=BACKEND, log="/tmp/e2e_backend.log")
    assert wait("http://127.0.0.1:8000/health", lambda r: r.status_code == 200 and r.json().get("models_ready")), "backend did not become ready: " + open("/tmp/e2e_backend.log").read()[-1500:]
    print("stack up: postgres(9 migrations) + postgrest + supabase-api stand-in + fastapi backend (worker running)", flush=True)

    env = dict(os.environ, TEST_SUPABASE_URL="http://127.0.0.1:54321", EXPO_PUBLIC_EQUIAI_API_URL="http://127.0.0.1:8000/api/v1", E2E_POLICY=policy,
               E2E_TOKENS=json.dumps({k: tok(v) for k, v in users.items()}), E2E_EXAMPLES=json.dumps(examples))
    r = subprocess.run(["node", "/tmp/client_flow.cjs"], env=env, capture_output=True, text=True, timeout=240)
    line = next((l for l in r.stdout.splitlines() if l.startswith("E2E_RESULT ")), None)
    if not line: print(r.stdout[-2000:], r.stderr[-2000:]); return 2
    res = json.loads(line[len("E2E_RESULT "):]); bad = [x for x in res if not x["ok"]]
    for x in res: print(("PASS  " if x["ok"] else "FAIL  ") + x["name"] + ("" if x["ok"] else "\n        -> " + x["detail"][:400]))
    print(f"\n{len(res) - len(bad)}/{len(res)} checks passed")
    if bad: print("\n--- backend log tail ---\n" + open("/tmp/e2e_backend.log").read()[-1500:])
    return 1 if bad else 0


if __name__ == "__main__":
    code = 2
    try: code = main()
    finally:
        for p in procs:
            try: os.killpg(p.pid, 15)
            except Exception: pass
    sys.exit(code)
