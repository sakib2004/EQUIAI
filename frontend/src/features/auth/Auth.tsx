import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Image, Platform, ScrollView, Text, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { fonts, radius, shadow, shadowSoft } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { Field, LogoDots, Muted, Row, Serif, T } from '../../components/Ui';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { confirmDialog } from '../../lib/confirm';

const EXPECTED: Array<'student' | 'faculty' | 'executive'> = ['student', 'faculty', 'executive'];
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1400&q=80';

export default function Auth({
  recovery,
  forcePasswordChange,
  onRecovered,
  initialNotice,
}: {
  recovery: boolean;
  forcePasswordChange?: boolean;
  onRecovered: () => void;
  initialNotice?: string;
}) {
  const { colors, glass, dark, toggleDark } = useTheme();

  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [reg, setReg] = useState(false);
  const [expectedRole, setExpectedRole] = useState<'student' | 'faculty' | 'executive'>('student');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(initialNotice || '');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [tempPw, setTempPw] = useState('');
  const [name, setName] = useState('');
  const [hasSession, setHasSession] = useState(false);

  const mustChange = recovery || !!forcePasswordChange;
  // After admin issues a temporary password, the user may open this screen
  // without a session. They need email + temporary password, then the new password.
  const needsTempSignIn = mustChange && !recovery && !hasSession;

  // Entrance animations
  const leftA = useRef(new Animated.Value(0)).current;
  const rightA = useRef(new Animated.Value(0)).current;
  const formScale = useRef(new Animated.Value(0.96)).current;
  const orb = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(leftA, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(rightA, { toValue: 1, duration: 700, delay: 80, useNativeDriver: true }),
      Animated.spring(formScale, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
    ]).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(orb, { toValue: 1, duration: 4800, useNativeDriver: true }),
        Animated.timing(orb, { toValue: 0, duration: 4800, useNativeDriver: true }),
      ]),
    ).start();
  }, [leftA, rightA, formScale, orb]);

  useEffect(() => {
    let alive = true;
    if (!mustChange) { setHasSession(false); return; }
    void supabase.auth.getSession().then(({ data }) => {
      if (alive) setHasSession(!!data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (alive) setHasSession(!!session);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [mustChange]);

  // Panel switch animation
  const switchMode = (toReg: boolean) => {
    Animated.sequence([
      Animated.timing(formScale, { toValue: 0.96, duration: 120, useNativeDriver: true }),
      Animated.spring(formScale, { toValue: 1, friction: 7, useNativeDriver: true }),
    ]).start();
    setMsg('');
    setReg(toReg);
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg('');
    try { await fn(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); } finally { setBusy(false); }
  };

  const submit = () => run(async () => {
    if (!isSupabaseConfigured) throw new Error('Supabase is not configured. Add the project URL and anon key to your .env file, then restart Expo.');

    if (mustChange) {
      if (pw.length < 8) throw new Error('Your new password must be at least 8 characters.');
      if (pw !== pw2) throw new Error('The two passwords do not match.');

      let { data: sess } = await supabase.auth.getSession();

      // No session yet (typical after admin sent a temporary password):
      // sign in with email + temporary password, then set the new password.
      if (!sess.session) {
        if (recovery) {
          throw new Error('This verification or reset link did not create a secure session. Request a new email link and open it in the same browser.');
        }
        const em = email.trim().toLowerCase();
        if (!em) throw new Error('Enter your university email.');
        if (!tempPw) throw new Error('Enter the temporary password from your admin email, then choose a new password.');
        const okPw = await confirmDialog('Sign in with your temporary password and set a new password?', 'Set new password');
        if (!okPw) return;
        const { error: signErr } = await supabase.auth.signInWithPassword({ email: em, password: tempPw });
        if (signErr) {
          const m = signErr.message || '';
          if (/invalid login|invalid credentials|wrong password/i.test(m)) {
            throw new Error('Temporary password is incorrect. Check the admin email (or ask Admin to re-issue credentials).');
          }
          throw signErr;
        }
        ({ data: sess } = await supabase.auth.getSession());
        if (!sess.session) throw new Error('Could not start a login session. Try again, or use Forgot password for a reset link.');
      } else {
        const okPw = await confirmDialog('Update your password now?', 'Update password');
        if (!okPw) return;
      }

      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) {
        const m = error.message || '';
        if (/session missing|not authenticated|Auth session missing/i.test(m)) {
          throw new Error('Session expired. Enter your email and temporary password again, then set a new password.');
        }
        if (/current password|reauthentication|secure password/i.test(m)) {
          throw new Error('Turn OFF “Secure password change” in Supabase → Authentication → Settings, then try again.');
        }
        if (/same password|should be different/i.test(m)) {
          throw new Error('Choose a new password that is different from the temporary one.');
        }
        throw error;
      }
      try { await supabase.rpc('clear_must_change_password'); } catch { /* optional */ }
      setPw(''); setPw2(''); setTempPw('');
      setHasSession(true);
      onRecovered();
      return;
    }

    const em = email.trim().toLowerCase();

    if (reg) {
      if (!name.trim() || !em) throw new Error('Enter your full name and university email.');
      const ok = await confirmDialog('Send an account verification link to this email?', 'Create account');
      if (!ok) return;
      // Passwordless signup: Supabase creates the user and sends a verification
      // magic link. The verified session returns to EquiAI, where the user sets
      // their permanent password. No temporary password is emailed.
      const { error } = await supabase.auth.signInWithOtp({
        email: em,
        options: {
          shouldCreateUser: true,
          data: { full_name: name.trim(), requested_role: expectedRole },
          emailRedirectTo: Platform.OS === 'web' && typeof window !== 'undefined'
            ? `${window.location.origin}/?auth=signup`
            : undefined,
        },
      });
      if (error) throw error;
      setReg(false); setPw(''); setPw2('');
      setMsg(
        expectedRole === 'student'
          ? 'Check your email and click the verification link. After verification, EquiAI will ask you to create your password.'
          : `Check your email and verify your address. After verification, EquiAI will ask you to create your password. Your ${expectedRole} access will remain pending Admin approval.`,
      );
      return;
    }

    if (!em || !pw) throw new Error('Enter your university email and password.');
    const { error } = await supabase.auth.signInWithPassword({ email: em, password: pw });
    if (error) throw error;
  });

  const forgot = () => run(async () => {
    if (!email.trim()) throw new Error('Enter your email first, then choose Forgot password.');
    const redirectTo = Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}/?auth=recovery`
      : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      redirectTo ? { redirectTo } : undefined,
    );
    if (error) throw error;
    setMsg('If an account exists for this email, a password reset link is on its way.');
  });

  const headline = mustChange
    ? 'Secure your\naccess.'
    : reg
      ? 'Join the\ngovernance circle.'
      : 'Policy that\nlistens.';

  const subcopy = mustChange
    ? (needsTempSignIn
      ? 'Sign in with the temporary password from your admin email, then choose a permanent password (min. 8 characters).'
      : 'Choose a strong password you will use from now on. Minimum 8 characters.')
    : reg
      ? 'Register with your university email. You will create your password after verifying your email. Faculty and executive roles need Admin approval.'
      : 'A fairer say for everyone — transparent decisions across students, faculty, and leadership.';

  const formTitle = mustChange ? (needsTempSignIn ? 'Set up your password' : 'Choose a new password') : reg ? 'Create your account' : 'Welcome back';
  const formSub = mustChange
    ? (needsTempSignIn
      ? 'Enter your email, temporary password, and a new password.'
      : 'Enter and confirm your new password.')
    : reg
      ? 'Register with your institutional email. Password setup comes after email verification.'
      : 'Sign in with your university email and password. Your role is applied automatically.';

  const orbY = orb.interpolate({ inputRange: [0, 1], outputRange: [0, -18] });
  const orbY2 = orb.interpolate({ inputRange: [0, 1], outputRange: [0, 14] });

  const roleChip = (selected: boolean, label: string, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      activeOpacity={0.85}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: selected ? colors.ink : colors.border,
        backgroundColor: selected ? colors.ink : 'rgba(255,255,255,0.85)',
        // @ts-ignore web
        transition: 'all 0.2s ease',
      }}
    >
      <T size={12} w="semi" color={selected ? '#fff' : colors.muted}>{label}</T>
    </TouchableOpacity>
  );

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} style={{ flex: 1, backgroundColor: colors.cream }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', flex: 1, width: '100%', minHeight: wide ? 680 : undefined }}>
        {/* Left brand panel */}
        <Animated.View
          style={{
            flex: wide ? 1.05 : undefined,
            width: '100%',
            paddingHorizontal: wide ? 56 : 20,
            paddingVertical: wide ? 48 : 28,
            opacity: leftA,
            transform: [{ translateX: leftA.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
          }}
        >
          <Row style={{ gap: 10, marginBottom: 28, alignItems: 'center' }}>
            <LogoDots size={11} />
            <T size={18} w="semi" style={{ letterSpacing: 0.3 }}>equiai</T>
          </Row>

          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.65)', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, marginBottom: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.coral }} />
            <T size={11} w="med" color={colors.muted} style={{ letterSpacing: 0.4 }}>
              {reg ? 'Institutional access' : 'Fair governance'}
            </T>
          </View>

          <Text style={{ fontFamily: fonts.serif, fontSize: wide ? 52 : 36, lineHeight: wide ? 58 : 42, color: colors.ink, letterSpacing: -0.6, marginBottom: 16 }}>
            {headline.split('\n').map((line, i) => (
              <Text key={i}>
                {i > 0 ? '\n' : ''}
                {line === 'listens.' || line === 'circle.' || line === 'access.' ? (
                  <Text style={{ fontFamily: fonts.serifItalic, color: colors.coral }}>{line}</Text>
                ) : (
                  line
                )}
              </Text>
            ))}
          </Text>

          <Muted size={15} lh={24} style={{ maxWidth: 400, marginBottom: 28 }}>{subcopy}</Muted>

          <View style={{ borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, marginBottom: 20, ...(shadow as object) }}>
            <Image source={{ uri: HERO_IMAGE }} style={{ width: '100%', height: wide ? 240 : 160 }} resizeMode="cover" accessibilityLabel="Law and institutional policy" />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(26,26,26,0.42)' }}>
              <T size={12} w="med" color="#fff" style={{ letterSpacing: 0.3 }}>Law · Policy · Shared voice</T>
            </View>
          </View>

          {wide ? <Muted size={12} style={{ marginTop: 8 }}>A fairer say, for everyone.</Muted> : null}
        </Animated.View>

        {/* Right form panel */}
        <Animated.View
          style={{
            flex: wide ? 1 : undefined,
            width: '100%',
            minHeight: wide ? undefined : 520,
            backgroundColor: colors.creamDark,
            alignItems: 'center',
            justifyContent: 'center',
            padding: wide ? 40 : 20,
            overflow: 'hidden',
            opacity: rightA,
            transform: [{ translateX: rightA.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
          }}
        >
          <Animated.View style={{ position: 'absolute', width: 320, height: 320, borderRadius: 160, backgroundColor: colors.yellow, top: -70, right: -50, opacity: 0.85, transform: [{ translateY: orbY }] }} />
          <Animated.View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: colors.coral, top: 90, right: 90, opacity: 0.72, transform: [{ translateY: orbY2 }] }} />
          <Animated.View style={{ position: 'absolute', width: 230, height: 230, borderRadius: 115, backgroundColor: colors.teal, bottom: -50, right: -30, opacity: 0.8, transform: [{ translateY: orbY }] }} />

          <Animated.View
            style={{
              backgroundColor: 'rgba(255,255,255,0.88)',
              borderRadius: 22,
              padding: wide ? 32 : 22,
              width: '100%',
              maxWidth: 400,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.95)',
              ...(shadow as object),
              // @ts-ignore web glass
              ...(glass as object),
              transform: [{ scale: formScale }],
            }}
          >
            <Serif size={26} style={{ marginBottom: 6 }}>{formTitle}</Serif>
            <Muted size={13} style={{ marginBottom: 22 }}>{formSub}</Muted>

            {reg && !mustChange ? <Field icon="👤" placeholder="Full name" value={name} onChangeText={setName} /> : null}
            {(!mustChange || needsTempSignIn) ? <Field icon="✉" placeholder="you@university.edu" value={email} onChangeText={setEmail} keyboardType="email-address" /> : null}
            {needsTempSignIn ? <Field icon="🔑" secure placeholder="Temporary password (from admin email)" value={tempPw} onChangeText={setTempPw} /> : null}
            {!reg ? <Field icon="🔒" secure placeholder={mustChange ? 'New password' : 'Password'} value={pw} onChangeText={setPw} /> : null}
            {mustChange ? <Field icon="🔒" secure placeholder="Confirm new password" value={pw2} onChangeText={setPw2} /> : null}

            {reg && !mustChange ? (
              <View style={{ marginBottom: 14 }}>
                <T size={12} w="semi" style={{ marginBottom: 6 }}>Expected role</T>
                <Muted size={12} style={{ marginBottom: 8 }}>Students vote immediately. Other roles need Admin confirmation.</Muted>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {EXPECTED.map((r) => roleChip(expectedRole === r, r, () => setExpectedRole(r)))}
                </View>
              </View>
            ) : null}

            {msg ? (
              <View style={{ backgroundColor: colors.coralSoft, borderRadius: 12, padding: 12, marginBottom: 12 }}>
                <T size={12} lh={18}>{msg}</T>
              </View>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={busy}
              onPress={submit}
              style={{
                backgroundColor: colors.ink,
                borderRadius: 999,
                paddingVertical: 14,
                paddingHorizontal: 18,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                marginTop: 4,
                opacity: busy ? 0.6 : 1,
                ...(shadowSoft as object),
              }}
            >
              <T size={14} w="semi" color="#fff">
                {busy ? 'Please wait…' : mustChange ? 'Update password' : reg ? 'Create account' : 'Sign in'}
              </T>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
                <T size={13} color="#fff">↗</T>
              </View>
            </TouchableOpacity>

            {!mustChange ? (
              <View style={{ marginTop: 18 }}>
                <T size={12} color={colors.muted}>
                  {reg ? 'Already registered? ' : 'New here? '}
                  <T size={12} w="semi" onPress={() => switchMode(!reg)}>
                    {reg ? 'Sign in' : 'Create an account'}
                  </T>
                </T>
                {!reg ? (
                  <TouchableOpacity disabled={busy} onPress={forgot} style={{ marginTop: 12 }}>
                    <T size={12} color={colors.muted}>Forgot password?</T>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={toggleDark} style={{ marginTop: 16, alignSelf: 'flex-start' }}>
                  <T size={12} w="med" color={colors.muted}>{dark ? '☀ Light mode' : '☾ Dark mode'}</T>
                </TouchableOpacity>
              </View>
            ) : null}
          </Animated.View>
        </Animated.View>
      </View>
    </ScrollView>
  );
}
