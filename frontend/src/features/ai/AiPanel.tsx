import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chip, Kicker, Muted, Row, Serif, T, TagButtons, TextArea, Field } from '../../components/Ui';
import { useTheme } from '../../theme/ThemeContext';
import { api, Category, Req } from '../../lib/api';
import { ai, aiConfigured, AiRequestView, AiWord, DEPTH_N } from '../../lib/ai';
import { fmt, tagLabel, useApp, useAsync } from '../../lib/ctx';

let CATEGORY_CACHE: Category[] | null = null;
function useCategoryNames() {
  const st = useAsync(async () => (CATEGORY_CACHE ??= await api.categories()), []);
  const map: Record<string, string> = {};
  (st.data || []).forEach((c) => { map[c.category_id] = c.name; });
  return map;
}

const CLASS_TONE = { Policy: 'green', 'Non-policy': 'coral', Ambiguous: 'amber' } as const;
const REASON_TEXT: Record<string, string> = {
  ambiguous_class: 'The model judged this request Ambiguous.',
  ambiguous_threshold: 'The model gave a large share to Ambiguous.',
  low_confidence: 'The model was not confident enough to choose a class.',
};

function Words({ words, label }: { words: AiWord[]; label: string }) {
  const { colors } = useTheme();
  if (!words.length) return null;
  return (
    <View style={{ marginTop: 8 }}>
      <Muted size={12} style={{ marginBottom: 4 }}>{label}</Muted>
      <Row style={{ gap: 6, flexWrap: 'wrap' }}>
        {words.map((w) => (
          <View key={w.feature} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: w.kind === 'content word' ? colors.tint : colors.track }}>
            <T size={12} w="med" color={w.kind === 'content word' ? colors.ink : colors.muted}>{w.text}{w.kind !== 'content word' ? ` · ${w.kind}` : ''}</T>
          </View>
        ))}
      </Row>
    </View>
  );
}

/* ---------------------------------------------------------------- tag suggestion (Suggestion Agent): the author's own response is the only reward */
function SuggestionCard({ r, view, done }: { r: Req; view: AiRequestView; done: () => void }) {
  const { toast } = useApp();
  const sug = view.author!.suggestion!;
  const mine = useAsync(() => api.myResponses(), [r.id]);
  const options = useAsync(() => (r.ai_category ? api.aiTags(r.ai_category) : Promise.resolve([])), [r.ai_category]);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const myTags = mine.data?.find((m) => m.request_id === r.id)?.tags ?? [];
  const send = async (action: 'accepted' | 'ignored' | 'replaced', finalTags: string[]) => {
    setBusy(true);
    try { await ai.suggestionResponse(r.id, action, finalTags); toast('Thanks — your choice was recorded'); done(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not record your choice'); } finally { setBusy(false); }
  };
  const withTag = (t: string) => Array.from(new Set([...myTags.slice(0, 3), t])).slice(-4);
  return (
    <Card tone="tint" style={{ marginTop: 12 }}>
      <Kicker>Suggested reason tag</Kicker>
      <T size={15} w="semi" style={{ marginTop: 4 }}>{sug.tag_name || tagLabel(sug.tag_id)}</T>
      <Muted size={12} lh={17} style={{ marginTop: 4, marginBottom: 10 }}>Based on your request text. This is a suggestion only — your own tags stay yours. What you choose helps the pilot learn.</Muted>
      {mine.loading ? <Muted size={12}>Loading your tags…</Muted> : !myTags.length ? (
        <Muted size={12}>Add your own response (stance and tags) to the request first.</Muted>
      ) : !picking ? (
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Btn sm disabled={busy} title="Add this tag" onPress={() => send('accepted', withTag(sug.tag_id))} />
          <Btn sm variant="outline" disabled={busy || !(options.data || []).length} title="Choose a different one" onPress={() => setPicking(true)} />
          <Btn sm variant="outline" disabled={busy} title="No thanks" onPress={() => send('ignored', myTags)} />
        </Row>
      ) : (
        <View>
          <Muted size={12}>Pick the tag that fits better:</Muted>
          <TagButtons options={(options.data || []).filter((t) => t.tag_id !== sug.tag_id).map((t) => t.tag_name)} selected={[]}
            onToggle={(name) => { const t = (options.data || []).find((x) => x.tag_name === name); if (t && !busy) void send('replaced', withTag(t.tag_id)); }} />
          <Btn sm variant="outline" title="Back" onPress={() => setPicking(false)} />
        </View>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------- Non-policy: the author may edit and resubmit */
function ResubmitCard({ r }: { r: Req }) {
  const { toast, refresh } = useApp();
  const [title, setTitle] = useState(r.title);
  const [desc, setDesc] = useState(r.description || '');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await ai.resubmit(r.id, { title, description: desc, proposed: r.proposed_text }); toast('Resubmitted · the AI is checking the new text'); refresh(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not resubmit'); } finally { setBusy(false); }
  };
  return (
    <Card style={{ marginTop: 12 }}>
      <Serif size={16} style={{ marginBottom: 6 }}>Edit and resubmit</Serif>
      <Muted size={12} lh={17} style={{ marginBottom: 10 }}>Describe the policy you want changed and what change you want. The check runs again on your new text.</Muted>
      <Field placeholder="Title" value={title} onChangeText={setTitle} />
      <TextArea placeholder="Description" value={desc} onChangeText={setDesc} />
      <Btn block disabled={busy || !title.trim() || !desc.trim()} title="Resubmit" onPress={send} style={{ marginTop: 8 }} />
    </Card>
  );
}

/* ---------------------------------------------------------------- the panel */
export function AiPanel({ r }: { r: Req }) {
  const { colors } = useTheme();
  const { role, userId, tick, refresh, toast } = useApp();
  const cats = useCategoryNames();
  const [local, setLocal] = useState(0);
  const [polls, setPolls] = useState(0);
  const status = r.ai_status;
  const configured = aiConfigured();
  const wanted = !!status && status !== 'skipped';

  // while the background worker is still checking, look again every few seconds (for up to about two minutes)
  useEffect(() => {
    if (status !== 'pending' || polls >= 40) return;
    const id = setTimeout(() => { setPolls((p) => p + 1); refresh(); }, 3000);
    return () => clearTimeout(id);
  }, [status, polls, refresh]);

  const view = useAsync<AiRequestView | null>(async () => (wanted && configured && status !== 'pending' ? await ai.request(r.id) : null),
    [r.id, status, r.status, tick, local, wanted, configured]);

  if (!wanted) return null;
  const isAuthor = r.initiator_id === userId;
  if (status === 'pending') {
    return (
      <Card tone="tint" style={{ marginBottom: 16 }}>
        <Kicker>AI check</Kicker>
        <T size={14} style={{ marginTop: 4 }}>{polls >= 40 ? 'The AI check is taking longer than usual. The request continues with manual review if it does not finish.' : 'The AI is checking this request…'}</T>
        {!configured ? <Muted size={12} style={{ marginTop: 6 }}>The AI backend address is not configured in this build.</Muted> : null}
      </Card>
    );
  }
  if (status === 'failed') {
    return (
      <Card tone="amber" style={{ marginBottom: 16 }}>
        <Kicker>AI check</Kicker>
        <T size={14} style={{ marginTop: 4 }}>The AI check was not available for this request, so it continues with manual review.</T>
        {role === 'admin' && configured ? <Btn sm variant="outline" title="Run the AI check again" style={{ marginTop: 10 }} onPress={() => ai.retry(r.id).then(() => { toast('Queued'); refresh(); }).catch((e) => toast(e.message))} /> : null}
      </Card>
    );
  }
  if (view.loading) {
    return (
      <Card tone="tint" style={{ marginBottom: 16 }}>
        <Kicker>AI check</Kicker>
        <T size={14} style={{ marginTop: 4 }}>Loading the saved AI prediction…</T>
      </Card>
    );
  }
  if (view.error) {
    return (
      <Card tone="amber" style={{ marginBottom: 16 }}>
        <Kicker>AI prediction unavailable</Kicker>
        <T size={13} lh={19} style={{ marginTop: 6 }}>{view.error}</T>
        <Muted size={12} style={{ marginTop: 6 }}>The request remains available for human review. This message does not change the AI classification or request status.</Muted>
        <Btn sm variant="outline" title="Retry loading prediction" style={{ marginTop: 10 }} onPress={() => setLocal((x) => x + 1)} />
        {role === 'admin' && configured ? <Btn sm variant="outline" title="Run AI check again" style={{ marginTop: 8 }} onPress={() => ai.retry(r.id).then(() => { toast('AI check queued'); refresh(); }).catch((e) => toast(e instanceof Error ? e.message : 'Could not queue AI check'))} /> : null}
      </Card>
    );
  }
  const v = view.data; const p = v?.prediction;
  if (!v || !p) {
    return (
      <Card tone="amber" style={{ marginBottom: 16 }}>
        <Kicker>AI prediction not available</Kicker>
        <T size={13} lh={19} style={{ marginTop: 6 }}>The request is marked as checked, but the backend did not return a linked prediction. An Admin can continue manual review.</T>
        <Btn sm variant="outline" title="Retry loading prediction" style={{ marginTop: 10 }} onPress={() => setLocal((x) => x + 1)} />
      </Card>
    );
  }

  const depth = isAuthor ? v.author?.transparency?.depth : undefined;           // how much explanation the Transparency Agent chose to show the author
  const n = depth ? DEPTH_N[depth] : 5;
  const expl = p.explanation?.model1;
  const catName = (id: string | null) => (id ? cats[id] || id : '');
  const showDetail = !(isAuthor && depth === 'none');
  const shownProvisions = (p.provisions || []).slice(0, isAuthor && depth ? n : 5);

  return (
    <Card style={{ marginBottom: 16 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
        <View><Kicker>AI check · pilot</Kicker><Serif size={18} style={{ marginTop: 2 }}>What the system suggests</Serif></View>
        <Chip tone={CLASS_TONE[p.class]}>● {p.class}{p.advisory ? ' (advisory details)' : ''}</Chip>
      </Row>
      <Muted size={12} lh={17} style={{ marginTop: 6 }}>{v.pilot_notice || 'Suggestions for Admin review, never policy decisions.'}</Muted>

      {p.route_reason ? <T size={13} lh={19} style={{ marginTop: 10 }}>{REASON_TEXT[p.route_reason]}{role === 'admin' || isAuthor ? ' A System Admin decides.' : ''}</T> : null}
      {role === 'admin' && p.probabilities ? (
        <View style={{ marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: colors.tint }}>
          <Muted size={12} w="semi">Model 1 classification scores</Muted>
          {Object.entries(p.probabilities).sort((a, b) => b[1] - a[1]).map(([name, value]) => {
            const pct = Math.max(0, Math.min(100, value * 100));
            return (
              <View key={name} style={{ marginTop: 8 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <T size={12} w="med">{name}</T>
                  <T size={12} w="semi">{pct.toFixed(1)}%</T>
                </Row>
                <View style={{ height: 7, borderRadius: 8, backgroundColor: colors.track, overflow: 'hidden', marginTop: 4 }}>
                  <View style={{ height: 7, width: `${pct}%`, borderRadius: 8, backgroundColor: colors.ink }} />
                </View>
              </View>
            );
          })}
          <Muted size={11} lh={16} style={{ marginTop: 8 }}>These are model scores, not probabilities of factual truth or a final decision. A System Admin must review Ambiguous requests.</Muted>
        </View>
      ) : null}
      {p.class === 'Non-policy' && (v.non_policy_reason || r.non_policy_reason) && (isAuthor || role === 'admin') ? (
        <T size={13} lh={19} style={{ marginTop: 10 }}>{v.non_policy_reason || r.non_policy_reason}</T>
      ) : null}
      {p.truncated ? <T size={12} color={colors.amber} lh={17} style={{ marginTop: 8 }}>This request is long. The category and provision matching only read the first part of it.</T> : null}
      {p.advisory ? <T size={12} color={colors.amber} lh={17} style={{ marginTop: 8 }}>The category and provisions below were not evaluated for Ambiguous requests; treat them as a hint.</T> : null}

      {showDetail && p.category ? (
        <View style={{ marginTop: 12 }}>
          <Muted size={12}>Suggested category</Muted>
          <T size={14} w="semi">{catName(p.category)}</T>
          {(p.category_top3 || []).length > 1 ? <Muted size={12} style={{ marginTop: 2 }}>Also considered: {(p.category_top3 || []).filter((c) => c !== p.category).map(catName).join(' · ')}</Muted> : null}
        </View>
      ) : null}
      {showDetail && shownProvisions.length ? (
        <View style={{ marginTop: 12 }}>
          <Muted size={12} style={{ marginBottom: 4 }}>Closest existing provisions</Muted>
          {shownProvisions.map((x) => (
            <View key={x.provision_id} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 4 }}>
              <Chip tone={x.status === 'Existing' ? 'green' : x.status === 'Partial' ? 'amber' : 'neutral'}>{x.status}</Chip>
              <T size={13} lh={18} style={{ flex: 1 }}>{x.provision_id.replace('PRV-', 'CAP')} · {x.subcategory}</T>
            </View>
          ))}
          {p.no_match ? <Muted size={12} lh={17} style={{ marginTop: 4 }}>No close match was found, so this may be a new provision. A person decides.</Muted> : null}
        </View>
      ) : null}
      {showDetail && expl && n > 0 ? (
        <View style={{ marginTop: 12 }}>
          <Muted size={12}>Why (a transparent word-based model, not the full model)</Muted>
          <Words words={expl.toward.slice(0, n)} label={`Words pointing toward ${expl.explained_class}`} />
          {expl.generic_feature_warning ? <Muted size={11} lh={16} style={{ marginTop: 6 }}>Several of these are generic words, so treat this explanation with care.</Muted> : null}
          <Muted size={11} lh={16} style={{ marginTop: 6 }}>{expl.disclaimer}</Muted>
        </View>
      ) : null}
      {isAuthor && depth === 'none' ? <Muted size={12} style={{ marginTop: 10 }}>No detailed explanation is shown for this request.</Muted> : null}

      {isAuthor && v.author?.transparency && !v.author.transparency.response && n > 0 ? (
        <Row style={{ gap: 8, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Muted size={12}>Was this explanation helpful?</Muted>
          <Btn sm variant="outline" title="Yes" onPress={() => ai.rateExplanation(r.id, 'helpful').then(() => { toast('Thanks'); setLocal((x) => x + 1); }).catch((e) => toast(e.message))} />
          <Btn sm variant="outline" title="No" onPress={() => ai.rateExplanation(r.id, 'not_helpful').then(() => { toast('Thanks'); setLocal((x) => x + 1); }).catch((e) => toast(e.message))} />
        </Row>
      ) : null}
      {isAuthor && v.author?.suggestion && !v.author.suggestion.response ? <SuggestionCard r={r} view={v} done={() => setLocal((x) => x + 1)} /> : null}
      {r.text_edited_by_admin && isAuthor ? <Muted size={12} style={{ marginTop: 10 }}>A System Admin corrected spelling or grammar. Your original text is kept.</Muted> : null}
      <Muted size={11} style={{ marginTop: 10 }}>Checked {fmt(p.created_at)}</Muted>
      {isAuthor && r.status === 'not_policy' ? <ResubmitCard r={r} /> : null}
    </Card>
  );
}

/* ---------------------------------------------------------------- messages from the System Admin to the author (grammar fix, concern, decision) */
export function NoticesCard({ r }: { r: Req }) {
  const { userId, tick } = useApp();
  const st = useAsync(() => (r.initiator_id === userId ? api.notices(r.id) : Promise.resolve([])), [r.id, r.initiator_id, userId, tick]);
  const items = (st.data || []).filter((n) => n.kind !== 'ambiguous' || r.status === 'ambiguous_review');
  if (!items.length) return null;
  return (
    <Card tone="amber" style={{ marginBottom: 16 }}>
      <Kicker>Messages about your request</Kicker>
      {items.map((n) => (
        <View key={n.id} style={{ marginTop: 8 }}>
          <T size={13} lh={19}>{n.message}</T>
          <Muted size={11}>{fmt(n.created_at)}</Muted>
        </View>
      ))}
    </Card>
  );
}
