import React, { ReactNode, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleProp, ViewStyle, TextStyle, Animated, Platform, Pressable } from 'react-native';
import { fonts, FontKey, radius, shadow, shadowSoft } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';

/* ---------- text ---------- */
export function T({
  children, size = 14, w = 'reg', color, style, lh, numberOfLines, onPress,
}: {
  children?: ReactNode; size?: number; w?: FontKey; color?: string; style?: StyleProp<TextStyle>; lh?: number; numberOfLines?: number; onPress?: () => void;
}) {
  const { colors } = useTheme();
  const c = color ?? colors.ink;
  return (
    <Text onPress={onPress} numberOfLines={numberOfLines} style={[{ fontFamily: fonts[w], fontSize: size, color: c, lineHeight: lh ?? Math.round(size * 1.4) }, style]}>
      {children}
    </Text>
  );
}
export function Serif({ children, size = 28, color, italic = false, style }: {
  children?: ReactNode; size?: number; color?: string; italic?: boolean; style?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();
  const c = color ?? colors.ink;
  return (
    <Text style={[{ fontFamily: italic ? fonts.serifItalic : fonts.serif, fontSize: size, color: c, lineHeight: Math.round(size * 1.12), letterSpacing: -0.3 }, style]}>
      {children}
    </Text>
  );
}
export function Muted(p: { children?: ReactNode; size?: number; style?: StyleProp<TextStyle>; lh?: number; numberOfLines?: number }) {
  const { colors } = useTheme();
  return <T {...p} color={colors.muted} />;
}
export function Kicker({ children, style }: { children?: ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useTheme();
  return <T size={10} w="bold" color={colors.muted} style={[{ letterSpacing: 1.1, textTransform: 'uppercase', marginBottom: 6 }, style]}>{children}</T>;
}

/* ---------- surfaces ---------- */
type CardTone = 'default' | 'amber' | 'coral' | 'tint' | 'plain';
export function Card({ children, style, tone = 'default', dashed }: {
  children?: ReactNode; style?: StyleProp<ViewStyle>; tone?: CardTone; dashed?: boolean;
}) {
  const { colors } = useTheme();
  const map: Record<CardTone, [string, string]> = {
    default: [colors.white, colors.border],
    plain: [colors.white, colors.border],
    amber: [colors.amberSoft, colors.amberBorder],
    coral: [colors.coralSoft, colors.redBorder],
    tint: [colors.tint, colors.tintBorder],
  };
  const [bg, bd] = map[tone];
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radius.lg, borderWidth: 1, borderColor: bd, borderStyle: dashed ? 'dashed' : 'solid', padding: 18, maxWidth: '100%', overflow: 'hidden' }, tone === 'default' ? shadow : null, style]}>
      {children}
    </View>
  );
}

/* ---------- chips ---------- */
export type ChipTone = 'neutral' | 'green' | 'coral' | 'amber';
export function Chip({ children, tone = 'neutral', style }: { children?: ReactNode; tone?: ChipTone; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const map: Record<ChipTone, [string, string]> = {
    neutral: [colors.track, colors.muted],
    green: [colors.greenSoft, colors.green],
    coral: [colors.coralSoft, colors.coral],
    amber: [colors.amberSoft, colors.amber],
  };
  const [bg, fg] = map[tone];
  return (
    <View style={[{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 }, style]}>
      <T size={11} w="semi" color={fg} style={{ letterSpacing: 0.2 }}>{children}</T>
    </View>
  );
}

/* ---------- buttons ---------- */
type BtnVariant = 'black' | 'outline' | 'green' | 'red';
export function Btn({ title, onPress, variant = 'black', sm = false, block = false, disabled = false, style }: {
  title: string; onPress?: () => void; variant?: BtnVariant; sm?: boolean; block?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const map: Record<BtnVariant, { bg: string; fg: string; bd?: string }> = {
    black: { bg: colors.ink, fg: '#fff' },
    outline: { bg: 'transparent', fg: colors.ink, bd: colors.border },
    green: { bg: colors.green, fg: '#fff' },
    red: { bg: '#fff', fg: colors.red, bd: colors.redBorder },
  };
  const s = map[variant];
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      disabled={disabled}
      onPress={onPress}
      style={[{
        backgroundColor: s.bg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
        paddingVertical: sm ? 9 : 13, paddingHorizontal: sm ? 16 : 22, borderWidth: s.bd ? 1.5 : 0, borderColor: s.bd || 'transparent',
        alignSelf: block ? 'stretch' : 'flex-start', opacity: disabled ? 0.45 : 1, minHeight: sm ? 36 : 44,
      }, style]}
    >
      <T size={sm ? 13 : 14} w="semi" color={s.fg} style={{ letterSpacing: 0.15 }}>{title}</T>
    </TouchableOpacity>
  );
}

/* ---------- inputs ---------- */
export function Field({ icon, placeholder, value, onChangeText, secure, multiline, style, keyboardType }: {
  icon?: string; placeholder?: string; value?: string; onChangeText?: (v: string) => void; secure?: boolean; multiline?: boolean;
  style?: StyleProp<ViewStyle>; keyboardType?: any;
}) {
  const { colors } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 12, justifyContent: 'center' }, style]}>
      {icon ? <Text style={{ position: 'absolute', left: 14, zIndex: 2, fontSize: 14, color: colors.muted, top: multiline ? 13 : undefined }}>{icon}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A5A49D"
        secureTextEntry={secure}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize="none"
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={{
          fontFamily: fonts.reg, fontSize: 14, color: colors.ink, borderRadius: radius.md, borderWidth: 1.5,
          borderColor: focus ? colors.ink : colors.border, backgroundColor: focus ? '#fff' : colors.field,
          paddingVertical: 12, paddingRight: 14, paddingLeft: icon ? 40 : 14, minHeight: multiline ? 72 : 46,
        }}
      />
    </View>
  );
}
export function TextArea({ value, onChangeText, placeholder, defaultValue, enableGrammar = true }: {
  value?: string; onChangeText?: (v: string) => void; placeholder?: string; defaultValue?: string; enableGrammar?: boolean;
}) {
  const { colors } = useTheme();
  const [focus, setFocus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');

  const runGrammar = async () => {
    if (!onChangeText) return;
    const raw = value ?? '';
    if (!raw.trim()) { setHint('Enter some text first.'); return; }
    setBusy(true); setHint('');
    try {
      const { fixGrammar } = await import('../lib/grammar');
      const result = await fixGrammar(raw);
      onChangeText(result.text);
      if (result.changes === 0) setHint('Grammar looks good.');
      else setHint(`Fixed ${result.changes} issue${result.changes === 1 ? '' : 's'}.`);
    } catch {
      setHint('Could not check grammar. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginBottom: 4 }}>
      <TextInput
        value={value} defaultValue={defaultValue} onChangeText={(t) => { setHint(''); onChangeText?.(t); }} placeholder={placeholder} placeholderTextColor="#A5A49D" multiline
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} textAlignVertical="top"
        style={{
          fontFamily: fonts.reg, fontSize: 13, color: colors.ink, minHeight: 72, paddingVertical: 11, paddingHorizontal: 13, borderRadius: radius.md,
          borderWidth: 1.5, borderColor: focus ? colors.ink : colors.border, backgroundColor: focus ? '#fff' : colors.field,
        }}
      />
      {enableGrammar ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 8, flexWrap: 'wrap' }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Check and fix grammar"
            disabled={busy}
            onPress={() => { void runGrammar(); }}
            style={{
              paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
              borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.track, opacity: busy ? 0.6 : 1,
            }}
          >
            <T size={12} w="semi">{busy ? 'Checking…' : 'Fix grammar'}</T>
          </TouchableOpacity>
          {hint ? <T size={11} color={colors.muted} style={{ flex: 1 }}>{hint}</T> : null}
        </View>
      ) : null}
    </View>
  );
}

export function StanceButtons({ value, onChange, yes = 'Yes', no = 'No' }: { value: 'yes' | 'no'; onChange: (v: 'yes' | 'no') => void; yes?: string; no?: string }) {
  const { colors } = useTheme();
  const b = (k: 'yes' | 'no', label: string) => {
    const sel = value === k;
    const c = k === 'yes' ? colors.green : colors.coral;
    return (
      <TouchableOpacity
        key={k} onPress={() => onChange(k)} activeOpacity={0.8}
        style={{ flex: 1, padding: 14, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center',
          borderColor: sel ? c : colors.border, backgroundColor: sel ? (k === 'yes' ? colors.tint : colors.coralSoft) : '#fff' }}
      >
        <T size={15} w="semi" color={sel ? c : colors.ink}>{label}</T>
      </TouchableOpacity>
    );
  };
  return <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}>{b('yes', yes)}{b('no', no)}</View>;
}
export function TagButtons({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (t: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginVertical: 10 }}>
      {options.map((t) => {
        const sel = selected.includes(t);
        return (
          <TouchableOpacity key={t} onPress={() => onToggle(t)} activeOpacity={0.8}
            style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, borderColor: sel ? colors.ink : colors.border, backgroundColor: sel ? colors.ink : '#fff' }}>
            <T size={12} w="med" color={sel ? '#fff' : colors.ink}>{t}</T>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/* ---------- data viz ---------- */
export function Progress({ value, amber = false, style }: { value: number; amber?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ height: 8, borderRadius: 999, backgroundColor: colors.track, overflow: 'hidden', marginTop: 14, marginBottom: 7 }, style]}>
      <View style={{ height: '100%', width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: amber ? colors.yellow : colors.teal, borderRadius: 999 }} />
    </View>
  );
}
export function ProgressLabels({ a, b, left, right }: { a?: string; b?: string; left?: string; right?: string }) {
  const { colors } = useTheme();
  const L = left ?? a ?? '';
  const R = right ?? b ?? '';
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T size={10} color={colors.muted}>{L}</T>
      <T size={10} color={colors.muted}>{R}</T>
    </View>
  );
}
export function Metric({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 72, maxWidth: '100%', flexShrink: 1, backgroundColor: colors.cream, borderRadius: radius.md, padding: 11 }}>
      <T size={18} w="bold" style={{ marginBottom: 2 }}>{value}</T>
      <T size={10} color={colors.muted} lh={14}>{label}</T>
    </View>
  );
}
export function MiniRow({ a, b }: { a: string; b: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <T size={11} color={colors.muted}>{a}</T>
      <T size={11} w="bold" style={{ textAlign: 'right' }}>{b}</T>
    </View>
  );
}
export function RuleCallout({ bold, text }: { bold: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ borderLeftWidth: 3, borderLeftColor: colors.coral, paddingVertical: 8, paddingLeft: 11, marginTop: 14 }}>
      <T size={11} color={colors.muted} lh={16}><T size={11} w="bold">{bold}</T> {text}</T>
    </View>
  );
}
export function Ring({ label, color, size = 64, style }: { label: string; color: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 5, borderColor: color, borderTopColor: 'transparent', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, style]}>
      <T size={14} w="bold">{label}</T>
    </View>
  );
}

/* ---------- misc ---------- */
export function LogoDots({ size = 12 }: { size?: number }) {
  const { colors } = useTheme();
  const d = (c: string, ml = 0) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c, marginLeft: ml }} />;
  return <View style={{ flexDirection: 'row' }}>{d(colors.yellow)}{d(colors.teal, -3)}{d(colors.coral, -3)}</View>;
}
export const Row = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', maxWidth: '100%' }, style]}>{children}</View>
);
export function StepDots({ states }: { states: ('done' | 'active' | 'todo')[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 5, marginBottom: 20 }}>
      {states.map((s, i) => <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: s === 'done' ? colors.green : s === 'active' ? colors.ink : colors.border }} />)}
    </View>
  );
}
export function ProgressSteps({ steps }: { steps: { label: string; state: 'done' | 'current' | 'todo' }[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 24 }}>
      {steps.map((s) => (
        <View key={s.label} style={{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: s.state === 'done' ? colors.greenSoft : s.state === 'current' ? colors.ink : colors.track }}>
          <T size={12} w="med" color={s.state === 'done' ? colors.green : s.state === 'current' ? '#fff' : colors.muted}>{s.state === 'done' ? '✓ ' : ''}{s.label}</T>
        </View>
      ))}
    </View>
  );
}
export function Split({ wide, a, b, ratio = [1.25, 0.75], gap = 14, style }: { wide: boolean; a: ReactNode; b: ReactNode; ratio?: [number, number]; gap?: number; style?: StyleProp<ViewStyle> }) {
  const r0 = Math.max(ratio[0], 0.01);
  const r1 = Math.max(ratio[1], 0.01);
  return (
    <View style={[{ flexDirection: wide ? 'row' : 'column', gap, alignItems: 'stretch', width: '100%', maxWidth: '100%', flexWrap: wide ? 'nowrap' : 'wrap' }, style]}>
      <View style={wide ? { flex: r0, flexBasis: 0, minWidth: 0, maxWidth: '100%' } : { width: '100%', maxWidth: '100%' }}>{a}</View>
      <View style={wide ? { flex: r1, flexBasis: 0, minWidth: 0, maxWidth: '100%' } : { width: '100%', maxWidth: '100%', marginTop: wide ? 0 : 0 }}>{b}</View>
    </View>
  );
}
export function Check({ children }: { children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
      <T size={13} color={colors.green}>✓</T>
      <View style={{ flex: 1 }}><T size={13} lh={19}>{children}</T></View>
    </View>
  );
}


/* ---------- premium interactions ---------- */
export function HoverPress({
  children, onPress, style, disabled,
}: {
  children?: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const scale = React.useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, friction: 7, tension: 160 }).start();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => to(1.02)}
      onHoverOut={() => to(1)}
      onPressIn={() => to(0.98)}
      onPressOut={() => to(1)}
      style={style as any}
    >
      <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
    </Pressable>
  );
}

export function GlassCard({
  children, style, onPress,
}: {
  children?: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void;
}) {
  const { glass } = useTheme();
  const body = (
    <View style={[{ borderRadius: radius.lg, padding: 18, overflow: 'hidden', width: '100%', maxWidth: '100%', minWidth: 0, ...(glass as object), ...(shadowSoft as object) }, style]}>
      {children}
    </View>
  );
  if (onPress) return <HoverPress onPress={onPress}>{body}</HoverPress>;
  return body;
}
