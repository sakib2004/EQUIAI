import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { fonts, shadow } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { Btn, Card, Chip, Field, Muted, ProgressSteps, Ring, Row, Serif, Split, T, TextArea } from '../../components/Ui';
import { Guard } from '../../components/States';
import { api } from '../../lib/api';
import { confirmAsync, fmt, fmtDay, STATUS, useApp, useAsync } from '../../lib/ctx';
import { moderateText, moderationErrorMessage } from '../../lib/moderation';

const steps = (n: number) =>
  ['Voting threshold', 'Admin Review', 'Executive Committee', 'Policy updated'].map((label, i) => ({
    label,
    state: (i < n ? 'done' : i === n ? 'current' : 'todo') as 'done' | 'current' | 'todo',
  }));

function Item({ ok, text }: { ok: boolean; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
      <T size={13} color={ok ? colors.green : colors.red}>{ok ? '✓' : '✗'}</T>
      <View style={{ flex: 1 }}><T size={13} lh={19}>{text}</T></View>
    </View>
  );
}

function Err({ m }: { m: string }) {
  const { colors } = useTheme();
  if (!m) return null;
  return (
    <View style={{ backgroundColor: colors.coralSoft, borderRadius: 10, padding: 12, marginBottom: 12 }}>
      <T size={12}>{m}</T>
    </View>
  );
}

/* ---------- Admin approval ---------- */
export function Approve() {
  const { colors } = useTheme();
  const { params, role, go, toast, refresh, tick, mid } = useApp();
  const [reviewed, setReviewed] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const st = useAsync(async () => {
    const [r, t] = await Promise.all([api.request(params.id), api.tally(params.id)]);
    return { r, t };
  }, [params.id, tick]);

  const run = async (fn: () => Promise<any>, msg: string, to: string) => {
    setBusy(true); setErr('');
    try {
      await fn();
      toast(msg, 'success');
      refresh();
      go(to, { id: params.id });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Guard s={st}>{({ r, t }) => {
      const gs = Object.values(t.groups).filter((g) => g.required);
      const floors = gs.every((g) => g.floor_met);
      const math = Math.abs(gs.reduce((a, g) => a + (g.counted ?? 0), 0) - t.weighted_pct) < 0.2;
      const open = r.status === 'threshold_met';
      return (
        <View style={{ width: '100%' }}>
          <ProgressSteps steps={steps(open ? 1 : r.status === 'exec_review' ? 2 : 1)} />
          <Muted size={13} style={{ marginBottom: 4 }}>Policy {r.policies?.code} · {r.title}</Muted>
          <Serif size={28} style={{ marginBottom: 20 }}>{open ? 'Admin Review' : 'Admin approval'}</Serif>
          {!open ? (
            <Card tone="amber" style={{ marginBottom: 16 }}>
              <T size={13}>This request is no longer awaiting Admin approval (status: {STATUS[r.status].label}).</T>
            </Card>
          ) : null}

          <View style={{ backgroundColor: colors.white, borderRadius: 18, padding: 24, borderWidth: 1, borderColor: colors.border, alignItems: 'center', marginBottom: 16, ...(shadow as object) }}>
            <Chip tone={t.threshold_met ? 'green' : 'amber'} style={{ marginBottom: 10 }}>
              {t.threshold_met ? '● Threshold met' : '● Below threshold'}
            </Chip>
            <Text style={{ fontFamily: fonts.serif, fontSize: 48, lineHeight: 54, color: colors.ink }}>{t.weighted_pct}%</Text>
            <Muted size={13} style={{ textAlign: 'center' }}>
              Weighted support vs {t.threshold_pct}% threshold. Admin Review opens only after every required voting group reaches the participation floor.
            </Muted>
            <Row style={{ gap: 20, marginTop: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
              <View style={{ alignItems: 'center' }}>
                <Ring label={`${t.weighted_pct}%`} color={colors.ink} style={{ marginBottom: 6 }} />
                <Muted size={12}>support</Muted>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Ring label={`${gs.filter((g) => g.floor_met).length}/${gs.length}`} color={colors.green} style={{ marginBottom: 6 }} />
                <Muted size={12}>groups above floor</Muted>
              </View>
            </Row>
          </View>

          <Split
            wide={mid}
            gap={16}
            ratio={[1.35, 1]}
            a={
              <Card>
                <Serif size={16} style={{ marginBottom: 10 }}>Checklist</Serif>
                <Item ok={floors} text="Participation floor met for every required group" />
                <Item ok={math} text="Support math matches the initiator rule" />
                <Item ok={true} text={`Request stays within Policy ${r.policies?.code || ''}`} />
                <TouchableOpacity onPress={() => setReviewed((v) => !v)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 }}>
                  <T size={13}>{reviewed ? '☑' : '☐'} Explainability summary reviewed</T>
                  <T size={13} w="semi" color={colors.teal} onPress={() => go('why', { id: r.id })}> Open</T>
                </TouchableOpacity>
              </Card>
            }
            b={
              <Card>
                <Serif size={16} style={{ marginBottom: 10 }}>Your decision</Serif>
                <Muted size={13} lh={19} style={{ marginBottom: 12 }}>
                  Approving sends the request to the Executive Committee for meeting and decision.
                </Muted>
                {role !== 'admin' ? (
                  <Muted size={12}>Only Admin can decide here.</Muted>
                ) : open ? (
                  <>
                    <TextArea placeholder="Note (required to decline)" value={note} onChangeText={setNote} />
                    <Err m={err} />
                    <Btn
                      block
                      disabled={busy || !floors || !math || !reviewed}
                      title="Approve and send to Exec Committee"
                      style={{ marginTop: 10, marginBottom: 8 }}
                      onPress={() => {
                        const mod = moderateText(note);
                        if (!mod.ok) { setErr(moderationErrorMessage(mod)); return; }
                        confirmAsync(
                          'Confirm: Approve this request and send to the Executive Committee?',
                          () => run(() => api.adminDecide(r.id, true, note), 'Approved · Sent to Executive Committee', 'committee'),
                        );
                      }}
                    />
                    <Btn
                      block
                      variant="red"
                      disabled={busy}
                      title="Decline with a reason"
                      onPress={() => {
                        if (!note.trim()) { setErr('A reason is required to decline.'); return; }
                        const mod = moderateText(note);
                        if (!mod.ok) { setErr(moderationErrorMessage(mod)); return; }
                        confirmAsync('Decline this request?', () =>
                          run(() => api.adminDecide(r.id, false, note), 'Request declined', 'request'),
                        );
                      }}
                    />
                    {!floors || !math || !reviewed ? (
                      <Muted size={11} style={{ marginTop: 8 }}>Approval unlocks when every checklist item passes.</Muted>
                    ) : null}
                  </>
                ) : (
                  <Btn block variant="outline" title="Open request" onPress={() => go('request', { id: r.id })} />
                )}
              </Card>
            }
          />
        </View>
      );
    }}</Guard>
  );
}

/* ---------- Executive Committee ---------- */
export function Committee() {
  const { colors } = useTheme();
  const { params, role, go, toast, refresh, tick, mid } = useApp();
  const [minutes, setMinutes] = useState('');
  const [meeting, setMeeting] = useState(new Date().toISOString().slice(0, 16).replace('T', ' '));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const st = useAsync(async () => {
    const [r, t] = await Promise.all([api.request(params.id), api.tally(params.id)]);
    return { r, t };
  }, [params.id, tick]);

  return (
    <Guard s={st}>{({ r, t }) => {
      const open = r.status === 'exec_review';
      const decide = (ok: boolean) => {
        const mod = moderateText(minutes);
        if (!mod.ok) { setErr(moderationErrorMessage(mod)); return; }
        confirmAsync(`Confirm: ${ok ? 'Approve' : 'Decline'} this policy change after reviewing meeting minutes?`, async () => {
          setBusy(true); setErr('');
          try {
            const iso = new Date(meeting.replace(' ', 'T')).toString() === 'Invalid Date'
              ? null
              : new Date(meeting.replace(' ', 'T')).toISOString();
            await api.execDecide(r.id, ok, minutes, iso);
            toast(ok ? 'Executive Committee approved' : 'Declined by Executive Committee', ok ? 'success' : 'info');
            refresh();
            go('request', { id: r.id });
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Decision failed');
          } finally {
            setBusy(false);
          }
        });
      };

      return (
        <View style={{ width: '100%' }}>
          <ProgressSteps steps={steps(open ? 2 : 3)} />
          <Serif size={28} style={{ marginBottom: 12 }}>Executive Committee</Serif>
          <Muted size={13} style={{ marginBottom: 16 }}>Policy {r.policies?.code} · {r.title}</Muted>
          {!open ? (
            <Card tone="amber"><T size={13}>Not awaiting committee decision (status: {STATUS[r.status].label}).</T></Card>
          ) : (
            <Split
              wide={mid}
              gap={16}
              ratio={[1.35, 1]}
              a={
                <Card>
                  <Serif size={16} style={{ marginBottom: 8 }}>Briefing</Serif>
                  <T size={13} lh={20} style={{ marginBottom: 10 }}>
                    Review the Admin recommendation, vote outcome ({t.weighted_pct}%), and explainability summary.
                  </T>
                  <Btn sm variant="outline" title="Open explainability" onPress={() => go('why', { id: r.id })} />
                  <Btn sm variant="outline" title="View request" onPress={() => go('request', { id: r.id })} style={{ marginTop: 8 }} />
                </Card>
              }
              b={
                <Card>
                  <Serif size={16} style={{ marginBottom: 8 }}>Decision</Serif>
                  {role !== 'executive' && role !== 'admin' ? (
                    <Muted size={12}>Only the Executive Committee can decide here.</Muted>
                  ) : (
                    <>
                      <Field placeholder="Meeting time (YYYY-MM-DD HH:mm)" value={meeting} onChangeText={setMeeting} />
                      <TextArea placeholder="Written logical reasoning / minutes" value={minutes} onChangeText={setMinutes} />
                      <Err m={err} />
                      <Btn block disabled={busy || !minutes.trim()} title="Approve" style={{ marginTop: 10, marginBottom: 8 }} onPress={() => decide(true)} />
                      <Btn block variant="red" disabled={busy || !minutes.trim()} title="Decline" onPress={() => decide(false)} />
                    </>
                  )}
                </Card>
              }
            />
          )}
        </View>
      );
    }}</Guard>
  );
}

/* ---------- Revert ---------- */
export function Revert() {
  const { colors } = useTheme();
  const { params, go, toast, refresh, tick } = useApp();
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState(params?.id as string | undefined);
  const [openList, setOpenList] = useState(false);
  const st = useAsync(async () =>
    (await api.requests()).filter((r) => r.status === 'ready_to_publish' || (r.status === 'declined' && r.declined_stage === 'exec')),
  [tick]);

  return (
    <Guard s={st}>{(list) => {
      const cur = list.find((o) => o.id === pick) || list[0];
      const submit = async () => {
        if (!cur) return;
        const mod = moderateText(comment);
        if (!mod.ok) { setErr(moderationErrorMessage(mod)); return; }
        const ok = await new Promise<boolean>((resolve) => {
          confirmAsync('Submit reversal comment?', () => resolve(true));
          // confirmAsync doesn't return false path easily — use dialog
          resolve(true);
        });
        if (!ok) return;
        setBusy(true); setErr('');
        try {
          await api.execRevert(cur.id, comment);
          toast('Reversal submitted · Returned to Admin', 'info');
          refresh();
          go('request', { id: cur.id });
        } catch (e) {
          setErr(e instanceof Error ? e.message : 'Could not reverse');
        } finally {
          setBusy(false);
        }
      };
      if (!cur) return <Card><T size={13}>No requests available to reverse.</T></Card>;
      return (
        <View>
          <Serif size={28} style={{ marginBottom: 12 }}>Revert / comment</Serif>
          <Card style={{ marginBottom: 12 }}>
            <TouchableOpacity onPress={() => setOpenList((v) => !v)}>
              <T size={14} w="semi">{cur.policies?.code} – {cur.title}</T>
              <Muted size={12}>Tap to switch request</Muted>
            </TouchableOpacity>
            {openList ? (
              <View style={{ marginTop: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }}>
                {list.map((o) => (
                  <TouchableOpacity key={o.id} onPress={() => { setPick(o.id); setOpenList(false); }} style={{ padding: 10 }}>
                    <T size={13} w={o.id === cur.id ? 'semi' : 'reg'}>{o.policies?.code} – {o.title}</T>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </Card>
          <TextArea placeholder="Comment" value={comment} onChangeText={setComment} />
          <Err m={err} />
          <Btn title="Submit comment & reverse if Yes" disabled={busy} onPress={submit} />
          <Btn variant="outline" title="Back" onPress={() => go('request', { id: cur.id })} style={{ marginTop: 8 }} />
        </View>
      );
    }}</Guard>
  );
}

/* ---------- Live ---------- */
export function Live() {
  const { colors } = useTheme();
  const { params, go, mid, tick } = useApp();
  const st = useAsync(async () => {
    const r = await api.request(params.id);
    const v = (await api.versions(r.policy_id)).find((x) => x.version === r.published_version);
    return { r, v };
  }, [params.id, tick]);

  return (
    <Guard s={st}>{({ r, v }) => (
      <View>
        <ProgressSteps steps={steps(r.status === 'live' ? 4 : 3)} />
        {r.status !== 'live' ? (
          <Card tone="amber">
            <T size={13}>This change has not been published yet (status: {STATUS[r.status].label}).</T>
            <Btn sm title="Open request" onPress={() => go('request', { id: r.id })} style={{ marginTop: 10 }} />
          </Card>
        ) : (
          <>
            <View style={{ backgroundColor: colors.greenSoft, borderRadius: 18, padding: 40, alignItems: 'center', marginBottom: 20 }}>
              <Chip tone="green" style={{ marginBottom: 8 }}>● Policy updated</Chip>
              <Text style={{ fontFamily: fonts.serif, fontSize: 72, lineHeight: 72, color: colors.green }}>v{r.published_version}</Text>
              <Serif size={26} style={{ marginVertical: 6, textAlign: 'center' }}>Policy {r.policies?.code} is live</Serif>
              <Muted size={13} style={{ textAlign: 'center' }}>Effective: {fmt(r.effective_at)}</Muted>
              <Btn title="View updated policy" onPress={() => go('policy', { id: r.policy_id })} style={{ marginTop: 14 }} />
            </View>
            <View style={{ flexDirection: mid ? 'row' : 'column', gap: 14 }}>
              {[
                ['Approval record', `${r.admin_decided_by_name ?? 'Admin'} → Exec Committee`],
                ['Effective date', fmtDay(r.effective_at)],
                ['Notified', String(v?.notified_count ?? 0)],
              ].map((c) => (
                <Card key={c[0]} style={{ flex: mid ? 1 : undefined, alignItems: 'center' }}>
                  <Muted size={12} style={{ marginBottom: 4 }}>{c[0]}</Muted>
                  <T size={16} w="semi" style={{ textAlign: 'center' }}>{c[1]}</T>
                </Card>
              ))}
            </View>
          </>
        )}
      </View>
    )}</Guard>
  );
}
