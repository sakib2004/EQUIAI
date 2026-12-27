import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Field, Muted, Row, Serif, T, TagButtons, TextArea } from '../../components/Ui';
import { api, Req } from '../../lib/api';
import { ai, aiConfigured } from '../../lib/ai';
import { confirmAsync, useApp, useAsync } from '../../lib/ctx';
import { moderateFields, moderationErrorMessage } from '../../lib/moderation';

const AMBIGUOUS_REASONS = ['individual_with_policy_implication', 'mixed_issues', 'rule_vs_service'];
const label = (x: string) => x.replace(/_/g, ' ');

/** Shows the right review form to the System Admin; nothing for anyone else. */
export function AdminReviewPanel({ r }: { r: Req }) {
  const { role } = useApp();
  if (role !== 'admin') return null;
  if (r.status === 'ambiguous_review') return <AmbiguousDecision r={r} />;
  if (r.status === 'scope_review') return <PolicyReview r={r} />;
  return null;
}

function useRouting() {
  const st = useAsync(async () => (aiConfigured() ? await ai.publicInfo().catch(() => null) : null), []);
  return !!st.data?.ai_routing_enabled;
}

/* ---------------------------------------------------------------- policy review: grammar and spelling only, may flag a concern, then voting */
function PolicyReview({ r }: { r: Req }) {
  const { toast, refresh } = useApp();
  const routing = useRouting();
  const [title, setTitle] = useState(r.title);
  const [desc, setDesc] = useState(r.description || '');
  const [proposed, setProposed] = useState(r.proposed_text || '');
  const [flag, setFlag] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const aiConfirmedPolicy = r.ai_status === 'ok' && r.ai_route === 'policy';
  const canDecline = !(routing && aiConfirmedPolicy);                  // in routing mode the AI's Policy label cannot be overturned here; raise a concern instead

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setErr('');
    try { await fn(); toast(ok); refresh(); } catch (e) { setErr(e instanceof Error ? e.message : 'Action failed'); } finally { setBusy(false); }
  };
  const approve = () => {
    const changed = { t: title.trim() !== r.title, d: desc.trim() !== (r.description || '').trim(), p: proposed.trim() !== (r.proposed_text || '').trim() };
    const edits = changed.t || changed.d || changed.p;
    if (!edits && !flag.trim()) return run(() => api.passScope(r.id), 'Voting opened');                        // exactly the original action; no backend needed
    if (!aiConfigured()) { setErr('Spelling edits and concerns need the AI backend, which is not configured in this build.'); return; }
    const mod = moderateFields([{ label: 'Concern', value: flag }]);
    if (!mod.ok) { setErr(moderationErrorMessage(mod)); return; }
    return run(() => ai.passPolicy(r.id, { newTitle: changed.t ? title.trim() : null, newDescription: changed.d ? desc.trim() : null, newProposed: changed.p ? proposed.trim() : null, flagReason: flag.trim() || null }),
      'Voting opened');
  };
  const decline = () => {
    if (!reason.trim()) { setErr('A reason is required to decline.'); return; }
    confirmAsync('Decline this request?', () => run(() => api.reviewScope(r.id, false, reason), 'Request declined'));
  };

  return (
    <Card style={{ marginBottom: 20 }}>
      <Serif size={18} style={{ marginBottom: 8 }}>Policy review</Serif>
      <Muted size={12} lh={17} style={{ marginBottom: 12 }}>
        Check the request targets one policy and a single change.
        {aiConfirmedPolicy && routing ? ' The AI classified it as a policy request; you may correct spelling and grammar and raise a concern, but not rewrite it. The AI is not run again after an edit.' : ' You may correct spelling and grammar; the original text is kept for the author.'}
        {' '}A concern never blocks voting, voters do not see it, and the author is told.
      </Muted>
      <Muted size={12}>Title</Muted><Field value={title} onChangeText={setTitle} />
      <Muted size={12} style={{ marginTop: 6 }}>Description</Muted><TextArea value={desc} onChangeText={setDesc} />
      {r.proposed_text ? <><Muted size={12} style={{ marginTop: 6 }}>Proposed wording</Muted><TextArea value={proposed} onChangeText={setProposed} /></> : null}
      <Muted size={12} style={{ marginTop: 6 }}>Concern for the author (optional)</Muted>
      <TextArea placeholder="e.g. The wording may overlap an existing rule." value={flag} onChangeText={setFlag} enableGrammar={false} />
      {err ? <T size={12} color="#B3261E" style={{ marginTop: 6 }}>{err}</T> : null}
      <Btn block disabled={busy} title="Approve & open voting" style={{ marginTop: 10 }}
        onPress={() => confirmAsync('Open voting for this request?', () => { void approve(); }, 'Approve')} />
      {canDecline ? (
        <View style={{ marginTop: 14 }}>
          <TextArea placeholder="Reason for declining (required to decline)" value={reason} onChangeText={setReason} enableGrammar={false} />
          <Btn block variant="red" disabled={busy} title="Decline with a reason" style={{ marginTop: 8 }} onPress={decline} />
        </View>
      ) : null}
    </Card>
  );
}

/* ---------------------------------------------------------------- Ambiguous: the System Admin decides Policy or Non-policy with written reasoning */
function AmbiguousDecision({ r }: { r: Req }) {
  const { toast, refresh } = useApp();
  const [reasoning, setReasoning] = useState('');
  const [kind, setKind] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const decide = (resolution: 'Policy' | 'Non-policy') => {
    if (reasoning.trim().length < 10) { setErr('Written reasoning is required (at least 10 characters).'); return; }
    confirmAsync(`Resolve this request as ${resolution}?`, async () => {
      setBusy(true); setErr('');
      try { await ai.resolveAmbiguous(r.id, resolution, reasoning.trim(), kind[0] || null); toast(resolution === 'Policy' ? 'Voting opened' : 'Request stopped; the author was told'); refresh(); }
      catch (e) { setErr(e instanceof Error ? e.message : 'Action failed'); } finally { setBusy(false); }
    });
  };
  return (
    <Card tone="amber" style={{ marginBottom: 20 }}>
      <Serif size={18} style={{ marginBottom: 8 }}>Decide: is this a policy request?</Serif>
      <Muted size={12} lh={17} style={{ marginBottom: 10 }}>The AI could not tell. Your decision and reasoning are logged. Policy opens voting; Non-policy stops the request and the author may edit and resubmit.</Muted>
      <Muted size={12}>What made it unclear (optional)</Muted>
      <TagButtons options={AMBIGUOUS_REASONS.map(label)} selected={kind.map(label)} onToggle={(t) => { const k = AMBIGUOUS_REASONS.find((x) => label(x) === t) || t; setKind(kind[0] === k ? [] : [k]); }} />
      <TextArea placeholder="Your reasoning (required)" value={reasoning} onChangeText={setReasoning} />
      {err ? <T size={12} color="#B3261E" style={{ marginTop: 6 }}>{err}</T> : null}
      <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <Btn disabled={busy} title="Resolve as Policy" onPress={() => decide('Policy')} />
        <Btn variant="outline" disabled={busy} title="Resolve as Non-policy" onPress={() => decide('Non-policy')} />
      </Row>
    </Card>
  );
}
