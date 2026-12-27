# EquAI — Supabase authentication setup

This project keeps the existing Expo / React Native EquAI interface and uses Supabase Auth for email/password accounts. Session persistence is enabled on web and native. Policy, voting, and AI explanation data are still local mock data; this change does not claim that those workflows are stored in the database yet.

## 1. Create the Supabase project

1. Open https://supabase.com and create a project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Open `supabase/setup.sql` from this project, copy the full file, paste it into SQL Editor, and run it.
4. In **Authentication → URL Configuration**, set the Site URL to the URL you use for your web app. During local development, add `http://localhost:8081` to the allowed redirect URLs if you use password reset links.
5. In **Authentication → Providers → Email**, decide whether email confirmation should be enabled. If enabled, new users must confirm their email before signing in.

## 2. Add the public project keys

1. In Supabase, open **Project Settings → API** (or **Connect**, depending on the dashboard layout).
2. Copy the Project URL and the **publishable key** (or legacy `anon` key). Never use the `service_role` or secret key in a frontend app.
3. In the EQUAI project root, make a copy of `.env.example` named `.env`.
4. Replace the two example values in `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

The `EXPO_PUBLIC_` values are bundled into the app. They are meant to be public client values; database access must be protected by Row Level Security. Never put a service-role key here.

## 3. Install packages on Windows PowerShell

Run these commands in the EQUAI folder:

```powershell
npm.cmd install
npx.cmd expo install @react-native-async-storage/async-storage
npm.cmd install @supabase/supabase-js
```

If you changed `.env` while Expo was already running, stop the server with `Ctrl+C`, then run:

```powershell
npx.cmd expo start --clear
```

Open the web app in Chrome using the URL Expo prints. For a physical Android/iPhone, use Expo Go on the same network or follow the Expo development-build instructions for your platform.

## 4. Create and test an account

1. Open EquAI and choose **Create an account**.
2. Enter your name, university email, password (at least 8 characters), and optional university ID.
3. If email confirmation is enabled, confirm the email before signing in.
4. Sign in. The app reads the assigned role from `public.profiles` and opens the matching workspace.
5. Refresh the page or reopen the app to check that the session persists. Use **Sign out** to end the session.

## 5. Assign Faculty, Executive, and Admin roles

Public registration always creates a `student` profile. Do not add a role picker to public registration; a user must not be able to grant themselves Admin access.

To assign a role, find the account's email in **Authentication → Users**, then run a statement like this in SQL Editor, replacing the example email and role:

```sql
update public.profiles p
set role = 'faculty', updated_at = now()
from auth.users u
where p.id = u.id and u.email = 'faculty-person@example.com';
```

Allowed role values are `student`, `faculty`, `executive`, and `admin`. Repeat with the appropriate role when needed. Only trusted project administrators should be allowed to run role-changing SQL.

## Important security and scope notes

- Passwords are handled by Supabase Auth; this app does not save passwords itself.
- Supabase manages token refresh. Web sessions use browser storage; native sessions persist through AsyncStorage.
- The included SQL protects the role column from normal client updates and enables row-level security on profiles.
- The app's existing policy and voting screens still use mock data. Before using real university data, create database tables and RLS policies for policies, requests, votes, decisions, and audit records. Do not treat frontend role checks alone as authorization for sensitive actions.
