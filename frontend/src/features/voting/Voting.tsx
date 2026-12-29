import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { colors, fonts, shadow } from '../../theme/theme';
import { Btn, Card, Chip, Muted, Ring, Row, Serif, StanceButtons, T, TagButtons, TextArea } from '../../components/Ui';
import { Guard } from '../../components/States';
import { api, TAG_VOCAB } from '../../lib/api';
import { confirmAsync, fmt, tagLabel, useApp, useAsync } from '../../lib/ctx';
import { moderateText, moderationErrorMessage } from '../../lib/moderation';

export function CastVote() {
  const { params, go, role, toast, refresh, tick } = useApp();
  const [stance, setStance] = useState<'yes' | 'no'>('yes');
  const [tags, setTags] = useState<string[]>([]);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const st = useAsync(async () => {
    const [r, q, mine] = await Promise.all([api.request(params.id), api.questions(params.id), api.myResponses()]);
    return { r, q, mine: mine.filter((m) => m.request_id === params.id) };
  }, [params.id, tick]);
  useEffect(() => {
    const m = st.data?.mine?.[0];
    if (m) { setStance(m.stance); setTags(m.tags); setWhy(m.reasoning ?? ''); }
  }, [st.data]);

  return (
    <Guard s={st}>{({ r, q }) => {
      const question = q[0];
      const blocked = role === 'admin' ? 'Administrators do not cast votes.' : role === 'student' && r.initiator_kind !== 'student' ? 'A student vote is not required for this request.' : r.status !== 'voting' ? 'Voting is not open for this request.' : '';
      const submit = async () => {
        if (!tags.length) { setErr('Choose at least one reason tag.'); return; }
        const mod = moderateText(why);
        if (!mod.ok) { setErr(moderationErrorMessage(mod)); return; }
        setBusy(true); setErr('');
        try { await api.castVote(question.id, stance, tags, why); toast('Vote recorded'); refresh(); go('standing', { id: r.id }); }
        catch (e) { setErr(e instanceof Error ? e.message : 'Could not record vote'); } finally { setBusy(false); }
      };
      return (
        <View>
          <Muted size={13} style={{ marginBottom: 4 }}>Policy {r.policies?.code} · {r.status === 'voting' ? `Voting open · closes ${fmt(r.voting_closes_at)}` : 'Voting closed'}</Muted>
          <Serif size={28} style={{ marginBottom: 20 }}>Cast your vote</Serif>
          {blocked ? <Card tone="amber" style={{ marginBottom: 16 }}><T size={13}>{blocked}</T></Card> : null}
          <Card style={{ marginBottom: 16 }}>
            <Serif size={18} style={{ marginBottom: 4 }}>{question?.question}</Serif>
            <Muted size={12} lh={17}>{r.title}{r.description ? ` — ${r.description}` : ''}</Muted>
            <StanceButtons value={stance} onChange={setStance} />
            <T size={14} w="semi" style={{ marginBottom: 6 }}>Reason tags (1–4)</T>
            <TagButtons options={TAG_VOCAB} selected={tags} onToggle={(t) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : tags.length < 4 ? [...tags, t] : tags)} />
            <T size={14} w="semi" style={{ marginBottom: 6, marginTop: 12 }}>In your words (optional)</T>
            <TextArea placeholder="Add a short reason…" value={why} onChangeText={setWhy} />
          </Card>
          {err ? <View style={{ backgroundColor: colors.coralSoft, borderRadius: 10, padding: 12, marginBottom: 12 }}><T size={12}>{err}</T></View> : null}
          <Row style={{ gap: 10 }}>
            <Btn title={busy ? 'Saving…' : 'Submit vote'} disabled={busy || !!blocked} onPress={() => confirmAsync('Submit your vote? You can change it later while voting is open.', submit, 'Submit vote')} />
            <Btn variant="outline" title="Back" onPress={() => go('request', { id: r.id })} />
          </Row>
          <Muted size={12} style={{ marginTop: 12 }}>You can change your vote while voting is open. Your stance, tags and text feed the anonymized explanation summaries.</Muted>
        </View>
      );
    }}</Guard>
  );
}

export function Standing() {
  const { params, go, wide, tick, role } = useApp();
  const st = useAsync(async () => {
    const [r, t] = await Promise.all([api.request(params.id), api.tally(params.id)]);
    return { r, t };
  }, [params.id, tick]);
  return (
    <Guard s={st}>{({ r, t }) => {
      const stud = t.kind === 'student';
      const rows: [string, 'executive' | 'faculty' | 'student', string][] = [
        ['Executive', 'executive', colors.ink],
        ['Faculty', 'faculty', colors.teal],
        ['Student', 'student', colors.coral],
      ];
      const pct = (n?: number) => Math.round((n ?? 0) * 100);
      const heroColor = t.threshold_met ? colors.green : (t.weighted_pct < t.threshold_pct ? colors.amber : colors.ink);
      return (
        <View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 8, flexWrap: 'wrap' }}>
            <View>
              <Muted size={13}>Policy {r.policies?.code} · {r.voting_closes_at ? `closes ${fmt(r.voting_closes_at)}` : r.title}</Muted>
              <Serif size={28}>Where the vote stands</Serif>
            </View>
            <Row style={{ gap: 8 }}>
              <Chip>{stud ? 'Student-initiated' : 'Admin/Faculty-initiated'}</Chip>
              <Btn sm variant="outline" title="Request" onPress={() => go('request', { id: r.id })} />
            </Row>
          </View>

          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 24, borderWidth: 1, borderColor: colors.border, marginBottom: 20, alignItems: 'center', maxWidth: '100%', ...(shadow as object) }}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 56, lineHeight: 62, color: heroColor }}>{t.weighted_pct}%</Text>
            <Muted size={13} style={{ marginTop: 4 }}>
              {t.threshold_met
                ? `Support · ${t.threshold_pct}% threshold reached`
                : !t.all_groups_floor_met && t.weighted_pct >= t.threshold_pct
                  ? `Weighted threshold reached · waiting for every required group to reach ${t.floor_pct}% turnout`
                  : `Support · ${t.threshold_pct}% needed to advance`}
            </Muted>
            <Row style={{ gap: 16, justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
              {rows.filter((x) => t.groups[x[1]].required).map(([name, key, color]) => {
                const g = t.groups[key];
                return (
                  <T key={name} size={13} w="med">
                    <Text style={{ color }}>{'● '}</Text>
                    {name} {pct(g.share)}%
                  </T>
                );
              })}
            </Row>
          </View>

          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
            {rows.map(([name, key, color]) => {
              const g = t.groups[key];
              return (
                <View
                  key={key}
                  style={{
                    flex: wide ? 1 : undefined,
                    backgroundColor: '#fff',
                    borderRadius: 14,
                    padding: 18,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderStyle: g.required ? 'solid' : 'dashed',
                    alignItems: 'center',
                  }}
                >
                  <Row style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 10 }}>
                    <T w="semi">{name}</T>
                    <Chip tone={!g.required ? 'neutral' : g.floor_met ? 'green' : 'amber'}>
                      {!g.required ? 'Not required' : g.floor_met ? 'Active' : 'Building'}
                    </Chip>
                  </Row>
                  {g.required ? (
                    <>
                      <Ring label={`${pct(g.share)}%`} color={color} style={{ marginBottom: 10 }} />
                      <T size={13} color={color} w="med">{pct(g.share)}% support</T>
                      <Muted size={12} style={{ marginTop: 4 }}>
                        {g.responders}/{g.size} participated · {pct(g.participation)}%
                      </Muted>
                    </>
                  ) : (
                    <Muted size={13} style={{ textAlign: 'center', marginTop: 16 }}>
                      Not required for this request.
                    </Muted>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      );
    }}</Guard>
  );
}
