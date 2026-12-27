"""Local stand-in for the parts of Supabase's public API that EquiAI uses, for tests and offline development only.
  /rest/v1/*       -> PostgREST (the same REST layer Supabase runs), so supabase-js, the backend and curl all behave as against a real project
  /auth/v1/user    -> returns the user for a valid access token (GoTrue's endpoint)
It is NOT used in production: there the real Supabase project provides both."""
import os
import httpx, jwt
from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.middleware.cors import CORSMiddleware

PGRST = os.environ.get("PGRST_URL", "http://127.0.0.1:3000")
SECRET = os.environ.get("SUPABASE_JWT_SECRET", "test-secret-with-at-least-thirty-two-characters!")
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"], expose_headers=["*"])
client = httpx.AsyncClient(timeout=30)
HOP = {"host", "content-length", "connection", "transfer-encoding", "accept-encoding"}


@app.get("/auth/v1/user")
async def user(request: Request):
    h = request.headers.get("authorization", "")
    if not h.lower().startswith("bearer "):
        raise HTTPException(401, "missing token")
    try:
        c = jwt.decode(h[7:], SECRET, algorithms=["HS256"], audience="authenticated")
    except jwt.PyJWTError:
        raise HTTPException(401, "invalid token")
    if c.get("role") != "authenticated" or not c.get("sub"):
        raise HTTPException(401, "invalid token")
    return {"id": c["sub"], "email": c.get("email"), "role": "authenticated"}


@app.api_route("/rest/v1/{path:path}", methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS", "HEAD"])
async def rest(path: str, request: Request):
    headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP}
    r = await client.request(request.method, f"{PGRST}/{path}", params=request.query_params, content=await request.body(), headers=headers)
    out = {k: v for k, v in r.headers.items() if k.lower() not in HOP | {"content-encoding"}}
    return Response(content=r.content, status_code=r.status_code, headers=out)
