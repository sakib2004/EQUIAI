import { supabase } from './supabase';
import { moderateFields, moderateText, moderationErrorMessage } from './moderation';

export type Role = 'student' | 'faculty' | 'executive' | 'admin';
export type AuthorFeedbackRow = {
  id: string;
  response_id: string;
  aspect: string;
  action: string;
  reward: number;
  note: string | null;
  created_at: string;
};
export type AuthorFeedbackSummary = { total_reward: number; feedback_count: number; avg_reward: number };
export type ProfileRow = { id: string; email: string | null; full_name: string | null; role: Role; requested_role: Role | null; must_change_password?: boolean | null; verified_at?: string | null; created_at: string | null };
export type Status = 'ai_pending' | 'not_policy' | 'ambiguous_review' | 'scope_review' | 'voting' | 'threshold_met' | 'exec_review' | 'ready_to_publish' | 'live' | 'declined' | 'closed';

export type Policy = { id: string; code: string; name: string; source_doc: string | null; section: string | null; body: string; current_version: number; updated_at: string };
export type Version = { id: string; policy_id: string; version: number; body: string; change_summary: string | null; effective_at: string; notified_count: number; created_at: string };
export type Req = {
  id: string; policy_id: string; title: string; description: string | null; proposed_text: string | null;
  initiator_id: string; initiator_name: string | null; initiator_role: Role; initiator_kind: 'student' | 'executive_body_or_faculty';
  status: Status; created_at: string; scope_reviewed_by_name: string | null; scope_reviewed_at: string | null;
  voting_opens_at: string | null; voting_closes_at: string | null; threshold_met_at: string | null;
  admin_decided_by_name: string | null; admin_decided_at: string | null; admin_note: string | null;
  exec_decided_by_name: string | null; exec_decided_at: string | null; exec_decision: string | null; exec_minutes: string | null; exec_meeting_at: string | null;
  decline_reason: string | null; declined_stage: 'scope' | 'admin' | 'exec' | null; declined_by_name: string | null; declined_at: string | null;
  published_version: number | null; effective_at: string | null;
  policies?: { code: string; name: string } | null;
  // AI triage (migrations 007-009); absent on requests created before the AI backend existed
  ai_status?: 'pending' | 'ok' | 'failed' | 'skipped'; ai_route?: 'policy' | 'non_policy' | 'ambiguous' | null; ai_category?: string | null;
  non_policy_reason?: string | null; ambiguous_resolution?: 'Policy' | 'Non-policy' | null; text_edited_by_admin?: boolean;
};
export type Notice = { id: string; request_id: string; kind: string; message: string; created_at: string };
export type Revision = { id: string; revision: number; kind: 'initial' | 'author_resubmit' | 'admin_grammar'; title: string; description: string | null; proposed_text: string | null; edited_by_name: string | null; created_at: string };
export type Category = { category_id: string; name: string };
export type AiTag = { tag_id: string; tag_name: string; category_id: string };
export type Question = { id: string; request_id: string; position: number; question: string };
export type MyResponse = { id: string; question_id: string; request_id: string; stance: 'yes' | 'no'; tags: string[]; reasoning: string | null };
export type Group = { required: boolean; weight?: number; yes?: number; responders?: number; size?: number; participation?: number; floor_met?: boolean; share?: number; points?: number; counted?: number };
export type Tally = { kind: 'student' | 'executive_body_or_faculty'; weighted_pct: number; threshold_pct: number; floor_pct: number; all_groups_floor_met: boolean; threshold_met: boolean; groups: { executive: Group; faculty: Group; student: Group } };
export type TimelineRow = { at: string; actor_name: string | null; actor_role: string | null; action: string; detail: Record<string, any> };
export type AnonResponse = { id: string; role: Role; stance: 'yes' | 'no'; tags: string[]; reasoning: string | null; created_at: string; method: string | null; model_version: string | null; phrase_scores: { phrase: string; score: number }[] | null };
export type Insights = { student_yes: number; student_n: number; no_total: number; no_tag: string | null; no_tag_n: number | null; fac_n: number; fac_tag: string | null; fac_tag_n: number | null };

export const TAG_VOCAB = ['cost', 'fairness', 'feasibility', 'academic_integrity', 'student_wellbeing', 'flexibility', 'workload', 'enforcement', 'clarity', 'safety'];

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

function assertClean(...fields: { label: string; value: string | null | undefined }[]) {
  const r = moderateFields(fields);
  if (!r.ok) throw new Error(moderationErrorMessage(r));
}

async function rpc<T = any>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const r = await supabase.rpc(fn, args);
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export const api = {
  policies: async () => must(await supabase.from('policies').select('*').order('code')) as Policy[],
  policy: async (id: string) => must(await supabase.from('policies').select('*').eq('id', id).single()) as Policy,
  versions: async (policyId: string) => must(await supabase.from('policy_versions').select('*').eq('policy_id', policyId).order('version', { ascending: false })) as Version[],
  requests: async () => must(await supabase.from('requests').select('*, policies(code,name)').order('created_at', { ascending: false })) as Req[],
  request: async (id: string) => must(await supabase.from('requests').select('*, policies(code,name)').eq('id', id).single()) as Req,
  questions: async (requestId: string) => must(await supabase.from('request_questions').select('*').eq('request_id', requestId).order('position')) as Question[],
  myResponses: async () => must(await supabase.from('responses').select('id, question_id, request_id, stance, tags, reasoning')) as MyResponse[],
  tally: (id: string) => rpc<Tally>('request_tally', { p_request: id }),
  timeline: (id: string) => rpc<TimelineRow[]>('get_timeline', { p_request: id }),
  responses: (id: string) => rpc<AnonResponse[]>('request_responses', { p_request: id }),
  insights: (id: string) => rpc<Insights>('request_insights', { p_request: id }),
  closeExpired: () => rpc('close_expired_votes'),
  notices: async (requestId: string) => must(await supabase.from('request_notices').select('*').eq('request_id', requestId).order('created_at', { ascending: false })) as Notice[],
  revisions: async (requestId: string) => must(await supabase.from('request_revisions').select('*').eq('request_id', requestId).order('revision')) as Revision[],
  categories: async () => must(await supabase.from('policy_categories').select('*').order('category_id')) as Category[],
  allAiTags: async () => must(await supabase.from('tag_vocabulary').select('tag_id, tag_name')) as { tag_id: string; tag_name: string }[],
  aiTags: async (categoryId: string) => must(await supabase.from('tag_vocabulary').select('*').eq('category_id', categoryId).eq('active', true).order('tag_id')) as AiTag[],
  /** Pass scope review exactly as the original app did (no backend needed). */
  passScope: (id: string) => rpc('review_scope', { p_request: id, p_pass: true, p_reason: '' }),

  createRequest: (a: { policy: string; title: string; description: string; proposed: string; question: string; stance: 'yes' | 'no' | null; tags: string[]; reasoning: string }) => {
    assertClean(
      { label: 'Title', value: a.title },
      { label: 'Description', value: a.description },
      { label: 'Proposed text', value: a.proposed },
      { label: 'Question', value: a.question },
      { label: 'Reasoning', value: a.reasoning },
    );
    return rpc<string>('create_request', { p_policy: a.policy, p_title: a.title, p_description: a.description, p_proposed: a.proposed, p_question: a.question, p_stance: a.stance, p_tags: a.tags, p_reasoning: a.reasoning });
  },
  reviewScope: (id: string, pass: boolean, reason: string) => {
    if (!pass) assertClean({ label: 'Decline reason', value: reason });
    return rpc('review_scope', { p_request: id, p_pass: pass, p_reason: reason });
  },
  castVote: (q: string, stance: 'yes' | 'no', tags: string[], reasoning: string) => {
    assertClean({ label: 'Reasoning', value: reasoning });
    return rpc('cast_vote', { p_question: q, p_stance: stance, p_tags: tags, p_reasoning: reasoning });
  },
  adminDecide: (id: string, approve: boolean, note: string) => {
    assertClean({ label: 'Note', value: note });
    return rpc('admin_decide', { p_request: id, p_approve: approve, p_note: note });
  },
  execDecide: (id: string, approve: boolean, minutes: string, meeting: string | null) => {
    assertClean({ label: 'Meeting minutes', value: minutes });
    return rpc('exec_decide', { p_request: id, p_approve: approve, p_minutes: minutes, p_meeting: meeting });
  },
  execRevert: (id: string, comment: string) => {
    assertClean({ label: 'Comment', value: comment });
    return rpc('exec_revert', { p_request: id, p_comment: comment });
  },
  publish: (id: string, effective: string | null) => rpc<number>('publish_request', { p_request: id, p_effective: effective }),
  setRole: (email: string, role: Role) => rpc('admin_set_role', { target_email: email, new_role: role }),
  profiles: async () => {
    // Prefer direct table read; fall back to RPC if RLS/columns need the admin helper
    const r = await supabase.from('profiles').select('id, email, full_name, role, requested_role, must_change_password, verified_at, created_at').order('created_at', { ascending: false });
    if (!r.error && r.data) return r.data as ProfileRow[];
    const rpcRes = await supabase.rpc('admin_pending_role_requests');
    if (rpcRes.error) throw new Error(r.error?.message || rpcRes.error.message);
    return (rpcRes.data || []).map((p: any) => ({
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      role: p.role,
      requested_role: p.requested_role,
      must_change_password: null,
      verified_at: null,
      created_at: p.created_at,
    })) as ProfileRow[];
  },
  submitAuthorFeedback: (a: { request: string; response: string; aspect: string; action: string; note?: string }) => {
    assertClean({ label: 'Note', value: a.note });
    return rpc<number>('submit_author_feedback', { p_request: a.request, p_response: a.response, p_aspect: a.aspect, p_action: a.action, p_note: a.note ?? null });
  },
  listAuthorFeedback: (id: string) => rpc<AuthorFeedbackRow[]>('list_author_feedback', { p_request: id }),
  authorFeedbackSummary: (id: string) => rpc<AuthorFeedbackSummary>('author_feedback_summary', { p_request: id }),
  pendingRoleRequests: async () => {
    const r = await supabase.rpc('admin_pending_role_requests');
    if (r.error) {
      // Fallback: filter client-side from profiles
      const all = await api.profiles();
      return all.filter((p) => p.requested_role && p.requested_role !== 'student' && p.role !== p.requested_role);
    }
    return (r.data || []).map((p: any) => ({
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      role: (p.role || 'student') as Role,
      requested_role: p.requested_role,
      must_change_password: null,
      verified_at: null,
      created_at: p.created_at,
    })) as ProfileRow[];
  },
  clearMustChangePassword: () => rpc('clear_must_change_password'),

  /** Pick one policy the current user has not answered yet (random). */
  nextUnansweredPolicy: () => rpc<Policy | null>('next_unanswered_policy'),

  /** Record whether the user knows a policy. Upserts so re-answer is allowed. */
  recordPolicyAwareness: (policyId: string, knows: boolean) =>
    rpc<void>('record_policy_awareness', { p_policy: policyId, p_knows: knows }),
};


