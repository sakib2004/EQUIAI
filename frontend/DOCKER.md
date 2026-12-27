# Running EquiAI with Docker

This setup builds the Expo web version of EquiAI into a static site and serves it with nginx.  
You can run it on **any server** that has Docker (Linux, macOS, Windows, cloud VMs, etc.).

The app still talks to **Supabase** (your existing project or a new one).  
Docker only containerizes the frontend.

---

## Quick start

1. **Copy env values**

```bash
cp .env.example .env
# Edit .env and put your real Supabase URL + anon key
```

2. **Build & run**

```bash
docker compose up --build -d
```

3. Open http://localhost:8080

To change the host port:

```bash
PORT=3000 docker compose up --build -d
```

---

## Manual Docker commands (without compose)

```bash
# Build (pass your keys)
docker build \
  --build-arg EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co \
  --build-arg EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key \
  -t equiai .

# Run
docker run -d -p 8080:80 --name equiai equiai
```

---

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon key |
| `PORT` | No | Host port (default `8080`) |

These `EXPO_PUBLIC_*` values are **baked into the JS bundle at build time**.  
If you change Supabase credentials, you must rebuild the image.

---

## Supabase setup (one-time)

On any new Supabase project (or your existing one):

1. Open SQL Editor in Supabase dashboard.
2. Run the migrations in order (each one once; `001`-`005` are the original app, `006` is the phase-1 AI telemetry, `007`-`009` are the AI backend):
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_roles_rds.sql`
   - `supabase/migrations/003_author_feedback.sql`
   - `supabase/migrations/004_avatar.sql`
   - `supabase/migrations/005_policy_awareness.sql`
   - `supabase/migrations/006_ai_backend.sql`
   - `supabase/migrations/007_ai_schema.sql`
   - `supabase/migrations/008_ai_triage_review.sql`
   - `supabase/migrations/009_ai_learning_fairness.sql`
3. Seed data (only on an EMPTY project; `policies.sql` clears existing requests and votes):
   - `supabase/seed/policies.sql`, then `supabase/seed/ai_seed.sql` (12 categories, 108 reason tags, the active model version).
   On a project that already has policies and requests, run only `007`-`009` and then `ai_seed.sql` (it does not touch your data).
4. Promote yourself to admin:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

See `docs/SUPABASE_SETUP.md` for more detail.

---

## Production tips

- Put a reverse proxy (Caddy / Traefik / nginx) in front for HTTPS.
- Example with Caddy:
  ```
  equiai.example.com {
      reverse_proxy localhost:8080
  }
  ```
- For zero-downtime updates: build a new image, then `docker compose up -d`.
- The image is ~50–80 MB (nginx + static assets).

---

## Development (without Docker)

```bash
npm install
cp .env.example .env   # fill keys
npx expo start         # or npm run web
```

---

## File overview

```
Dockerfile          multi-stage build (Node → nginx)
nginx.conf          SPA-friendly nginx config
docker-compose.yml  one-command run
.dockerignore       keeps the build context small
```
