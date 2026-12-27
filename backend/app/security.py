"""Authenticates the Supabase access token the app sends (Authorization: Bearer ...).

Default: ask Supabase Auth who the token belongs to (/auth/v1/user). This works for every project key type and needs no secret.
Optional: if SUPABASE_JWT_SECRET is set (legacy HS256 projects) the token is verified locally, which is faster.
Results are cached for a few seconds so a burst of calls does not hit Supabase Auth each time. The backend trusts nothing else about the caller:
role checks are made by the database functions themselves, with the caller's own token."""
import hashlib, time

import jwt
from fastapi import Depends, HTTPException, Request

from .config import settings

_CACHE: dict = {}
_CACHE_TTL = 30.0
_CACHE_MAX = 2000


class User:
    def __init__(self, id, token, email=None):
        self.id, self.token, self.email = id, token, email


def _local(token):
    try:
        c = jwt.decode(token, settings.supabase_jwt_secret, algorithms=["HS256"], audience=settings.supabase_jwt_audience)
    except jwt.PyJWTError as e:
        raise HTTPException(401, f"invalid token: {type(e).__name__}")
    if c.get("role") != "authenticated" or not c.get("sub"):
        raise HTTPException(401, "not a signed-in user token")
    return User(c["sub"], token, c.get("email"))


async def _remote(request: Request, token):
    http = request.app.state.supa.http
    key = settings.supabase_anon_key or settings.supabase_service_role_key
    try:
        r = await http.get(f"{settings.supabase_url}/auth/v1/user", headers={"apikey": key, "Authorization": f"Bearer {token}"})
    except Exception:                                              # noqa: BLE001
        raise HTTPException(503, "Authentication service is temporarily unavailable.")
    if r.status_code != 200 or not r.json().get("id"):
        raise HTTPException(401, "Invalid or expired Supabase access token.")
    d = r.json()
    return User(d["id"], token, d.get("email"))


async def current_user(request: Request) -> User:
    h = request.headers.get("authorization", "")
    if not h.lower().startswith("bearer "):
        raise HTTPException(401, "A valid Supabase access token is required.")
    token = h[7:].strip()
    if not token:
        raise HTTPException(401, "A valid Supabase access token is required.")
    if settings.supabase_jwt_secret:
        return _local(token)
    k = hashlib.sha256(token.encode()).hexdigest(); now = time.monotonic()
    hit = _CACHE.get(k)
    if hit and hit[0] > now:
        return hit[1]
    u = await _remote(request, token)
    if len(_CACHE) >= _CACHE_MAX:
        _CACHE.clear()
    _CACHE[k] = (now + _CACHE_TTL, u)
    return u


CurrentUser = Depends(current_user)
