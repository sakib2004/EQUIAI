import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chip, Kicker, Muted, Progress, Row, Serif, T, TextArea } from '../../components/Ui';
import { Empty, Guard } from '../../components/States';
import { useTheme } from '../../theme/ThemeContext';
import { ai, aiConfigured, AiFairnessRow, AiModelVersion } from '../../lib/ai';
import { confirmAsync, fmt, useApp, useAsync } from '../../lib/ctx';

const pct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(x * 1000) / 10}%`);

export function AiConsole() {
  const { role, tick, refresh, mid } = useApp();
  if (role !== 'admin') return <Empty title="System Admin only" text="The AI console is available to the System Admin." />;
  if (!aiConfigured()) return <Empty title="AI backend not configured" text="Set EXPO_PUBLIC_EQUIAI_API_URL (for example http://localhost:8000/api/v1) and rebuild the app." />;
  return (
    <View>
      <Kicker>System Admin</Kicker>
      <Serif size={mid ? 30 : 26} style={{ marginBottom: 14 }}>AI console</Serif>
      <ModeCard tick={tick} refresh={refresh} />
      <EngineCard tick={tick} />
      <LearningCard tick={tick} />
      <ModelsCard tick={tick} refresh={refresh} />
      <FairnessCard tick={tick} />
    </View>
  );
}

/* ---------------------------------------------------------------- mode */
function ModeCard({ tick, refresh }: { tick: number; refresh: () => void }) {
  const { toast } = useApp();
  const st = useAsync(() => ai.settings(), [tick]);
  const [busy, setBusy] = useState(false);
  const set = (enabled: boolean, routing: boolean, label: string) => confirmAsync(`Switch AI to “${label}”?`, async () => {
    setBusy(true);
    try { await ai.setMode(enabled, routing); toast(`AI mode: ${label}`); refresh(); } catch (e) { toast(e instanceof Error ? e.message : 'Could not change the mode'); } finally { setBusy(false); }
  });
  return (
    <Card style={{ marginBottom: 14 }}>
      <Serif size={18} style={{ marginBottom: 6 }}>Mode</Serif>
      <Guard s={st}>{(s) => {
        const mode = !s.ai_enabled ? 'off' : s.ai_routing_enabled ? 'routing' : 'shadow';
        return (
          <View>
            <Chip tone={mode === 'routing' ? 'green' : mode === 'shadow' ? 'amber' : 'neutral'}>● {mode === 'routing' ? 'Routing' : mode === 'shadow' ? 'Shadow' : 'Off'}</Chip>
            <Muted size={12} lh={18} style={{ marginTop: 8 }}>
              Off: no AI checks. Shadow: the AI checks every request in the background and attaches a suggestion, but nothing is rerouted. Routing: Non-policy requests stop (the author may edit and resubmit),
              Ambiguous ones wait for you, and Policy ones go to policy review.
            </Muted>
            <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <Btn sm variant={mode === 'off' ? 'black' : 'outline'} disabled={busy || mode === 'off'} title="Off" onPress={() => set(false, false, 'Off')} />
              <Btn sm variant={mode === 'shadow' ? 'black' : 'outline'} disabled={busy || mode === 'shadow'} title="Shadow" onPress={() => set(true, false, 'Shadow')} />
              <Btn sm variant={mode === 'routing' ? 'black' : 'outline'} disabled={busy || mode === 'routing'} title="Routing" onPress={() => set(true, true, 'Routing')} />
            </Row>
            <Muted size={11} style={{ marginTop: 8 }}>A request waits {s.ai_pending_minutes} minutes for the AI before it continues with manual review · resubmissions allowed: {s.max_resubmissions} · exploration {pct(s.exploration)}</Muted>
          </View>
        );
      }}</Guard>
    </Card>
  );
}

/* ---------------------------------------------------------------- engine and worker */
function EngineCard({ tick }: { tick: number }) {
  const st = useAsync(() => ai.engine(), [tick]);
  return (
    <Card style={{ marginBottom: 14 }}>
      <Serif size={18} style={{ marginBottom: 6 }}>Models and background worker</Serif>
      <Guard s={st}>{(e) => (
        <View>
          <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <Chip tone="neutral">Model {e.engine.model_version}</Chip>
            <Chip tone="neutral">Freeze {e.engine.freeze_hash}</Chip>
            <Chip tone={e.engine.embedder.kind === 'bge' ? 'green' : 'coral'}>Embedder {e.engine.embedder.kind}</Chip>
            <Chip tone={e.engine.explainer ? 'green' : 'amber'}>Explainer {e.engine.explainer ? 'ready' : 'missing'}</Chip>
          </Row>
          {e.worker.note ? <T size={13} color="#B3261E">{e.worker.note}</T> : (
            <T size={13} lh={19}>Worker {e.worker.running ? 'running' : 'stopped'} · checked {e.worker.triaged ?? 0} · fell back to manual {e.worker.failed ?? 0} · timed out {e.worker.swept ?? 0}</T>
          )}
          {e.worker.model_ok === false ? <T size={13} color="#B3261E" style={{ marginTop: 6 }}>Checks are paused: {e.worker.model_reason}</T> : null}
          {e.worker.last_error ? <Muted size={12} style={{ marginTop: 4 }}>Last error: {e.worker.last_error}</Muted> : null}
        </View>
      )}</Guard>
    </Card>
  );
}

/* ---------------------------------------------------------------- learning status */
function LearningCard({ tick }: { tick: number }) {
  const st = useAsync(() => ai.learning(), [tick]);
  return (
    <Card style={{ marginBottom: 14 }}>
      <Serif size={18} style={{ marginBottom: 6 }}>Learning</Serif>
      <Guard s={st}>{(l) => (
        <View>
          <T size={13}>Author feedback events: {l.new_feedback_events} / {l.min_feedback_events}</T>
          <Progress value={Math.min(100, (l.new_feedback_events / l.min_feedback_events) * 100)} />
          <T size={13}>Verified labels: {l.new_verified_labels} / {l.min_verified_labels}</T>
          <Progress value={Math.min(100, (l.new_verified_labels / l.min_verified_labels) * 100)} />
          <Chip tone={l.update_cycle_allowed ? 'green' : 'neutral'}>{l.update_cycle_allowed ? 'A candidate model may be built' : 'Not enough data yet'}</Chip>
          <Muted size={11} lh={16} style={{ marginTop: 8 }}>Only consenting authors count. A new model is never used until you approve it with written reasoning, and you can roll back.</Muted>
        </View>
      )}</Guard>
    </Card>
  );
}

/* ---------------------------------------------------------------- model versions: approve, reject, roll back */
function ModelsCard({ tick, refresh }: { tick: number; refresh: () => void }) {
  const { toast } = useApp();
  const st = useAsync(() => ai.models(), [tick]);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const act = (fn: () => Promise<unknown>, ok: string) => confirmAsync('Are you sure?', async () => {
    setBusy(true);
    try { await fn(); toast(ok); setWhy(''); refresh(); } catch (e) { toast(e instanceof Error ? e.message : 'Action failed'); } finally { setBusy(false); }
  });
  const tone = (s: AiModelVersion['status']) => (s === 'active' ? 'green' : s === 'candidate' ? 'amber' : s === 'rejected' || s === 'rolled_back' ? 'coral' : 'neutral');
  return (
    <Card style={{ marginBottom: 14 }}>
      <Serif size={18} style={{ marginBottom: 6 }}>Model versions</Serif>
      <Guard s={st}>{(rows) => !rows.length ? <Muted size={12}>No model versions yet.</Muted> : (
        <View>
          {rows.map((m) => (
            <View key={m.id} style={{ marginBottom: 12 }}>
              <Row style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <T size={14} w="semi">{m.version_label}</T><Chip tone={tone(m.status)}>● {m.status}</Chip>{m.is_pilot_synthetic ? <Chip tone="neutral">pilot · synthetic data</Chip> : null}
              </Row>
              {m.approved_at ? <Muted size={12}>Approved {fmt(m.approved_at)} by {m.approved_by_name}{m.approval_reasoning ? ` · ${m.approval_reasoning.split('\n')[0]}` : ''}</Muted> : null}
              {m.status === 'candidate' ? <Muted size={12}>Release checks: {Object.entries(m.release_checks || {}).map(([k, v]) => `${k} ${v ? '✓' : '✗'}`).join(' · ') || 'none recorded'}</Muted> : null}
              {m.status === 'candidate' ? (
                <Row style={{ gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                  <Btn sm disabled={busy} title="Approve" onPress={() => act(() => ai.approveModel(m.id, why), 'Model approved')} />
                  <Btn sm variant="red" disabled={busy} title="Reject" onPress={() => act(() => ai.rejectModel(m.id, why), 'Model rejected')} />
                </Row>
              ) : null}
            </View>
          ))}
          {rows.some((m) => m.status === 'candidate' || m.status === 'active') ? (
            <View>
              <TextArea placeholder="Written reasoning (required to approve, reject or roll back)" value={why} onChangeText={setWhy} enableGrammar={false} />
              <Btn sm variant="outline" disabled={busy} title="Roll back to the previous version" style={{ marginTop: 8 }} onPress={() => act(() => ai.rollback(why), 'Rolled back')} />
            </View>
          ) : null}
        </View>
      )}</Guard>
    </Card>
  );
}

/* ---------------------------------------------------------------- fairness monitor (author role only; descriptive) */
function FairnessCard({ tick }: { tick: number }) {
  const { colors } = useTheme();
  const st = useAsync(() => ai.fairness(), [tick]);
  return (
    <Card style={{ marginBottom: 14 }}>
      <Serif size={18} style={{ marginBottom: 6 }}>Fairness monitor</Serif>
      <Muted size={12} lh={17} style={{ marginBottom: 8 }}>By author role. A metric is flagged when two groups with at least 10 requests differ by 5 points or more and their 95% intervals do not overlap. Smaller groups are not shown.</Muted>
      <Guard s={st}>{(rows) => {
        if (!rows.length) return <Muted size={12}>No data yet.</Muted>;
        const byMetric = new Map<string, AiFairnessRow[]>();
        rows.forEach((x) => { const k = `${x.family} · ${x.metric.replace(/_/g, ' ')}`; byMetric.set(k, [...(byMetric.get(k) || []), x]); });
        return (
          <View>
            {Array.from(byMetric.entries()).map(([k, g]) => (
              <View key={k} style={{ marginBottom: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Row style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <T size={13} w="semi">{k}</T>
                  <Chip tone={g[0].status === 'alert' ? 'coral' : g[0].status === 'ok' ? 'green' : 'neutral'}>{g[0].status === 'insufficient_data' ? 'not enough data' : g[0].status}</Chip>
                </Row>
                <Row style={{ gap: 14, flexWrap: 'wrap', marginTop: 4 }}>
                  {g.map((x) => <Muted key={x.grp} size={12}>{x.grp}: {x.suppressed ? `n=${x.n} (too few)` : `${pct(x.rate)} (n=${x.n})`}</Muted>)}
                </Row>
              </View>
            ))}
          </View>
        );
      }}</Guard>
    </Card>
  );
}
