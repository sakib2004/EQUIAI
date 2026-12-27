"""Database helpers for the integration tests: a superuser connection (set-up) and an API-style connection (login role `authenticator`,
SET ROLE per call, like PostgREST)."""
import json, os, re, uuid
import pytest

psycopg2 = pytest.importorskip("psycopg2")
DSN = os.environ.get("DATABASE_URL")


class DB:
    def __init__(self):
        import re
        self.c = psycopg2.connect(DSN); self.c.autocommit = False                       # superuser: test set-up and the "scheduler"
        self.api = psycopg2.connect(re.sub(r"user=\S+", "user=authenticator", DSN)); self.api.autocommit = False   # like PostgREST

    def run(self, sql, args=None, user=None, role=None, fetch=True):
        """role None = superuser (test setup); with a user it defaults to 'authenticated'."""
        role = role or ("authenticated" if user is not None else None)
        conn = self.api if role else self.c
        cur = conn.cursor()
        try:
            if role:
                cur.execute("select set_config('request.jwt.claim.sub', %s, true), set_config('request.jwt.claim.role', %s, true)", (str(user or ""), role))
                cur.execute(f"set local role {role}")
            cur.execute(sql, args)
            rows = cur.fetchall() if fetch and cur.description else []
            conn.commit(); return rows
        except Exception:
            conn.rollback(); raise
        finally:
            cur.close()

    def one(self, *a, **k):
        r = self.run(*a, **k); return r[0][0] if r and len(r[0]) == 1 else (r[0] if r else None)


def mkuser(db, name, role):
    uid = str(uuid.uuid4())
    db.run("insert into auth.users(id,email,raw_user_meta_data) values (%s,%s,%s)", (uid, f"{name}@t.test", json.dumps({"full_name": name})), fetch=False)
    db.run("update public.profiles set role=%s, full_name=%s where id=%s", (role, name, uid), fetch=False)
    return uid


