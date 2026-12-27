"""Background worker. The app is unchanged, so nothing tells the backend that a request was created: the worker watches the database queue
(`ai_work_queue`) and triages each request in-process. Results are stored only through the database functions, which check the text hash,
the active model version and the routing rules. Failures never lose a request: it continues on the manual path."""
import asyncio, hashlib, logging, time

from .config import settings
from .supa import Supa, SupaError

log = logging.getLogger("equiai.worker")


def input_hash(title, description):
    """Same text the database hashes: sha256(title + newline + description) over UTF-8 (null -> empty)."""
    return hashlib.sha256(f"{title or ''}\n{description or ''}".encode("utf-8")).hexdigest()


class Worker:
    def __init__(self, engine, supa: Supa, cfg=settings):
        self.engine, self.supa, self.cfg = engine, supa, cfg
        self.stats = dict(running=False, cycles=0, triaged=0, failed=0, bandit=0, swept=0, last_cycle=None, last_error=None, model_ok=None, model_reason=None)
        self._last_sweep = 0.0
        self._last_model_check = 0.0
        self._stop = asyncio.Event()

    # ------------------------------------------------------------------ guards
    async def check_model(self, force=False):
        """The engine must be the model version the database marks active; otherwise predictions would be rejected anyway."""
        now = time.monotonic()
        if not force and self.stats["model_ok"] is not None and now - self._last_model_check < self.cfg.model_check_interval_s:
            return self.stats["model_ok"]
        rows = await self.supa.select("model_versions", {"select": "version_label,freeze_hash", "status": "eq.active"})
        ok = bool(rows) and rows[0]["freeze_hash"] == self.engine.freeze_hash
        self.stats["model_ok"] = ok
        self.stats["model_reason"] = None if ok else ("no active model version in the database" if not rows else
            f"engine model {self.engine.freeze_hash} is not the database's active version {rows[0]['freeze_hash']}")
        self._last_model_check = now
        if not ok:
            log.error("triage paused: %s", self.stats["model_reason"])
        return ok

    async def routing_enabled(self):
        rows = await self.supa.select("governance_settings", {"select": "ai_routing_enabled", "id": "eq.1"})
        return bool(rows and rows[0]["ai_routing_enabled"])

    # ------------------------------------------------------------------ one request
    async def process_triage(self, rid):
        rows = await self.supa.select("requests", {"select": "id,title,description,ai_status", "id": f"eq.{rid}"})
        if not rows or rows[0]["ai_status"] != "pending":
            return dict(outcome="noop")
        r = rows[0]; h = input_hash(r["title"], r["description"])
        routing = await self.routing_enabled()
        try:
            result = await asyncio.to_thread(self.engine.triage, r["title"], r["description"], True, routing, True)   # bandit decisions only in routing mode
        except ValueError as e:                                       # empty or over-long text: the manual path handles it
            await self.supa.rpc("ai_mark_failed", {"p_request": rid, "p_error": f"invalid input: {e}"})
            self.stats["failed"] += 1
            return dict(outcome="failed", reason="invalid input")
        except Exception as e:                                        # noqa: BLE001  never lose a request because the model failed
            log.exception("triage failed for %s", rid)
            await self.supa.rpc("ai_mark_failed", {"p_request": rid, "p_error": f"engine error: {type(e).__name__}"})
            self.stats["failed"] += 1
            return dict(outcome="failed", reason="engine error")
        try:
            saved = await self.supa.rpc("ai_save_prediction", {"p_request": rid, "p_input_hash": h, "p_result": result})
        except SupaError as e:
            m = e.message
            if "not awaiting" in m:
                return dict(outcome="noop")                          # another worker or the timeout sweep got there first
            if "changed after it was read" in m:
                return dict(outcome="stale")                         # the text was edited meanwhile; it stays pending and is picked up again
            await self.supa.rpc("ai_mark_failed", {"p_request": rid, "p_error": m[:200]})
            self.stats["failed"] += 1
            return dict(outcome="failed", reason="prediction rejected")
        self.stats["triaged"] += 1
        return dict(outcome="ok", **saved)

    async def process_bandit(self, rid):
        """Ambiguous request that the System Admin resolved as Policy: make the two bandit decisions now (routing mode only)."""
        rows = await self.supa.select("requests", {"select": "id,title,description,ai_category,ambiguous_resolution", "id": f"eq.{rid}"})
        if not rows or rows[0]["ambiguous_resolution"] != "Policy" or not rows[0]["ai_category"]:
            return dict(outcome="noop")
        r = rows[0]
        try:
            decision = await asyncio.to_thread(self.engine.decide_bandit, r["title"], r["description"], r["ai_category"])
            if decision is None:
                return dict(outcome="noop")
            await self.supa.rpc("ai_save_bandit", {"p_request": rid, "p_bandit": decision})
        except SupaError as e:
            if "already logged" in e.message:
                return dict(outcome="noop")
            raise
        self.stats["bandit"] += 1
        return dict(outcome="ok")

    # ------------------------------------------------------------------ loop
    async def run_once(self):
        now = time.monotonic()
        if now - self._last_sweep >= self.cfg.sweep_interval_s:
            self._last_sweep = now
            self.stats["swept"] += int(await self.supa.rpc("ai_sweep_pending") or 0)
        done = 0
        if await self.check_model():
            for item in await self.supa.rpc("ai_work_queue", {"p_limit": self.cfg.worker_batch}) or []:
                try:
                    out = await (self.process_triage(item["request_id"]) if item["kind"] == "triage" else self.process_bandit(item["request_id"]))
                    done += out["outcome"] == "ok"
                except SupaError as e:
                    log.error("request %s (%s): %s", item["request_id"], item["kind"], e.message)
                    self.stats["last_error"] = e.message
        self.stats["cycles"] += 1
        self.stats["last_cycle"] = time.time()
        return done

    async def run(self):
        self.stats["running"] = True
        try:
            while not self._stop.is_set():
                try:
                    await self.run_once()
                except Exception as e:                                # noqa: BLE001  keep the worker alive; the health endpoint shows the last error
                    self.stats["last_error"] = f"{type(e).__name__}: {e}"
                    log.error("worker cycle failed: %s", e)
                try:
                    await asyncio.wait_for(self._stop.wait(), timeout=self.cfg.worker_interval_s)
                except asyncio.TimeoutError:
                    pass
        finally:
            self.stats["running"] = False

    def stop(self):
        self._stop.set()
