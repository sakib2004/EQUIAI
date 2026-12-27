"""Thin client for Supabase's REST layer (PostgREST). All database logic stays in the SQL functions; this only calls them.

* service calls (background worker) use the service-role key;
* user calls forward the caller's own access token, so row-level security and the role checks inside the functions apply exactly as in the app.
"""
import httpx

from .config import settings

STATUS_BY_SQLSTATE = {"P0001": 400, "42501": 403, "23514": 400, "23505": 409, "23503": 409, "22P02": 400, "PGRST301": 401, "PGRST302": 401}


class SupaError(Exception):
    def __init__(self, status, message, code=None):
        super().__init__(message)
        self.status, self.message, self.code = status, message, code


class Supa:
    def __init__(self, base_url=None, service_key=None, anon_key=None, timeout=20.0, transport=None):
        self.base = (base_url or settings.supabase_url).rstrip("/")
        self.service_key = service_key or settings.supabase_service_role_key
        self.anon_key = anon_key or settings.supabase_anon_key or self.service_key
        self.http = httpx.AsyncClient(timeout=timeout, transport=transport)

    async def close(self):
        await self.http.aclose()

    def _headers(self, token):
        if token:
            return {"apikey": self.anon_key, "Authorization": f"Bearer {token}"}
        return {"apikey": self.service_key, "Authorization": f"Bearer {self.service_key}"}

    async def _send(self, method, url, token=None, **kw):
        try:
            r = await self.http.request(method, f"{self.base}/rest/v1/{url}", headers={**self._headers(token), "Content-Type": "application/json"}, **kw)
        except httpx.HTTPError as e:
            raise SupaError(503, f"database unreachable: {type(e).__name__}") from e
        if r.status_code >= 400:
            try:
                body = r.json()
            except ValueError:
                body = {}
            code = body.get("code")
            status = STATUS_BY_SQLSTATE.get(code) or (r.status_code if r.status_code in (401, 403, 404) else 400 if r.status_code < 500 else 502)
            raise SupaError(status, body.get("message") or f"database error {r.status_code}", code)
        return r.json() if r.content else None

    async def rpc(self, fn, args=None, token=None):
        return await self._send("POST", f"rpc/{fn}", token, json=args or {})

    async def select(self, table, params=None, token=None):
        return await self._send("GET", table, token, params=params or {})

    async def update(self, table, params, values, token=None):
        return await self._send("PATCH", table, token, params=params, json=values)
