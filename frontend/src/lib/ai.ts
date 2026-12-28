/**
 * Client for the EquiAI FastAPI backend (backend/). Every call carries the signed-in user's own Supabase access token; the backend forwards it to the
 * database, so the same row-level security and role checks apply as for direct Supabase calls.
 *
 * Base URL: EXPO_PUBLIC_EQUIAI_API_URL, e.g. http://localhost:8000/api/v1   (set at build time for web)
 */
import { supabase } from './supabase';
import { moderateFields, moderationErrorMessage } from './moderation';

const API_URL = (process.env.EXPO_PUBLIC_EQUIAI_API_URL || '').replace(/\/$/, '');

export const aiConfigured = () => !!API_URL;

/* ---------------------------------------------------------------- types (shape of what the backend and database return) */
export type AiClass = 'Policy' | 'Non-policy' | 'Ambiguous';
export type AiProvision = { provision_id: string; status: string; category_id: string; subcategory: string; score: number; tfidf_cosine?: number; semantic_cosine?: number };
export type AiWord = { feature: string; field: 'title' | 'desc'; text: string; shap: number; kind: string };
export type AiExplanationPart = {
  method: string; explained_class: string; proxy_predicted_class: string; proxy_agrees: boolean; proxy_probability: number;
  toward: AiWord[]; away: AiWord[]; generic_feature_warning: boolean; disclaimer: string;
};
export type AiPrediction = {
  id: string; class: AiClass; route_reason: 'ambiguous_class' | 'ambiguous_threshold' | 'low_confidence' | null; advisory: boolean;
  probabilities: Record<string, number> | null;
  category: string | null; category_top3: string[] | null; no_match: boolean | null; provisions: AiProvision[] | null; truncated: boolean | null;
  explanation: { model1: AiExplanationPart; model2: AiExplanationPart | null } | null; created_at: string;
};
export type AiDepth = 'none' | 'top1' | 'top3' | 'top5';
export type AiRequestView = {
  request_status: string; ai_status: 'pending' | 'ok' | 'failed' | 'skipped'; ai_route: 'policy' | 'non_policy' | 'ambiguous' | null;
  text_edited_by_admin: boolean; pilot_notice: string | null; non_policy_reason: string | null; prediction?: AiPrediction;
  author?: {
    suggestion: { tag_id: string; tag_name: string | null; eligible_arms: string[]; response: string | null } | null;
    transparency: { depth: AiDepth; response: string | null } | null;
  };
};
export const DEPTH_N: Record<AiDepth, number> = { none: 0, top1: 1, top3: 3, top5: 5 };

export type AiPublicInfo = { ai_enabled: boolean; ai_routing_enabled: boolean; model_version: string | null; pilot: boolean; pilot_notice: string | null; consented: boolean; consent_version_required: string | null };
export type AiSettings = { ai_enabled: boolean; ai_routing_enabled: boolean; ai_pending_minutes: number; max_resubmissions: number; exploration: number; min_feedback_events: number; min_verified_labels: number };
export type AiEngine = { engine: { model_version: string; freeze_hash: string; embedder: { kind: string }; explainer: boolean; thresholds: Record<string, number>; uptime_s: number };
  worker: { running?: boolean; cycles?: number; triaged?: number; failed?: number; swept?: number; bandit?: number; last_error?: string | null; model_ok?: boolean | null; model_reason?: string | null; note?: string | null } };
export type AiLearning = { new_feedback_events: number; new_verified_labels: number; cumulative_requests: number; min_feedback_events: number; min_verified_labels: number; update_cycle_allowed: boolean; note?: string };
export type AiFairnessRow = { family: string; metric: string; grp: string; n: number; events: number; rate: number | null; ci_low: number | null; ci_high: number | null; suppressed: boolean; eligible_groups: number; gap: number | null; status: 'ok' | 'alert' | 'insufficient_data' };
export type AiModelVersion = { id: string; version_label: string; freeze_hash: string | null; status: 'candidate' | 'active' | 'retired' | 'rolled_back' | 'rejected'; is_pilot_synthetic: boolean; notes: string | null; created_at: string; approved_by_name: string | null; approved_at: string | null; approval_reasoning: string | null; release_checks: Record<string, boolean> };

/* ---------------------------------------------------------------- transport */
async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  if (!API_URL) throw new Error('The AI backend is not configured (EXPO_PUBLIC_EQUIAI_API_URL).');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);
  const token = data.session?.access_token;
  if (!token) throw new Error('Please sign in first.');
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the EquiAI backend. Check that it is running and that EXPO_PUBLIC_EQUIAI_API_URL is correct.');
  }
  const payload: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = payload?.detail;
    const msg = typeof d === 'string' ? d
      : Array.isArray(d) ? d.map((x: any) => (x?.msg ? `${Array.isArray(x.loc) ? x.loc.filter((k: any) => k !== 'body').join('.') : ''}${Array.isArray(x.loc) && x.loc.length > 1 ? ': ' : ''}${x.msg}` : '')).filter(Boolean).join('; ') : '';
    throw new Error(msg || `EquiAI backend returned HTTP ${res.status}`);
  }
  return payload as T;
}

function clean(...fields: { label: string; value: string | null | undefined }[]) {
  const r = moderateFields(fields);
  if (!r.ok) throw new Error(moderationErrorMessage(r));
}

/* ---------------------------------------------------------------- calls */
export const ai = {
  publicInfo: () => call<AiPublicInfo>('GET', '/ai/public-info'),
  request: (id: string) => call<AiRequestView>('GET', `/requests/${id}/ai`),
  triageNow: (id: string) => call<{ outcome: string }>('POST', `/requests/${id}/triage`),
  resubmit: (id: string, a: { title: string; description: string; proposed?: string | null }) => {
    clean({ label: 'Title', value: a.title }, { label: 'Description', value: a.description }, { label: 'Proposed text', value: a.proposed });
    return call('POST', `/requests/${id}/resubmit`, { title: a.title, description: a.description, proposed: a.proposed ?? null });
  },
  suggestionResponse: (id: string, action: 'accepted' | 'ignored' | 'replaced' | 'removed', finalTags: string[]) =>
    call<{ action: string; reward: number }>('POST', `/requests/${id}/suggestion-response`, { action, final_tags: finalTags }),
  rateExplanation: (id: string, rating: 'helpful' | 'no_rating' | 'not_helpful') => call<{ rating: string; reward: number }>('POST', `/requests/${id}/transparency-rating`, { rating }),
  consent: (version: string, accept: boolean) => call('POST', '/consent', { version, accept }),

  // System Admin review
  passPolicy: (id: string, a: { newTitle?: string | null; newDescription?: string | null; newProposed?: string | null; flagReason?: string | null }) => {
    clean({ label: 'Concern', value: a.flagReason }, { label: 'Title', value: a.newTitle }, { label: 'Description', value: a.newDescription }, { label: 'Proposed text', value: a.newProposed });
    return call('POST', `/requests/${id}/admin/pass-policy`, { new_title: a.newTitle ?? null, new_description: a.newDescription ?? null, new_proposed: a.newProposed ?? null, flag_reason: a.flagReason ?? null });
  },
  resolveAmbiguous: (id: string, resolution: 'Policy' | 'Non-policy', reasoning: string, ambiguousReason?: string | null) => {
    clean({ label: 'Reasoning', value: reasoning });
    return call('POST', `/requests/${id}/admin/resolve-ambiguous`, { resolution, reasoning, ambiguous_reason: ambiguousReason ?? null });
  },
  retry: (id: string) => call('POST', `/requests/${id}/admin/ai-retry`),

  // System Admin AI console
  engine: () => call<AiEngine>('GET', '/admin/ai/engine'),
  settings: () => call<AiSettings>('GET', '/admin/ai/settings'),
  setMode: (enabled: boolean, routing: boolean) => call<{ ai_enabled: boolean; ai_routing_enabled: boolean }>('POST', '/admin/ai/mode', { enabled, routing }),
  learning: () => call<AiLearning>('GET', '/admin/ai/learning-status'),
  fairness: () => call<AiFairnessRow[]>('GET', '/admin/ai/fairness'),
  models: () => call<AiModelVersion[]>('GET', '/admin/ai/models'),
  approveModel: (id: string, reasoning: string) => { clean({ label: 'Reasoning', value: reasoning }); return call('POST', `/admin/ai/models/${id}/approve`, { reasoning }); },
  rejectModel: (id: string, reasoning: string) => { clean({ label: 'Reasoning', value: reasoning }); return call('POST', `/admin/ai/models/${id}/reject`, { reasoning }); },
  rollback: (reasoning: string) => { clean({ label: 'Reasoning', value: reasoning }); return call('POST', '/admin/ai/rollback', { reasoning }); },
};

/** Diagnostic run of the models on any text (System Admin only; nothing is stored). Kept for compatibility with the phase-1 helper. */
export async function analyzeEquiAI(input: { title: string; description: string; withBandit?: boolean; topk?: number }) {
  return call<any>('POST', '/analyze', { title: input.title, description: input.description, with_bandit: input.withBandit ?? false, topk: input.topk ?? 5 });
}
