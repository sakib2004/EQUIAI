import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import type { ChipTone } from '../components/Ui';
import type { Role, Status } from './api';
import { confirmDialog } from './confirm';

export type AppCtx = {
  role: Role;
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  go: (name: string, params?: any) => void;
  goBack: () => void;
  goHome: () => void;
  params: any;
  toast: (m: string, tone?: 'info' | 'success' | 'error') => void;
  signOut: () => void;
  wide: boolean;
  mid: boolean;
  tick: number;
  refresh: () => void;
  refreshProfile: () => Promise<void>;
};
export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);

export type AsyncState<T> = { data?: T; error?: string; loading: boolean };
export function useAsync<T>(fn: () => Promise<T>, deps: any[]): AsyncState<T> {
  const [s, set] = useState<AsyncState<T>>({ loading: true });
  useEffect(() => {
    let alive = true;
    set((p) => ({ ...p, loading: true, error: undefined }));
    fn().then((d) => alive && set({ data: d, loading: false })).catch((e) => alive && set({ error: e?.message ?? String(e), loading: false }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}

export function confirmAsync(msg: string, ok: () => void, title = 'Please confirm') {
  void confirmDialog(msg, title).then((yes) => { if (yes) ok(); });
}

export async function askConfirm(msg: string, title = 'Please confirm'): Promise<boolean> {
  return confirmDialog(msg, title);
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n: number) => String(n).padStart(2, '0');
export const fmtDay = (iso?: string | null) => { if (!iso) return '—'; const d = new Date(iso); return `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${p2(d.getDate())}, ${d.getFullYear()}`; };
export const fmt = (iso?: string | null) => { if (!iso) return '—'; const d = new Date(iso); return `${fmtDay(iso)} · ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const AI_TAG_NAMES: Record<string, string> = {};
export const setAiTagNames = (rows: { tag_id: string; tag_name: string }[]) => { rows.forEach((x) => { AI_TAG_NAMES[x.tag_id] = x.tag_name; }); };
export const tagLabel = (t: string) => AI_TAG_NAMES[t] ?? t.replace(/_/g, ' ');
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const ROLE_LABEL: Record<Role, string> = { student: 'Student', faculty: 'Faculty', executive: 'Executive', admin: 'Admin' };

export const STATUS: Record<Status, { label: string; tone: ChipTone }> = {
  ai_pending: { label: 'AI check', tone: 'neutral' },
  not_policy: { label: 'Not a policy request', tone: 'coral' },
  ambiguous_review: { label: 'Admin to decide', tone: 'amber' },
  scope_review: { label: 'Scope review', tone: 'amber' },
  voting: { label: 'In voting', tone: 'neutral' },
  threshold_met: { label: 'Threshold met', tone: 'green' },
  exec_review: { label: 'Exec review', tone: 'amber' },
  ready_to_publish: { label: 'Ready to publish', tone: 'green' },
  live: { label: 'Live', tone: 'green' },
  declined: { label: 'Declined', tone: 'coral' },
  closed: { label: 'Closed', tone: 'neutral' },
};

export const ACTION_TEXT: Record<string, string> = {
  submitted: 'Request submitted',
  scope_passed: 'Scope approved · Voting opened',
  scope_declined: 'Declined at scope review',
  vote_cast: 'Vote recorded',
  threshold_met: 'Support threshold reached',
  admin_approved: 'Admin approved · Sent to Executive Committee',
  admin_declined: 'Declined by Admin',
  exec_approved: 'Executive Committee approved',
  exec_declined: 'Declined by Executive Committee',
  published: 'Policy version published',
  closed: 'Voting closed',
  ai_triage: 'AI check completed',
  ai_failed: 'AI check unavailable · manual review',
  ai_retry: 'AI check re-run requested',
  ai_skipped: 'AI check skipped · manual review',
  resubmitted: 'Edited and resubmitted by the author',
  ambiguous_resolved: 'Admin decided whether this is a policy request',
  tag_suggestion_response: 'Author responded to the tag suggestion',
  explanation_rating: 'Author rated the explanation',
};
