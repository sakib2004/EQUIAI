import React, { useEffect, useRef } from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { radius, shadow, shadowSoft } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { Btn, Chip, GlassCard, HoverPress, Kicker, Muted, Progress, ProgressLabels, Row, Serif, T } from '../../components/Ui';
import { Guard } from '../../components/States';
import { api, Req, Role, Status, Tally } from '../../lib/api';
import { fmt, fmtDay, ROLE_LABEL, STATUS, useApp, useAsync } from '../../lib/ctx';

const INTRO: Record<Role, string> = {
  student: 'Your voice shapes policy through participation and reasoning',
  faculty: 'Review evidence, vote, and add academic context',
  executive: 'Prioritize open votes and monitor institutional approvals',
  admin: 'Validate requests, approve qualified results, and manage handoffs',
};
const TITLE: Record<Role, string> = {
  student: 'Student dashboard',
  faculty: 'Faculty dashboard',
  executive: 'Executive dashboard',
  admin: 'Administration overview',
};

function stageLine(r: Req) {
  switch (r.status) {
    case 'scope_review': return 'Awaiting Admin scope check.';
    case 'voting': return `Closes ${fmtDay(r.voting_closes_at)}.`;
    case 'threshold_met': return `Reached ${fmtDay(r.threshold_met_at)}. Admin review.`;
    case 'exec_review': return 'Awaiting Executive Committee.';
    case 'ready_to_publish': return 'Ready to publish.';
    case 'live': return `Live since ${fmtDay(r.effective_at)}.`;
    default: return '';
  }
}

function FadeIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 420, delay, useNativeDriver: true }).start();
  }, [a, delay]);
  return (
    <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

function StatPill({ value, label, accent }: { value: string; label: string; accent?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 120, padding: 16, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, ...(shadowSoft as object) }}>
      <T size={26} w="semi" color={accent || colors.ink} style={{ letterSpacing: -0.5 }}>{value}</T>
      <Muted size={11} style={{ marginTop: 4 }}>{label}</Muted>
    </View>
  );
}

export default function Dashboard() {
  const { colors, glass, dark, toggleDark } = useTheme();

  const { role, name, go, wide, mid, tick } = useApp();
  const st = useAsync(async () => {
    await api.closeExpired();
    const [reqs, mine, policies] = await Promise.all([api.requests(), api.myResponses(), api.policies()]);
    const voting = reqs.filter((r) => r.status === 'voting');
    const eligible = voting.filter((r) => role !== 'student' || r.initiator_kind === 'student');
    const voted = new Set(mine.map((m) => m.request_id));
    const todo = role === 'admin' ? undefined : eligible.find((r) => !voted.has(r.id));
    const featured = todo ?? eligible[0] ?? reqs.find((r) => r.status === 'threshold_met');
    const tally: Tally | null = featured ? await api.tally(featured.id) : null;
    return { reqs, featured, todo, tally, policies };
  }, [tick]);

  return (
    <Guard s={st}>{(d) => {
      const { reqs, featured, tally, policies } = d;
      const count = (s: Status) => reqs.filter((r) => r.status === s).length;
      const first = (name || '').split(' ')[0] || 'there';
      const w = (n?: number) => Math.round((n ?? 0) * 100);

      let alert: { label: string; text: string; btn?: string; to?: string; params?: any } = {
        label: 'Up to date',
        text: 'No actions are waiting for you right now.',
      };
      const sr = reqs.find((r) => r.status === 'scope_review');
      const tm = reqs.find((r) => r.status === 'threshold_met');
      const er = reqs.find((r) => r.status === 'exec_review');
      const rp = reqs.find((r) => r.status === 'ready_to_publish');
      if (role === 'admin' && tm) alert = { label: 'Admin Review required', text: `“${tm.title}” has completed the required group participation and reached the weighted support threshold. Review the results before sending it forward.`, btn: 'Review checklist', to: 'approve', params: { id: tm.id } };
      else if (role === 'admin' && sr) alert = { label: 'Scope review needed', text: `“${sr.title}” is waiting before voting can open.`, btn: 'Open request', to: 'request', params: { id: sr.id } };
      else if (role === 'admin' && rp) alert = { label: 'Ready to publish', text: `“${rp.title}” is approved. Set the effective date and publish.`, btn: 'Open request', to: 'request', params: { id: rp.id } };
      else if (role === 'executive' && er) alert = { label: 'Decision due', text: `“${er.title}” awaits an Executive Committee decision.`, btn: 'Open decision', to: 'committee', params: { id: er.id } };
      else if (role !== 'admin' && d.todo) alert = { label: 'Your vote is open', text: `“${d.todo.title}” is open. Cast or update your stance.`, btn: 'Cast vote', to: 'vote', params: { id: d.todo.id } };

      const support = tally?.weighted_pct ?? 0;
      const need = tally?.threshold_pct ?? 60;

      return (
        <View style={{ width: '100%', maxWidth: '100%', minWidth: 0, paddingBottom: 56 }}>
          {/* Ambient gradient orbs */}
          <View pointerEvents="none" style={{ position: 'absolute', top: -40, right: -20, width: 220, height: 220, borderRadius: 110, backgroundColor: colors.teal, opacity: 0.12 }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 120, left: -60, width: 180, height: 180, borderRadius: 90, backgroundColor: colors.coral, opacity: 0.1 }} />
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 40, right: 40, width: 160, height: 160, borderRadius: 80, backgroundColor: colors.gold, opacity: 0.12 }} />

          <FadeIn>
            <Muted size={13} style={{ marginBottom: 4 }}>Good day, {first}</Muted>
            <View style={{ flexDirection: wide ? 'row' : 'column', justifyContent: 'space-between', gap: 16, marginBottom: 22 }}>
              <View style={{ flex: 1 }}>
                <Serif size={wide ? 34 : 28} style={{ marginBottom: 6 }}>{TITLE[role]}</Serif>
                <Muted size={14} lh={21}>{INTRO[role]}</Muted>
              </View>
              <Row style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <HoverPress onPress={() => go('requests', { filter: role === 'admin' || role === 'executive' ? 'action' : undefined })}>
                  <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: colors.border, ...(shadowSoft as object) }}>
                    <T size={12} w="semi">{count('scope_review') + count('threshold_met') + count('ready_to_publish')} need action</T>
                    <Muted size={11}>{count('voting')} in the pipeline</Muted>
                  </View>
                </HoverPress>
                <Btn title="+ New request" onPress={() => go('new')} />
              </Row>
            </View>
          </FadeIn>

          {/* Alert glass banner */}
          <FadeIn delay={60}>
            <GlassCard style={{ marginBottom: 18, borderColor: alert.btn ? 'rgba(224,122,95,0.35)' : 'rgba(107,184,168,0.35)' }}>
              <Row style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                <View style={{ flex: 1, minWidth: 200 }}>
                  <Chip tone={alert.btn ? 'amber' : 'green'} style={{ marginBottom: 8 }}>● {alert.label}</Chip>
                  <T size={14} lh={21}>{alert.text}</T>
                </View>
                {alert.btn && alert.to ? (
                  <Btn title={alert.btn} onPress={() => go(alert.to!, alert.params)} />
                ) : null}
              </Row>
            </GlassCard>
          </FadeIn>

          {/* Analytics row */}
          <FadeIn delay={100}>
            <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: 12, marginBottom: 18, width: '100%' }}>
              <StatPill value={String(count('voting'))} label="Live votes" accent={colors.teal} />
              <StatPill value={String(count('threshold_met') + count('exec_review'))} label="In review" accent={colors.amber} />
              <StatPill value={String(count('live'))} label="Published" accent={colors.green} />
              <StatPill value={String(policies?.length ?? 0)} label="Policies" />
            </View>
          </FadeIn>

          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, marginBottom: 22, width: '100%', alignSelf: 'stretch' }}>
            {/* Main analytics card */}
            <View style={{ flex: wide ? 1.6 : undefined, width: wide ? undefined : '100%', minWidth: 0 }}>
            <FadeIn delay={140}>
              <GlassCard style={{ minHeight: 220, width: '100%' }}>
                <Kicker>Live decision</Kicker>
                {featured && tally ? (
                  <>
                    <Serif size={22} style={{ marginBottom: 4 }}>{featured.policies?.code || 'Policy'} · {featured.title}</Serif>
                    <Muted size={12} style={{ marginBottom: 14 }}>{STATUS[featured.status]?.label}</Muted>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 8 }}>
                      <T size={40} w="semi" color={support >= need ? colors.green : colors.ink} style={{ letterSpacing: -1 }}>{support}%</T>
                      <Muted size={13} style={{ marginBottom: 8 }}>support · {need}% needed</Muted>
                    </View>
                    <Progress value={Math.min(100, support)} style={{ marginBottom: 6 }} />
                    <ProgressLabels left={`${support}% support`} right={`${need} needed`} />
                    <View style={{ marginTop: 14, gap: 6 }}>
                      {(['executive', 'faculty', 'student'] as const).map((k) => {
                        const g = tally.groups[k];
                        if (!g) return null;
                        const color = k === 'executive' ? colors.ink : k === 'faculty' ? colors.teal : colors.coral;
                        return (
                          <Row key={k} style={{ justifyContent: 'space-between' }}>
                            <T size={12} color={color}>● {ROLE_LABEL[k]}</T>
                            <T size={12} w="med">
                              {!g.required ? 'not required' : `${w(g.share)}% support · ${w(g.participation)}% turnout`}
                            </T>
                          </Row>
                        );
                      })}
                    </View>
                    <Btn sm variant="outline" title="See full vote breakdown" onPress={() => go('standing', { id: featured.id })} style={{ marginTop: 16 }} />
                  </>
                ) : (
                  <>
                    <Serif size={22} style={{ marginBottom: 8 }}>No live decision</Serif>
                    <Muted size={13} lh={20}>When a request is in voting or at threshold, analytics will appear here.</Muted>
                    <Btn sm variant="outline" title="Browse requests" onPress={() => go('requests')} style={{ marginTop: 14 }} />
                  </>
                )}
              </GlassCard>
            </FadeIn>
            </View>

            {/* Side insight */}
            <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', minWidth: 0 }}>
            <FadeIn delay={180}>
              <GlassCard style={{ minHeight: 220, width: '100%' }}>
                <Kicker>Quick actions</Kicker>
                <Serif size={20} style={{ marginBottom: 12 }}>Stay in the loop</Serif>
                {[
                  ['Track requests', 'requests', undefined],
                  ['Policies', 'policies', undefined],
                  ['Feedback & rewards', 'feedback', undefined],
                  ...(role === 'admin' ? [['Assign roles', 'assign', undefined] as any] : []),
                  ['Explainability', 'why', featured ? { id: featured.id } : undefined],
                ].map(([label, to, params], i) => (
                  <HoverPress key={String(label)} onPress={() => go(String(to), params)}>
                    <View style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: 'rgba(0,0,0,0.06)' }}>
                      <T size={14} w="med">{String(label)} →</T>
                    </View>
                  </HoverPress>
                ))}
              </GlassCard>
            </FadeIn>
            </View>
          </View>

          {/* Pipeline */}
          <FadeIn delay={220}>
            <Serif size={22} style={{ marginBottom: 6 }}>Operations pipeline</Serif>
            <Muted size={13} style={{ marginBottom: 14 }}>From intake to published policy — each stage is interactive.</Muted>
            <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: 10, width: '100%' }}>
              {(
                [
                  ['Intake', 'scope_review'],
                  ['Voting', 'voting'],
                  ['Admin Review', 'threshold_met'],
                  ['Exec', 'exec_review'],
                  ['Publish', 'ready_to_publish'],
                ] as [string, Status][]
              ).map(([label, status], i) => {
                const items = reqs.filter((r) => r.status === status).slice(0, 2);
                return (
                  <HoverPress key={status} onPress={() => items[0] ? go(status === 'threshold_met' && role === 'admin' ? 'approve' : status === 'exec_review' && role === 'executive' ? 'committee' : 'request', { id: items[0].id }) : go('requests')}>
                    <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', minWidth: wide ? 0 : '100%', minHeight: 120, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, ...(shadowSoft as object) }}>
                      <Muted size={10} style={{ letterSpacing: 0.8, marginBottom: 8 }}>{i + 1} · {label.toUpperCase()}</Muted>
                      {items.length ? items.map((r) => (
                        <View key={r.id} style={{ marginBottom: 8 }}>
                          <T size={13} w="semi" numberOfLines={1}>{r.policies?.code} · {r.title}</T>
                          <Chip tone={STATUS[r.status].tone} style={{ marginTop: 4 }}>{STATUS[r.status].label}</Chip>
                          <Muted size={11} style={{ marginTop: 4 }} numberOfLines={2}>{stageLine(r)}</Muted>
                        </View>
                      )) : (
                        <Muted size={12}>No item yet</Muted>
                      )}
                    </View>
                  </HoverPress>
                );
              })}
            </View>
          </FadeIn>
        </View>
      );
    }}</Guard>
  );
}
