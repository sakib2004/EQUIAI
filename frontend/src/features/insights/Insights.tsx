import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { fonts } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { Btn, Card, Chip, Muted, Ring, Row, Serif, Split, T } from '../../components/Ui';
import { Empty, Guard } from '../../components/States';
import { api } from '../../lib/api';
import { cap, tagLabel, useApp, useAsync } from '../../lib/ctx';

export default function Why() {
  const { colors } = useTheme();
  const { params, go, mid, tick } = useApp();
  const [mode, setMode] = useState<'one' | 'policy'>('one');
  const [sel, setSel] = useState(0);
  const st = useAsync(async () => {
    let id: string | undefined = params?.id;
    const reqs = await api.requests();
    if (!id) id = reqs.find((r) => r.status !== 'scope_review')?.id ?? reqs[0]?.id;
    if (!id) return null;
    const [r, resp, ins] = await Promise.all([api.request(id), api.responses(id), api.insights(id)]);
    return { r, resp, ins, reqs };
  }, [params?.id, tick]);

  return (
    <View style={{ width: '100%', maxWidth: '100%', minWidth: 0 }}>
      <Muted size={13} style={{ marginBottom: 4 }}>Anonymized: no response is linked to a person</Muted>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 8, flexWrap: 'wrap' }}>
        <Serif size={28}>Why this result</Serif>
        <Row style={{ gap: 8 }}>
          <Btn sm variant={mode === 'one' ? 'black' : 'outline'} title="One response" onPress={() => setMode('one')} />
          <Btn sm variant={mode === 'policy' ? 'black' : 'outline'} title="Whole policy" onPress={() => setMode('policy')} />
        </Row>
      </View>
      <Guard s={st}>{(d) => {
        if (!d) return <Empty title="No requests yet" text="Explanations appear here once a request has responses." />;
        const { r, resp, ins, reqs } = d;
        const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
        const cur = resp[Math.min(sel, Math.max(0, resp.length - 1))];
        return (
          <View>
            <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {reqs.filter((x) => x.status !== 'scope_review').slice(0, 6).map((x) => (
                <TouchableOpacity key={x.id} onPress={() => { setSel(0); go('why', { id: x.id }); }} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: x.id === r.id ? colors.ink : colors.border, backgroundColor: x.id === r.id ? colors.ink : '#fff' }}>
                  <T size={12} w="med" color={x.id === r.id ? '#fff' : colors.ink}>{x.policies?.code} · {x.title}</T>
                </TouchableOpacity>
              ))}
            </Row>
            {mode === 'one' ? (
              resp.length === 0 ? <Empty title="No responses yet" text="Responses to this request will appear here, anonymized." /> : (
                <Split wide={mid} ratio={[1.4, 1]} gap={20}
                  a={<>
                    <Card style={{ marginBottom: 12 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}><Chip>● {cap(cur.role)} response</Chip><Chip tone={cur.stance === 'yes' ? 'green' : 'coral'}>● {cur.stance === 'yes' ? 'Yes' : 'No'}</Chip></View>
                      <Text style={{ fontFamily: fonts.serif, fontSize: 17, lineHeight: 26, color: colors.ink }}>{cur.reasoning ? `“${cur.reasoning}”` : 'No written reasoning was given.'}</Text>
                      <Muted size={12} style={{ marginTop: 10 }}>Tags: {cur.tags.map(tagLabel).join(', ')}</Muted>
                    </Card>
                    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                      {resp.map((x, i) => <TouchableOpacity key={x.id} onPress={() => setSel(i)} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: i === sel ? colors.ink : colors.track }}><T size={11} w="med" color={i === sel ? '#fff' : colors.muted}>#{i + 1} {x.stance}</T></TouchableOpacity>)}
                    </Row>
                  </>}
                  b={<Card style={{ width: '100%', minWidth: 0 }}>
                    <Serif size={16} style={{ marginBottom: 10 }}>What pushed it</Serif>
                    {cur.phrase_scores && cur.phrase_scores.length ? <>
                      <Muted size={12} style={{ marginBottom: 10 }}>{(cur.method ?? '').toUpperCase()} · model {cur.model_version ?? 'unknown'}. Right = toward yes.</Muted>
                      {cur.phrase_scores.map((p) => <View key={p.phrase} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}><View style={{ flex: 1 }}><T size={13}>“{p.phrase}”</T></View><T size={13} w="semi" color={p.score >= 0 ? colors.green : colors.red}>{p.score >= 0 ? '+' : '−'}{Math.abs(p.score).toFixed(2)}</T></View>)}
                    </> : <Muted size={13} lh={19}>The EquiAI classifier has not scored this response yet. Phrase-level SHAP/LIME contributions are written by the classifier service to <T size={13} w="semi">response_explanations</T> and will appear here.</Muted>}
                  </Card>}
                />
              )
            ) : (
              <View style={{ flexDirection: mid ? 'row' : 'column', gap: 14 }}>
                <Card style={{ flex: mid ? 1 : undefined, alignItems: 'center' }}><Ring label={ins.student_n ? `${pct(ins.student_yes, ins.student_n)}%` : '—'} color={colors.green} style={{ marginBottom: 8 }} /><T size={13} style={{ textAlign: 'center' }}>students supported the change</T><Muted size={12}>{ins.student_yes} of {ins.student_n}</Muted></Card>
                <Card style={{ flex: mid ? 1 : undefined, alignItems: 'center' }}><Ring label={ins.no_total && ins.no_tag_n ? `${pct(ins.no_tag_n, ins.no_total)}%` : '—'} color={colors.coral} style={{ marginBottom: 8 }} /><T size={13} style={{ textAlign: 'center' }}>{ins.no_tag ? `of oppose responses cited ${tagLabel(ins.no_tag)}` : 'no oppose responses yet'}</T><Muted size={12}>{ins.no_tag_n ?? 0} of {ins.no_total}</Muted></Card>
                <Card style={{ flex: mid ? 1 : undefined, alignItems: 'center' }}><Ring label={ins.fac_n && ins.fac_tag_n ? `${pct(ins.fac_tag_n, ins.fac_n)}%` : '—'} color={colors.ink} style={{ marginBottom: 8 }} /><T size={13} style={{ textAlign: 'center' }}>{ins.fac_tag ? `of faculty tagged ${tagLabel(ins.fac_tag)}` : 'no faculty responses yet'}</T><Muted size={12}>{ins.fac_tag_n ?? 0} of {ins.fac_n}</Muted></Card>
              </View>
            )}
          </View>
        );
      }}</Guard>
    </View>
  );
}
