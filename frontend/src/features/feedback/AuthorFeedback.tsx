import React, { useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/theme';
import { Btn, Card, Chip, Kicker, Muted, Row, Serif, T, TextArea } from '../../components/Ui';
import { Empty, Guard } from '../../components/States';
import { api, AnonResponse } from '../../lib/api';
import { confirmAsync, tagLabel, useApp, useAsync } from '../../lib/ctx';
import { moderateText, moderationErrorMessage } from '../../lib/moderation';

type Aspect = 'stance' | 'explanation' | 'tags' | 'overall';
type Action = 'accept' | 'ignore' | 'replace' | 'not_helpful' | 'confirmed';

const ASPECTS: { key: Aspect; label: string; hint: string; actions: { id: Action; label: string; reward: string }[] }[] = [
  {
    key: 'stance',
    label: 'Stance',
    hint: 'Does the yes/no answer help the proposal?',
    actions: [
      { id: 'confirmed', label: 'Confirmed', reward: '+1' },
      { id: 'not_helpful', label: 'Not helpful', reward: '−1' },
      { id: 'ignore', label: 'Ignore', reward: '0' },
    ],
  },
  {
    key: 'explanation',
    label: 'Explanation',
    hint: 'Quality of the written reason',
    actions: [
      { id: 'accept', label: 'Accept', reward: '+1' },
      { id: 'not_helpful', label: 'Not helpful', reward: '−1' },
      { id: 'ignore', label: 'Ignore', reward: '0' },
    ],
  },
  {
    key: 'tags',
    label: 'Tags',
    hint: 'Categorical reasons attached to the vote',
    actions: [
      { id: 'accept', label: 'Accept', reward: '+1' },
      { id: 'replace', label: 'Replace', reward: '0' },
      { id: 'ignore', label: 'Ignore', reward: '0' },
    ],
  },
  {
    key: 'overall',
    label: 'Overall',
    hint: 'Whole contribution as a signal for learning',
    actions: [
      { id: 'accept', label: 'Accept', reward: '+1' },
      { id: 'not_helpful', label: 'Not helpful', reward: '−1' },
      { id: 'ignore', label: 'Ignore', reward: '0' },
    ],
  },
];

export default function AuthorFeedback() {
  const { params, go, role, userId, toast, tick, refresh } = useApp();
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [local, setLocal] = useState<Record<string, Action>>({});

  const st = useAsync(async () => {
    let id: string | undefined = params?.id;
    const reqs = await api.requests();
    const mine = reqs.filter((r) => r.initiator_id === userId || role === 'admin' || role === 'executive');
    if (!id) id = mine[0]?.id ?? reqs[0]?.id;
    if (!id) return null;
    const [r, resp, fb, sum] = await Promise.all([
      api.request(id),
      api.responses(id),
      api.listAuthorFeedback(id).catch(() => []),
      api.authorFeedbackSummary(id).catch(() => ({ total_reward: 0, feedback_count: 0, avg_reward: 0 })),
    ]);
    return { r, resp, fb, sum, mine: mine.length ? mine : reqs };
  }, [params?.id, tick, userId, role]);

  const canAuthor = (initiatorId?: string) =>
    !!initiatorId && (initiatorId === userId || role === 'admin');

  const submit = async (responseId: string, aspect: Aspect, action: Action) => {
    if (!st.data?.r?.id) return;
    const mod = moderateText(note);
    if (!mod.ok) {
      toast(moderationErrorMessage(mod));
      return;
    }
    setBusy(true);
    try {
      const reward = await api.submitAuthorFeedback({
        request: st.data.r.id,
        response: responseId,
        aspect,
        action,
        note: note.trim() || undefined,
      });
      setLocal((m) => ({ ...m, [`${responseId}:${aspect}`]: action }));
      toast(`Feedback saved · reward ${reward > 0 ? '+' : ''}${reward}`);
      refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save feedback');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Kicker>Author only</Kicker>
      <Serif size={28} style={{ marginBottom: 6 }}>Feedback & rewards</Serif>
      <Muted size={13} lh={20} style={{ marginBottom: 16 }}>
        Rate anonymized responses on your request. Signals are author-only (+1 / 0 / −1) and support later learning without exposing voter identity.
      </Muted>

      <Guard s={st}>{(d) => {
        if (!d) {
          return <Empty title="No requests yet" text="When you create a request and people respond, you can rate those contributions here." />;
        }
        const { r, resp, sum, mine } = d;
        const allowed = canAuthor(r.initiator_id);
        const cur: AnonResponse | undefined = resp[Math.min(idx, Math.max(0, resp.length - 1))];
        const prior = (aspect: Aspect) =>
          local[`${cur?.id}:${aspect}`] ||
          (d.fb as any[]).find((f) => f.response_id === cur?.id && f.aspect === aspect)?.action;

        return (
          <View>
            <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {mine.slice(0, 8).map((x: any) => (
                <TouchableOpacity
                  key={x.id}
                  onPress={() => { setIdx(0); go('feedback', { id: x.id }); }}
                  style={{
                    paddingVertical: 6,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: x.id === r.id ? colors.ink : colors.border,
                    backgroundColor: x.id === r.id ? colors.ink : '#fff',
                  }}
                >
                  <T size={12} w="med" color={x.id === r.id ? '#fff' : colors.muted}>
                    {x.policies?.code || 'Request'} · {(x.title || '').slice(0, 28)}
                  </T>
                </TouchableOpacity>
              ))}
            </Row>

            <Card tone="tint" style={{ marginBottom: 16 }}>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <View>
                  <T size={12} w="semi">Reward summary</T>
                  <Muted size={12}>Signals recorded for this request</Muted>
                </View>
                <Row style={{ gap: 16 }}>
                  <View style={{ alignItems: 'center' }}>
                    <T size={18} w="semi">{String(sum.total_reward ?? 0)}</T>
                    <Muted size={11}>total</Muted>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <T size={18} w="semi">{String(sum.feedback_count ?? 0)}</T>
                    <Muted size={11}>entries</Muted>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <T size={18} w="semi">{String(sum.avg_reward ?? 0)}</T>
                    <Muted size={11}>average</Muted>
                  </View>
                </Row>
              </Row>
            </Card>

            {!allowed ? (
              <Card tone="amber" style={{ marginBottom: 16 }}>
                <T size={13}>Only the request author (or Admin) can submit feedback on this request.</T>
              </Card>
            ) : null}

            {!resp.length ? (
              <Empty title="No responses yet" text="Feedback becomes available after votes are cast." />
            ) : (
              <>
                <Row style={{ justifyContent: 'space-between', marginBottom: 10, alignItems: 'center' }}>
                  <T size={13} w="semi">Response {Math.min(idx + 1, resp.length)} of {resp.length}</T>
                  <Row style={{ gap: 8 }}>
                    <Btn sm variant="outline" title="Previous" disabled={idx <= 0} onPress={() => setIdx((i) => Math.max(0, i - 1))} />
                    <Btn sm variant="outline" title="Next" disabled={idx >= resp.length - 1} onPress={() => setIdx((i) => Math.min(resp.length - 1, i + 1))} />
                  </Row>
                </Row>

                {cur ? (
                  <Card style={{ marginBottom: 16 }}>
                    <Row style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                      <Chip tone={cur.stance === 'yes' ? 'green' : 'coral'}>
                        ● {cur.stance === 'yes' ? 'Yes' : 'No'}
                      </Chip>
                      <Chip>{cur.role}</Chip>
                      <Muted size={12}>Anonymized contribution</Muted>
                    </Row>
                    {cur.tags?.length ? (
                      <T size={12} color={colors.muted} style={{ marginBottom: 8 }}>
                        {cur.tags.map(tagLabel).join(' · ')}
                      </T>
                    ) : null}
                    {cur.reasoning ? (
                      <T size={14} lh={20} style={{ marginBottom: 12 }}>{cur.reasoning}</T>
                    ) : (
                      <Muted size={13} style={{ marginBottom: 12 }}>No written explanation.</Muted>
                    )}

                    {ASPECTS.map((block) => (
                      <View key={block.key} style={{ marginBottom: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                        <T size={13} w="semi">{block.label}</T>
                        <Muted size={12} style={{ marginBottom: 8 }}>{block.hint}</Muted>
                        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
                          {block.actions.map((a) => {
                            const sel = prior(block.key) === a.id;
                            return (
                              <TouchableOpacity
                                key={a.id}
                                disabled={!allowed || busy}
                                onPress={() => confirmAsync(`Record “${a.label}” for ${block.label}? Reward ${a.reward}.`, () => submit(cur.id, block.key, a.id), 'Save feedback')}
                                style={{
                                  paddingVertical: 8,
                                  paddingHorizontal: 12,
                                  borderRadius: 999,
                                  borderWidth: 1.5,
                                  borderColor: sel ? colors.ink : colors.border,
                                  backgroundColor: sel ? colors.ink : '#fff',
                                  opacity: !allowed ? 0.5 : 1,
                                }}
                              >
                                <T size={12} w="semi" color={sel ? '#fff' : colors.muted}>
                                  {a.label} · {a.reward}
                                </T>
                              </TouchableOpacity>
                            );
                          })}
                        </Row>
                      </View>
                    ))}

                    <T size={12} w="semi" style={{ marginBottom: 6 }}>Optional note</T>
                    <TextArea value={note} onChangeText={setNote} placeholder="Private note for this feedback (optional)" />
                    <Btn sm variant="outline" title="View request" onPress={() => go('request', { id: r.id })} style={{ marginTop: 12 }} />
                  </Card>
                ) : null}
              </>
            )}
          </View>
        );
      }}</Guard>
    </View>
  );
}
