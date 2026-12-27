import os, re, subprocess, sys, time, warnings
warnings.filterwarnings("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                                       # backend/
sys.path.insert(0, HERE); sys.path.insert(0, ROOT)

import jwt as pyjwt

JWT_SECRET = "test-secret-with-at-least-thirty-two-characters!"
PGRST_PORT = int(os.environ.get("PGRST_PORT", "3000"))
GATEWAY_PORT = int(os.environ.get("GATEWAY_PORT", "54321"))
GATEWAY_URL = f"http://127.0.0.1:{GATEWAY_PORT}"                   # what SUPABASE_URL is in these tests: /rest/v1 + /auth/v1/user, like a real project
PGRST_URL = f"http://127.0.0.1:{PGRST_PORT}"


def make_token(sub=None, role="authenticated", exp=3600, aud="authenticated", secret=JWT_SECRET, **extra):
    claims = dict(role=role, aud=aud, exp=int(time.time()) + exp, **extra)
    if sub: claims["sub"] = str(sub)
    return pyjwt.encode(claims, secret, algorithm="HS256")


MODEL_DIR = os.environ.get("MODEL_DIR", "/home/claude/pkg")
EXPLAINER = os.environ.get("EXPLAINER_PATH", os.path.join(ROOT, "models", "explainer.joblib"))
os.environ.update(MODEL_DIR=MODEL_DIR, EXPLAINER_PATH=EXPLAINER, WARMUP="false", WORKER_ENABLED="false", SUPABASE_URL=GATEWAY_URL,
                  SUPABASE_SERVICE_ROLE_KEY=make_token(role="service_role", exp=10 ** 7), SUPABASE_ANON_KEY=make_token(role="anon", exp=10 ** 7))
os.environ.pop("SUPABASE_JWT_SECRET", None)                        # default mode: Supabase Auth decides who the caller is (tests switch to local verification explicitly)

if os.environ.get("USE_NUMPY_BGE", "1") == "1":                    # sandbox without PyTorch; production uses sentence-transformers
    import numpy_bge; numpy_bge.install()

import json, pytest


@pytest.fixture(scope="session")
def engine():
    from app.engine import Engine
    return Engine(MODEL_DIR, EXPLAINER)


@pytest.fixture(scope="session")
def examples():
    ex = json.load(open(os.path.join(MODEL_DIR, "example_requests.json")))
    out = json.load(open(os.path.join(MODEL_DIR, "example_outputs.json")))
    return [(a, b["output"]) for a, b in zip(ex, out)]


@pytest.fixture(scope="session")
def postgrest():
    """PostgREST (Supabase's REST layer) on the test database plus the local stand-in for Supabase's public API (tools/supabase_gateway.py)."""
    binary, dsn = os.environ.get("POSTGREST_BIN"), os.environ.get("DATABASE_URL")
    if not binary or not dsn:
        pytest.skip("POSTGREST_BIN and DATABASE_URL are required")
    m = {k: v for k, v in re.findall(r"(\w+)=(\S+)", dsn)}
    uri = f"postgresql://authenticator@/{m['dbname']}?host={m['host']}&port={m.get('port', '5432')}"
    env = dict(os.environ, PGRST_DB_URI=uri, PGRST_DB_SCHEMAS="public", PGRST_DB_ANON_ROLE="anon", PGRST_JWT_SECRET=JWT_SECRET,
               PGRST_SERVER_PORT=str(PGRST_PORT), PGRST_SERVER_HOST="127.0.0.1", PGRST_LOG_LEVEL="warn")
    procs = [subprocess.Popen([binary], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)]
    tools = os.path.join(os.path.dirname(ROOT), "tools")
    genv = dict(os.environ, PGRST_URL=PGRST_URL, SUPABASE_JWT_SECRET=JWT_SECRET)
    procs.append(subprocess.Popen([sys.executable, "-m", "uvicorn", "supabase_gateway:app", "--app-dir", tools, "--port", str(GATEWAY_PORT), "--host", "127.0.0.1", "--log-level", "warning"],
                                  env=genv, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    import httpx
    for url in (PGRST_URL + "/", GATEWAY_URL + "/auth/v1/user"):
        for _ in range(80):
            try:
                if httpx.get(url, timeout=1).status_code < 500: break
            except httpx.HTTPError: time.sleep(0.25)
        else:
            [p.kill() for p in procs]; pytest.fail("test services did not start: " + url)
    yield GATEWAY_URL
    for p in procs: p.terminate()
    for p in procs: p.wait(5)
