// Stands in for src/lib/supabase.ts when the app's own api.ts / ai.ts run under Node against a test stack.
// Same supabase-js client; only the session (a pre-made access token) is injected, because there is no sign-in screen to click through.
import { createClient } from '@supabase/supabase-js';

let token = '';
export const setToken = (t: string) => { token = t; };
export const isSupabaseConfigured = true;
export const supabase = createClient(process.env.TEST_SUPABASE_URL!, 'test-anon-key', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (url: any, init: any = {}) => { const h = new Headers(init.headers); if (token) h.set('Authorization', `Bearer ${token}`); return fetch(url, { ...init, headers: h }); } },
});
(supabase.auth as any).getSession = async () => ({ data: { session: token ? { access_token: token } : null }, error: null });
