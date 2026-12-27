import React, { useState } from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { colors, radius } from '../../theme/theme';
import { Btn, Card, Chip, Field, LogoDots, Muted, Row, Serif, Split, StanceButtons, StepDots, T, TagButtons, TextArea } from '../../components/Ui';
import { Empty, Guard } from '../../components/States';
import { api, Req, TAG_VOCAB } from '../../lib/api';
import { moderateFields, moderationErrorMessage } from '../../lib/moderation';
import { AdminReviewPanel } from '../ai/AdminReviewPanel';
import { AiPanel, NoticesCard } from '../ai/AiPanel';
import { ACTION_TEXT, confirmAsync, fmt, fmtDay, STATUS, tagLabel, useApp, useAsync } from '../../lib/ctx';

/* ---------- list ---------- */
const STATUS_ICON: Record<string, string> = {
  ai_pending: '◌', not_policy: '×', ambiguous_review: '?', voting: '◎', scope_review: '◌', threshold_met: '↑', exec_review: '✓', ready_to_publish: '✓', live: '✓', declined: '×', closed: '–',
};
const STATUS_BG: Record<string, string> = {
  ai_pending: colors.track, not_policy: colors.coralSoft, ambiguous_review: colors.amberSoft, voting: colors.amberSoft, scope_review: colors.track, threshold_met: colors.greenSoft, exec_review: colors.greenSoft,
  ready_to_publish: colors.greenSoft, live: colors.greenSoft, declined: colors.coralSoft, closed: colors.track,
};
type ReqFilter = 'all' | 'active' | 'progress' | 'live' | 'declined' | 'mine' | 'action';

function statusGroup(s: string): 'active' | 'progress' | 'live' | 'declined' {
  if (s === 'voting') return 'active';
  if (s === 'live') return 'live';
  if (s === 'declined' || s === 'closed' || s === 'not_policy') return 'declined';
  return 'progress';
}

export function RequestsList() {
  const { go, mid, tick, role, userId, params } = useApp();
  const raw = params?.filter as string | undefined;
  const [filter, setFilter] = useState<ReqFilter>((raw === 'voting' ? 'active' : raw === 'action' || raw === 'mine' || raw === 'all' || raw === 'active' || raw === 'progress' || raw === 'live' || raw === 'declined' ? raw : 'all') as ReqFilter);
  const st = useAsync(async () => { await api.closeExpired(); return api.requests(); }, [tick]);
  const needsMe = (r: Req) => (role === 'admin' && ['scope_review', 'ambiguous_review', 'threshold_met', 'ready_to_publish'].includes(r.status)) || (role === 'executive' && r.status === 'exec_review') || (r.status === 'not_policy' && r.initiator_id === userId);
  const chips: [ReqFilter, string][] = [
    ['all', 'All'],
    ['active', '● Active'],
    ['progress', '◌ In progress'],
    ['live', '✓ Live'],
    ['declined', '× Declined'],
    ['mine', 'Mine'],
    ...(role === 'admin' || role === 'executive' ? [['action', 'Needs my action'] as [ReqFilter, string]] : []),
  ];

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <View><T size={13} color={colors.muted} style={{ marginBottom: 2 }}>Track</T><Serif size={mid ? 30 : 26}>Modification requests</Serif></View>
        <Btn sm title="+ New request" onPress={() => go('new')} />
      </View>
      <View style={{ flexDirection: 'row', backgroundColor: colors.track, borderRadius: 999, padding: 3, alignSelf: 'flex-start', marginBottom: 16, flexWrap: 'wrap' }}>
        {chips.map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setFilter(k)} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: filter === k ? colors.ink : 'transparent' }}>
            <T size={13} w="semi" color={filter === k ? '#fff' : colors.muted}>{l}</T>
          </TouchableOpacity>
        ))}
      </View>
      <Guard s={st}>{(all) => {
        const filtered = all.filter((r) => {
          if (filter === 'all') return true;
          if (filter === 'mine') return r.initiator_id === userId;
          if (filter === 'action') return needsMe(r);
          if (filter === 'active') return statusGroup(r.status) === 'active';
          if (filter === 'progress') return statusGroup(r.status) === 'progress';
          if (filter === 'live') return statusGroup(r.status) === 'live';
          if (filter === 'declined') return statusGroup(r.status) === 'declined';
          return true;
        });
        const nextVote = all.find((r) => r.status === 'voting');
        const groups: { key: 'active' | 'progress' | 'live' | 'declined'; title: string; sub: string }[] = [
          { key: 'active', title: 'Active · Voting', sub: 'Open ballots. Percentages update as people respond.' },
          { key: 'progress', title: 'In progress', sub: 'Threshold, admin review, or Executive Committee.' },
          { key: 'live', title: 'Live', sub: 'Published and in force.' },
          { key: 'declined', title: 'Declined or not a policy request', sub: 'Closed without policy change. You can revise and resubmit.' },
        ];
        if (!all.length) return <Empty title="No requests yet" text="Requests you create or follow will appear here." action={<Btn sm title="Create a new request" onPress={() => go('new')} />} />;
        return (
          <View>
            {nextVote && (filter === 'all' || filter === 'active') ? (
              <View style={{ backgroundColor: colors.amberSoft, borderWidth: 1, borderColor: colors.amberBorder, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 18, flexDirection: mid ? 'row' : 'column', justifyContent: 'space-between', alignItems: mid ? 'center' : 'flex-start', gap: 12, marginBottom: 18 }}>
                <View style={{ flex: 1 }}>
                  <Row style={{ gap: 5, marginBottom: 3 }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.yellow }} /><T size={11} w="semi" color={colors.amber}>Next vote</T></Row>
                  <T size={14} w="semi" lh={20}>{nextVote.policies?.code ? `${nextVote.policies.code} · ` : ''}{nextVote.title}{nextVote.voting_closes_at ? ` · closes ${fmtDay(nextVote.voting_closes_at)}` : ''}</T>
                  <Row style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <Chip tone="amber">◎ Voting</Chip>
                    <T size={12} color={colors.muted}>Open now — cast or review before it closes</T>
                  </Row>
                </View>
                <Btn sm title="Open vote" onPress={() => go('vote', { id: nextVote.id })} />
              </View>
            ) : null}

            {groups.map((g) => {
              const rows = filtered.filter((r) => statusGroup(r.status) === g.key);
              if (!rows.length) return null;
              return (
                <View key={g.key} style={{ marginBottom: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8, gap: 12 }}>
                    <Serif size={18}>{g.title}</Serif>
                    <Muted size={11} style={{ flex: 1, textAlign: 'right' }}>{g.sub}</Muted>
                  </View>
                  <Card>
                    {rows.map((r, i) => {
                      const s = STATUS[r.status];
                      const last = r.status === 'live' ? `Live since ${fmt(r.effective_at)} (v${r.published_version})`
                        : r.status === 'declined' ? `Declined: ${fmt(r.declined_at)}`
                        : r.status === 'voting' ? `Voting opened: ${fmt(r.voting_opens_at)} · Closes ${fmtDay(r.voting_closes_at)}`
                        : r.status === 'threshold_met' ? `Threshold met · ${fmt(r.threshold_met_at)}`
                        : r.status === 'not_policy' ? 'Not sent to voting — the author can edit and resubmit'
                        : r.status === 'ai_pending' ? 'AI check in progress'
                        : r.status === 'ambiguous_review' ? 'Waiting for the System Admin to decide'
                        : `Last status: ${s.label}`;
                      const icon = STATUS_ICON[r.status] || '•';
                      const bg = STATUS_BG[r.status] || colors.track;
                      return (
                        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                            <T size={16}>{icon}</T>
                          </View>
                          <View style={{ flex: 1, minWidth: 140 }}>
                            <T w="semi">{r.policies?.code ? `${r.policies.code} · ` : ''}{r.title}</T>
                            <T size={12} color={colors.muted}>{r.initiator_kind === 'student' ? 'Student' : r.initiator_role === 'executive' ? 'Executive' : 'Faculty/Admin'}-initiated · Requested: {fmt(r.created_at)}</T>
                            <T size={12} color={colors.muted}>{last}</T>
                            <Row style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                              <Chip tone={s.tone}>● {r.status === 'live' ? `Live (v${r.published_version})` : s.label}</Chip>
                            </Row>
                          </View>
                          <Btn sm variant="outline" title="View it" onPress={() => go('request', { id: r.id })} />
                        </View>
                      );
                    })}
                  </Card>
                </View>
              );
            })}
            {!filtered.length ? <Empty title="Nothing in this view" text="Try another status filter or create a new request." action={<Btn sm title="+ New request" onPress={() => go('new')} />} /> : null}
          </View>
        );
      }}</Guard>
    </View>
  );
}

/* ---------- detail ---------- */
export function RequestDetail() {
  const { params, go, mid, tick, role, userId, toast, refresh } = useApp();
  const [eff, setEff] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const st = useAsync(async () => {
    const [r, q, tl, mine] = await Promise.all([api.request(params.id), api.questions(params.id), api.timeline(params.id), api.myResponses()]);
    return { r, q, tl, mine: mine.filter((m) => m.request_id === params.id) };
  }, [params.id, tick]);
  const act = async (fn: () => Promise<any>, ok: string, then?: () => void) => {
    setBusy(true);
    try { await fn(); toast(ok); refresh(); then?.(); } catch (e) { toast(e instanceof Error ? e.message : 'Action failed'); } finally { setBusy(false); }
  };
  return (
    <Guard s={st}>{({ r, q, tl, mine }) => {
      const s = STATUS[r.status];
      const mineByQ = new Map(mine.map((m) => [m.question_id, m]));
      return (
        <View>
          {r.status === 'declined' ? (
            <Card tone="coral" style={{ marginBottom: 20 }}>
              <Row style={{ gap: 12, alignItems: 'flex-start' }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' }}><T size={22} color="#fff">×</T></View>
                <View style={{ flex: 1 }}>
                  <Chip tone="coral" style={{ marginBottom: 6 }}>● Declined {r.declined_stage === 'scope' ? 'at scope review' : r.declined_stage === 'admin' ? 'by Admin' : 'by the Executive Committee'}</Chip>
                  <Serif size={24}>This request will not advance</Serif>
                  <Muted size={13} style={{ marginTop: 4 }}>The current policy stays unchanged.{r.initiator_id === userId ? ' You can fix and send it again.' : ''}</Muted>
                  <T size={13} lh={20} style={{ marginTop: 10 }}>“{r.decline_reason}”</T>
                  <Muted size={12} style={{ marginTop: 6 }}>{r.declined_by_name} · {fmt(r.declined_at)}</Muted>
                </View>
              </Row>
            </Card>
          ) : null}
          <Chip tone={s.tone} style={{ marginBottom: 8 }}>● {s.label} · {r.initiator_kind === 'student' ? 'Student' : 'Faculty/Executive'}-initiated</Chip>
          <Serif size={28} style={{ marginBottom: 8 }}>{r.policies?.code} · {r.title}</Serif>
          <Muted size={13} style={{ marginBottom: 16 }}>Requested: {fmt(r.created_at)} by {r.initiator_name}{r.voting_closes_at ? `  ·  Closes: ${fmt(r.voting_closes_at)}` : ''}</Muted>
          <NoticesCard r={r} />
          <AdminReviewPanel r={r} />
          <AiPanel r={r} />
          <Split wide={mid} ratio={[1.4, 0.9]} gap={20}
            a={<>
              <Card style={{ marginBottom: 16 }}>
                <Serif size={18} style={{ marginBottom: 8 }}>The proposal</Serif>
                {r.description ? <T size={13} lh={20} style={{ marginBottom: 10 }}>{r.description}</T> : null}
                {q.map((x) => <T key={x.id} size={14} w="semi" lh={20} style={{ marginBottom: 6 }}>Q{x.position}. {x.question}</T>)}
                {r.proposed_text ? <><Muted size={12} style={{ marginTop: 8, marginBottom: 4 }}>Proposed wording</Muted><T size={13} lh={20}>{r.proposed_text}</T></> : null}
              </Card>
              <Card>
                <Serif size={18} style={{ marginBottom: 16 }}>Activity timeline</Serif>
                {tl.map((e, i) => (
                  <T key={i} size={13} lh={19} style={{ marginBottom: 14 }}>
                    <T size={13} w="bold">{fmt(e.at)}</T> · {ACTION_TEXT[e.action] ?? e.action}{e.actor_name ? ` — ${e.actor_name}` : ''}{e.detail?.reason ? ` (“${e.detail.reason}”)` : ''}{e.detail?.comment ? ` (“${e.detail.comment}”)` : ''}
                  </T>
                ))}
                <T size={13} lh={19}><T size={13} w="bold">Now</T> · {s.label}</T>
              </Card>
            </>}
            b={<View style={{ width: mid ? 300 : '100%', maxWidth: '100%', minWidth: 0 }}>
              <Card style={{ marginBottom: 16 }}>
                <Serif size={16} style={{ marginBottom: 12 }}>Your answers</Serif>
                {q.map((x) => { const m = mineByQ.get(x.id); return m ? (
                  <View key={x.id} style={{ marginBottom: 8 }}>
                    <Row style={{ gap: 6, flexWrap: 'wrap' }}><Chip tone={m.stance === 'yes' ? 'green' : 'coral'}>{m.stance === 'yes' ? 'Yes' : 'No'}</Chip><T size={13} style={{ flex: 1 }}>{x.question}</T></Row>
                    <T size={12} color={colors.muted} style={{ marginTop: 4 }}>{m.tags.map(tagLabel).join(', ')}</T>
                  </View>) : <Muted key={x.id} size={13}>You have not answered Q{x.position}.</Muted>; })}
              </Card>
              <Card tone="amber" style={{ marginBottom: 16, padding: 12 }}>
                <T size={12} w="semi" color={colors.amber}>Restriction</T>
                <T size={12} color={colors.muted} style={{ marginTop: 4 }}>{r.initiator_role === 'executive' ? 'Executive-initiated — restricted materials are hidden from students.' : 'Student- and faculty-initiated — full details are visible. Executive-initiated requests hide restricted materials from students.'}</T>
              </Card>

              {r.status === 'voting' ? <>
                {role !== 'admin' && !(role === 'student' && r.initiator_kind !== 'student') ? <Btn block title={q[0] && mineByQ.get(q[0].id) ? 'Change my vote' : 'Cast your vote'} onPress={() => go('vote', { id: r.id })} style={{ marginBottom: 8 }} /> : null}
                <Btn block variant="outline" title="View live vote" onPress={() => go('standing', { id: r.id })} />
              </> : null}
              {r.status === 'threshold_met' ? (role === 'admin' ? <Btn block title="Open admin approval" onPress={() => go('approve', { id: r.id })} /> : <Btn block variant="outline" title="View vote result" onPress={() => go('standing', { id: r.id })} />) : null}
              {r.status === 'exec_review' ? <Btn block title={role === 'executive' ? 'Open committee review' : 'View committee status'} onPress={() => go('committee', { id: r.id })} /> : null}
              {r.status === 'ready_to_publish' ? (role === 'admin' ? (
                <Card><Serif size={16} style={{ marginBottom: 8 }}>Publish</Serif>
                  <Field placeholder="Effective date (YYYY-MM-DD)" value={eff} onChangeText={setEff} />
                  <Btn block disabled={busy} title="Publish new version" onPress={() => confirmAsync('Publish this change as a new policy version?', () => act(() => api.publish(r.id, new Date(eff + 'T00:01:00').toISOString()), 'Published', () => go('live', { id: r.id })))} />
                </Card>) : <Muted size={12}>Approved by the Executive Committee. Waiting for Admin to publish.</Muted>) : null}
              {r.status === 'live' ? <Btn block title="View updated policy" onPress={() => go('live', { id: r.id })} /> : null}
              {r.status === 'declined' && r.initiator_id === userId ? <Btn block title="Revise and resubmit" onPress={() => go('new', { policyId: r.policy_id, prefill: { title: r.title, description: r.description ?? '', proposed: r.proposed_text ?? '', question: q[0]?.question ?? '' } })} /> : null}
              {r.status === 'closed' ? <Muted size={12}>Voting closed without reaching the support threshold. The policy is unchanged.</Muted> : null}
              {(r.initiator_id === userId || role === 'admin') && r.status !== 'scope_review' ? (
                <Btn block variant="outline" title="Author feedback & rewards" onPress={() => go('feedback', { id: r.id })} style={{ marginTop: 8 }} />
              ) : null}
            </View>}
          />
        </View>
      );
    }}</Guard>
  );
}

/* ---------- new request wizard ---------- */
export function NewRequest() {
  const { params, go, role, toast, refresh } = useApp();
  const pre = params?.prefill || {};
  const [step, setStep] = useState(0);
  // 'new' = free-form request (no existing policy). 'modify' = change an existing policy.
  const [mode, setMode] = useState<'new' | 'modify'>(params?.policyId ? 'modify' : 'new');
  const [title, setTitle] = useState(pre.title || '');
  const [desc, setDesc] = useState(pre.description || '');
  const [proposed, setProposed] = useState(pre.proposed || '');
  const [question, setQuestion] = useState(pre.question || '');
  const [policyId, setPolicyId] = useState<string | null>(params?.policyId || null);
  const [stance, setStance] = useState<'yes' | 'no'>('yes');
  const [tags, setTags] = useState<string[]>([]);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pol = useAsync(() => api.policies(), []);
  const canVote = role !== 'admin';

  const next = () => {
    setErr('');
    if (step === 0) {
      if (!title.trim() || !desc.trim()) { setErr('Give the request a name and a short description.'); return; }
      if (mode === 'modify' && !policyId) { setErr('Choose the policy you want to modify.'); return; }
    }
    if (step === 1 && (!question.trim() || (canVote && tags.length === 0))) {
      setErr(canVote ? 'Write the yes/no question and choose at least one reason tag.' : 'Write the yes/no question.');
      return;
    }
    setStep(step + 1);
  };

  const send = async () => {
    setBusy(true); setErr('');
    try {
      const mod = moderateFields([
        { label: 'Title', value: title },
        { label: 'Description', value: desc },
        { label: 'Proposed text', value: proposed },
        { label: 'Question', value: question },
        { label: 'Reasoning', value: why },
      ]);
      if (!mod.ok) {
        setErr(moderationErrorMessage(mod));
        setBusy(false);
        return;
      }
      let policy = policyId;
      if (mode === 'new') {
        // Free-form: attach first seeded policy so FK is satisfied; admin maps at scope review.
        policy = policy || pol.data?.[0]?.id || null;
      }
      if (!policy) throw new Error(mode === 'modify' ? 'Choose a policy to modify.' : 'No policies are seeded yet. Run supabase/seed/policies.sql first.');
      const id = await api.createRequest({
        policy,
        title,
        description: desc,
        proposed,
        question,
        stance: canVote ? stance : null,
        tags: canVote ? tags : [],
        reasoning: why,
      });
      toast('Request submitted');
      refresh();
      go('request', { id });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit');
    } finally {
      setBusy(false);
    }
  };

  const chosen = pol.data?.find((p) => p.id === policyId);
  const dots = (['todo', 'todo', 'todo'] as const).map((_, i) => (i < step ? 'done' : i === step ? 'active' : 'todo')) as ('done' | 'active' | 'todo')[];

  return (
    <View style={{ minHeight: 640, backgroundColor: 'rgba(26,26,26,0.35)', padding: 12, alignItems: 'center', justifyContent: 'center', maxWidth: '100%' }}>
      <View style={{ backgroundColor: '#fff', borderRadius: radius.xl, padding: 20, width: '100%', maxWidth: 540 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <LogoDots />
          <Btn sm variant="outline" title="Close" onPress={() => go('requests')} />
        </View>
        <StepDots states={dots} />
        <Serif size={26} style={{ textAlign: 'center', marginBottom: 6 }}>
          {['Start a request', 'Tell us what you think', 'Ready to send?'][step]}
        </Serif>
        <Muted size={13} style={{ textAlign: 'center', marginBottom: 16 }}>
          {[
            'Choose new request or modify an existing policy, then describe the change.',
            'Write the yes/no question people will vote on, then give your own stance.',
            'Review and submit. Admin reviews scope before voting opens.',
          ][step]}
        </Muted>

        {step === 0 ? (
          <>
            {/* Mode toggle */}
            <View style={{ flexDirection: 'row', backgroundColor: colors.track, borderRadius: 999, padding: 3, marginBottom: 16 }}>
              <TouchableOpacity
                onPress={() => { setMode('new'); setPolicyId(null); }}
                style={{ flex: 1, paddingVertical: 10, borderRadius: 999, backgroundColor: mode === 'new' ? colors.ink : 'transparent', alignItems: 'center' }}
              >
                <T size={13} w="semi" color={mode === 'new' ? '#fff' : colors.muted}>New request</T>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMode('modify')}
                style={{ flex: 1, paddingVertical: 10, borderRadius: 999, backgroundColor: mode === 'modify' ? colors.ink : 'transparent', alignItems: 'center' }}
              >
                <T size={13} w="semi" color={mode === 'modify' ? '#fff' : colors.muted}>Modify policy</T>
              </TouchableOpacity>
            </View>

            {mode === 'modify' ? (
              <>
                <T size={14} w="semi" style={{ marginBottom: 8 }}>Which policy are you modifying?</T>
                <Guard s={pol}>{(ps) => (
                  <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                    {ps.map((o) => (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => setPolicyId(o.id)}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderWidth: 1.5,
                          borderRadius: 12,
                          paddingVertical: 12,
                          paddingHorizontal: 16,
                          marginBottom: 8,
                          borderColor: policyId === o.id ? colors.ink : colors.border,
                          backgroundColor: policyId === o.id ? colors.field : '#fff',
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <T w="semi" size={13}>{o.code} · {o.name}</T>
                          <Muted size={12}>{o.source_doc} · v{o.current_version}</Muted>
                        </View>
                        <View
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 10,
                            borderWidth: 1.5,
                            borderColor: policyId === o.id ? colors.ink : colors.border,
                            backgroundColor: policyId === o.id ? colors.ink : 'transparent',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {policyId === o.id ? <T size={10} color="#fff" lh={12}>✓</T> : null}
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}</Guard>

                <T size={14} w="semi" style={{ marginTop: 14, marginBottom: 6 }}>What change?</T>
                <Field icon="✎" placeholder="Short title of the change (e.g. Extend probation to four terms)" value={title} onChangeText={setTitle} />
                <T size={14} w="semi" style={{ marginBottom: 6 }}>Description</T>
                <View style={{ marginBottom: 12 }}>
                  <TextArea placeholder="Describe the change you want to this policy…" value={desc} onChangeText={setDesc} />
                </View>
                <View style={{ marginBottom: 4 }}>
                  <TextArea placeholder="Proposed new wording (optional)" value={proposed} onChangeText={setProposed} />
                </View>
              </>
            ) : (
              <>
                <Field icon="✎" placeholder="Request name (e.g. Disclosure format flexibility)" value={title} onChangeText={setTitle} />
                <View style={{ marginBottom: 12 }}>
                  <TextArea placeholder="What needs to change? Short description of the problem…" value={desc} onChangeText={setDesc} />
                </View>
                <View style={{ marginBottom: 12 }}>
                  <TextArea placeholder="Proposed text or outline of the new rule…" value={proposed} onChangeText={setProposed} />
                </View>
                <Card style={{ backgroundColor: colors.cream, borderStyle: 'dashed' as any }}>
                  <Muted size={12} lh={17}>
                    This creates a <T size={12} w="semi">new request</T> only. No existing policy is selected. Policy owners will map it during scope review.
                  </Muted>
                </Card>
              </>
            )}
          </>
        ) : null}

        {step === 1 ? (
          <Card>
            <Muted size={12} style={{ marginBottom: 8 }}>Question 1 of 1</Muted>
            <Field placeholder="e.g. Should probation last four terms instead of three?" value={question} onChangeText={setQuestion} />
            {canVote ? (
              <>
                <T size={14} w="semi">Your stance</T>
                <StanceButtons value={stance} onChange={setStance} />
                <T size={14} w="semi" style={{ marginBottom: 6 }}>What drives your answer?</T>
                <TagButtons
                  options={TAG_VOCAB}
                  selected={tags}
                  onToggle={(t) =>
                    setTags(tags.includes(t) ? tags.filter((x) => x !== t) : tags.length < 4 ? [...tags, t] : tags)
                  }
                />
                <T size={14} w="semi" style={{ marginBottom: 6, marginTop: 12 }}>In your words</T>
                <TextArea value={why} onChangeText={setWhy} placeholder="Add a short reason…" />
              </>
            ) : (
              <Muted size={12} lh={17}>Admin does not cast a vote on their own request.</Muted>
            )}
          </Card>
        ) : null}

        {step === 2 ? (
          <Card>
            <Muted size={12} style={{ marginBottom: 4 }}>
              {mode === 'modify' && chosen
                ? `Modifying · ${chosen.code} · ${chosen.name} · v${chosen.current_version}`
                : 'New request · scope review pending'}
            </Muted>
            <T size={14} w="semi" style={{ marginBottom: 6 }}>{title}</T>
            <T size={13} color={colors.muted} style={{ marginBottom: 6 }}>{desc}</T>
            {proposed ? <T size={13} style={{ marginBottom: 10 }}>{proposed}</T> : null}
            <T size={13} style={{ marginBottom: 10 }}>{question}</T>
            {canVote ? (
              <>
                <Chip tone={stance === 'yes' ? 'green' : 'coral'}>● {stance === 'yes' ? 'Yes' : 'No'}</Chip>
                <T size={12} color={colors.muted} style={{ marginTop: 6 }}>{tags.map(tagLabel).join(', ')}</T>
              </>
            ) : null}
          </Card>
        ) : null}

        {err ? (
          <View style={{ backgroundColor: colors.coralSoft, borderRadius: 10, padding: 12, marginTop: 12 }}>
            <T size={12}>{err}</T>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
          <Btn
            variant="outline"
            title={step === 0 ? 'Cancel' : 'Back'}
            onPress={() => (step === 0 ? go('requests') : setStep(step - 1))}
          />
          {step < 2 ? (
            <Btn title={step === 0 ? 'Continue' : 'Review my answers'} onPress={next} />
          ) : (
            <Btn title={busy ? 'Sending…' : 'Send request'} disabled={busy} onPress={() => confirmAsync('Submit this request for scope review?', send, 'Submit request')} />
          )}
        </View>
      </View>
    </View>
  );
}
