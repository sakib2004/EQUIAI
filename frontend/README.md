# EquiAI

Expo (React Native) + Supabase. Fair, weighted policy governance for a university.

## Structure
    App.tsx                      Expo entry (re-exports src/app/AppRoot)
    src/app/AppRoot.tsx          session, navigation, layout shell
    src/theme/theme.ts           colors, fonts, radius, shadow
    src/components/              Ui.tsx (design system), States.tsx (loading / error / empty)
    src/lib/                     supabase.ts (client), api.ts (typed data layer), ctx.tsx (context, hooks, formatters)
    src/features/<feature>/      one folder per product area
        auth/        sign in, register, assign roles
        dashboard/   role dashboards
        policies/    list + detail
        requests/    list, detail, new-request wizard
        voting/      cast vote, vote standing
        approvals/   admin approval, executive committee, revert, live
        insights/    explainability (SHAP/LIME)
    supabase/migrations/         001_schema.sql
    supabase/seed/               policies.sql
    docs/                        SUPABASE_SETUP.md

## Setup (local development)
1. Copy `.env.example` to `.env` and fill in your Supabase URL + anon key (or keep the existing values).
2. Supabase SQL Editor: run the migrations in `supabase/migrations/` in order, then optionally `supabase/seed/policies.sql`.
3. First admin: `update public.profiles set role='admin' where email='you@northsouth.edu';`
4. `npm install`
5. `npx expo start` (or `npm run web` for browser)

## Run anywhere with Docker
See **[DOCKER.md](./DOCKER.md)** for the full guide.

Quick version:
```bash
cp .env.example .env          # set your Supabase keys
docker compose up --build -d  # app available at http://localhost:8080
```
This builds a production web export and serves it with nginx. Works on any machine/server that has Docker.
