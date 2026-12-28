import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, AppState, AppStateStatus, Image, Modal, Platform, Pressable, SafeAreaView, ScrollView,
  StatusBar, Text, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { useFonts } from 'expo-font';
import { CormorantGaramond_600SemiBold, CormorantGaramond_700Bold, CormorantGaramond_600SemiBold_Italic } from '@expo-google-fonts/cormorant-garamond';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { radius, shadow } from '../theme/theme';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { Btn, LogoDots, Muted, T } from '../components/Ui';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Ctx, AppCtx, setAiTagNames } from '../lib/ctx';
import { registerConfirm } from '../lib/confirm';
import { api, type Policy, type Role } from '../lib/api';
import Auth from '../features/auth/Auth';
import Dashboard from '../features/dashboard/Dashboard';
import AssignRole from '../features/auth/AssignRole';
import { PoliciesList, PolicyDetail } from '../features/policies/Policies';
import { NewRequest, RequestDetail, RequestsList } from '../features/requests/Requests';
import { CastVote, Standing } from '../features/voting/Voting';
import { Approve, Committee, Live, Revert } from '../features/approvals/Approvals';
import { AiConsole } from '../features/ai/AiConsole';
import Why from '../features/insights/Insights';
import AuthorFeedback from '../features/feedback/AuthorFeedback';
import Profile from '../features/auth/Profile';
import PolicyAwarenessModal from '../features/awareness/PolicyAwarenessModal';


type Profile = { id: string; role: Role; name: string; email: string; mustChangePassword?: boolean; avatarUrl?: string | null };
type Nav = { name: string; params?: any };
type ToastTone = 'info' | 'success' | 'error';

const AVATAR_LIGHT: Record<Role, string> = { student: '#1A1A1A', faculty: '#6BB8A8', executive: '#E07A5F', admin: '#1A1A1A' };
const BARE = new Set(['new']);
const TOAST_BG: Record<ToastTone, string> = {
  info: '#1A1A1A',
  success: '#3D8B6E',
  error: '#E07A5F',
};

/** Session security — international professional defaults */
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;       // auto sign-out after 15 min idle
const IDLE_WARN_MS = 14 * 60 * 1000;          // warn 1 minute before
const BACKGROUND_TIMEOUT_MS = 5 * 60 * 1000;  // sign-out if left in background 5+ min

const SCREEN_TITLES: Record<string, string> = {
  home: 'Home',
  policies: 'Existing policy',
  policy: 'Policy',
  requests: 'Requests',
  request: 'Request',
  new: 'New request',
  vote: 'Cast vote',
  standing: 'Vote standing',
  approve: 'Admin approval',
  committee: 'Executive committee',
  revert: 'Revert',
  live: 'Published',
  why: 'Explainability',
  feedback: 'Author feedback',
  assign: 'Assign roles',
  aiconsole: 'AI console',
  profile: 'Profile',
};

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}

function AppShell() {
  const { colors, dark, toggleDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900, mid = width >= 620, sidebarOn = width >= 780;
  const [fontsLoaded] = useFonts({
    CormorantGaramond_600SemiBold, CormorantGaramond_700Bold, CormorantGaramond_600SemiBold_Italic,
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold,
  });

  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState('');
  const [nav, setNav] = useState<Nav>({ name: 'home' });
  const [history, setHistory] = useState<Nav[]>([]);
  const [tick, setTick] = useState(0);
  const [toastMsg, setToastMsg] = useState('');
  const [toastTone, setToastTone] = useState<ToastTone>('info');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{ title: string; message: string; resolve: (v: boolean) => void } | null>(null);
  const [awarenessPolicy, setAwarenessPolicy] = useState<Policy | null>(null);
  const [awarenessOpen, setAwarenessOpen] = useState(false);
  const awarenessChecked = useRef(false);


  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backgroundAt = useRef<number | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const drawerAnim = useRef(new Animated.Value(0)).current;
  const screenAnim = useRef(new Animated.Value(1)).current;
  const signOutRef = useRef<() => void>(() => {});
  const toastRef = useRef<(m: string, tone?: ToastTone) => void>(() => {});
  const profileRef = useRef<Profile | null>(null);

  useEffect(() => { profileRef.current = profile; }, [profile]);

  const toast = useCallback((m: string, tone: ToastTone = 'info') => {
    setToastTone(tone);
    setToastMsg(m);
    toastAnim.setValue(0);
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(2400),
      Animated.timing(toastAnim, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(({ finished }) => { if (finished) setToastMsg(''); });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg(''), 3000);
  }, [toastAnim]);

  useEffect(() => { toastRef.current = toast; }, [toast]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  const go = useCallback((name: string, params?: any) => {
    setDrawerOpen(false);
    setNav((prev) => {
      // Push previous screen onto history when leaving it (skip identical re-nav)
      const same = prev.name === name && JSON.stringify(prev.params ?? {}) === JSON.stringify(params ?? {});
      if (!same && prev.name) {
        setHistory((h) => {
          const next = [...h, prev];
          return next.length > 40 ? next.slice(-40) : next;
        });
      }
      return { name, params };
    });
    screenAnim.setValue(0.92);
    Animated.timing(screenAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [screenAnim]);

  const goBack = useCallback(() => {
    setHistory((h) => {
      if (!h.length) {
        setNav({ name: 'home' });
        return h;
      }
      const prev = h[h.length - 1];
      setNav(prev);
      screenAnim.setValue(0.92);
      Animated.timing(screenAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      return h.slice(0, -1);
    });
    setDrawerOpen(false);
  }, [screenAnim]);

  const goHome = useCallback(() => {
    setHistory([]);
    setNav({ name: 'home' });
    setDrawerOpen(false);
    screenAnim.setValue(0.92);
    Animated.timing(screenAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [screenAnim]);

  const clearIdleTimers = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (warnTimer.current) clearTimeout(warnTimer.current);
    idleTimer.current = null;
    warnTimer.current = null;
  }, []);

  const armIdleTimers = useCallback(() => {
    clearIdleTimers();
    if (!profileRef.current) return;
    warnTimer.current = setTimeout(() => {
      toastRef.current('You will be signed out in 1 minute due to inactivity.', 'info');
    }, IDLE_WARN_MS);
    idleTimer.current = setTimeout(() => {
      toastRef.current('Signed out due to inactivity.', 'info');
      signOutRef.current();
    }, IDLE_TIMEOUT_MS);
  }, [clearIdleTimers]);

  const noteActivity = useCallback(() => {
    if (profileRef.current) armIdleTimers();
  }, [armIdleTimers]);

  // Auto-logout: idle + leave (background / hidden tab)
  useEffect(() => {
    if (!profile) {
      clearIdleTimers();
      backgroundAt.current = null;
      return;
    }
    armIdleTimers();

    const onAppState = (next: AppStateStatus) => {
      if (next === 'background' || next === 'inactive') {
        backgroundAt.current = Date.now();
        clearIdleTimers();
      } else if (next === 'active') {
        const leftAt = backgroundAt.current;
        backgroundAt.current = null;
        if (leftAt && Date.now() - leftAt >= BACKGROUND_TIMEOUT_MS) {
          toastRef.current('Signed out after leaving the app.', 'info');
          signOutRef.current();
          return;
        }
        armIdleTimers();
      }
    };
    const sub = AppState.addEventListener('change', onAppState);

    // Web: tab visibility
    let onVis: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      onVis = () => {
        if (document.hidden) {
          backgroundAt.current = Date.now();
          clearIdleTimers();
        } else {
          const leftAt = backgroundAt.current;
          backgroundAt.current = null;
          if (leftAt && Date.now() - leftAt >= BACKGROUND_TIMEOUT_MS) {
            toastRef.current('Signed out after leaving the session.', 'info');
            signOutRef.current();
            return;
          }
          armIdleTimers();
        }
      };
      document.addEventListener('visibilitychange', onVis);
    }

    return () => {
      sub.remove();
      clearIdleTimers();
      if (onVis && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
    };
  }, [profile, armIdleTimers, clearIdleTimers]);

  useEffect(() => {
    registerConfirm((message, title = 'Please confirm') => new Promise<boolean>((resolve) => {
      setConfirmState({ title, message, resolve });
    }));
  }, []);

  // Policy awareness popup: once per session after login, ask about one unanswered policy
  useEffect(() => {
    if (!profile || awarenessChecked.current) return;
    awarenessChecked.current = true;
    let cancelled = false;
    (async () => {
      try {
        const p = await api.nextUnansweredPolicy();
        // RPC returning setof may come as array or single row
        const policy = Array.isArray(p) ? p[0] ?? null : p;
        if (!cancelled && policy?.id) {
          setAwarenessPolicy(policy);
          setAwarenessOpen(true);
        }
      } catch {
        // Non-fatal: skip popup if table/RPC not migrated yet
      }
    })();
    return () => { cancelled = true; };
  }, [profile]);

  // Reset awareness gate on sign-out so next login can show again
  useEffect(() => {
    if (!profile) {
      awarenessChecked.current = false;
      setAwarenessOpen(false);
      setAwarenessPolicy(null);
    }
  }, [profile]);

  useEffect(() => {
    Animated.timing(drawerAnim, {
      toValue: drawerOpen ? 1 : 0,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [drawerOpen, drawerAnim]);


  const loadProfile = useCallback(async (uid: string, email: string, opts?: { goHome?: boolean }) => {
    const { data, error } = await supabase.from('profiles').select('role, full_name, must_change_password, avatar_url').eq('id', uid).maybeSingle();
    if (error || !data) {
      setProfile(null);
      setNotice('Your account is signed in, but its profile is missing. Run the schema SQL, then sign in again.');
      return;
    }
    setNotice('');
    setProfile({
      id: uid,
      role: data.role as Role,
      name: data.full_name || email,
      email,
      mustChangePassword: !!data.must_change_password,
      avatarUrl: data.avatar_url || null,
    });
    // Only navigate home on explicit sign-in / first load — never on profile refresh (e.g. photo upload)
    if (opts?.goHome && !data.must_change_password) {
      setNav({ name: 'home' });
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let inRecovery = false;
    if (!isSupabaseConfigured) {
      setNotice('Supabase is not configured. Add the project URL and anon key to your .env file, then restart Expo.');
      setReady(true);
      return;
    }

    const readAuthUrl = () => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') return { recovery: false, errorMsg: '' };
      const href = window.location.href || '';
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      const blob = `${href} ${hash} ${search}`;
      // Supabase recovery links use type=recovery. Signup confirmation links
      // return to this URL with auth=signup so the user can set a fresh password.
      const passwordSetup = /[?&]auth=signup(?:&|$)/i.test(search) || /type=signup/i.test(blob);
      // PKCE recovery callbacks may return with ?code=... rather than type=recovery.
      // The explicit auth=recovery marker keeps the app on the password form.
      const recovery = /[?&]auth=recovery(?:&|$)/i.test(search) || /type=recovery/i.test(blob) || passwordSetup;
      let errorMsg = '';
      if (/otp_expired|access_denied|error_code=otp/i.test(blob)) {
        errorMsg = 'This password reset link is invalid or has expired. Enter your email and choose Forgot password to get a new link.';
      }
      if (errorMsg && window.history?.replaceState) {
        try { window.history.replaceState({}, '', window.location.pathname); } catch { /* ignore */ }
      }
      return { recovery, errorMsg };
    };
    const urlInfo = readAuthUrl();
    if (urlInfo.recovery) { inRecovery = true; setRecovery(true); }
    if (urlInfo.errorMsg) setNotice(urlInfo.errorMsg);
    const urlLooksLikeRecovery = () => readAuthUrl().recovery;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!alive) return;
      if (urlLooksLikeRecovery() || inRecovery) { setRecovery(true); setReady(true); return; }
      if (session?.user) await loadProfile(session.user.id, session.user.email ?? '', { goHome: true });
      setReady(true);
    }).catch(() => alive && setReady(true));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      if (event === 'PASSWORD_RECOVERY') { inRecovery = true; setRecovery(true); setProfile(null); return; }
      if (event === 'SIGNED_OUT' || !session?.user) {
        inRecovery = false; setProfile(null); setRecovery(false); setNav({ name: 'home' }); setHistory([]); return;
      }
      if (event === 'USER_UPDATED' && inRecovery) {
        inRecovery = false; setRecovery(false);
        Promise.resolve().then(() => loadProfile(session.user.id, session.user.email ?? '', { goHome: true }));
        return;
      }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        if (inRecovery || urlLooksLikeRecovery()) { inRecovery = true; setRecovery(true); return; }
        // SIGNED_IN → land on home; USER_UPDATED (e.g. password) → stay on current screen
        const goHome = event === 'SIGNED_IN';
        Promise.resolve().then(() => loadProfile(session.user.id, session.user.email ?? '', { goHome }));
      }
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [loadProfile]);

  const signOut = useCallback(() => {
    void (async () => {
      clearIdleTimers();
      setHistory([]);
      await supabase.auth.signOut();
      // toast may already have been set by idle/leave handlers
    })();
  }, [clearIdleTimers]);

  useEffect(() => { signOutRef.current = signOut; }, [signOut]);

  // readable names for the AI-suggested reason tags (TG001…); harmless if the AI tables are not installed yet
  useEffect(() => { if (profile) void api.allAiTags().then(setAiTagNames).catch(() => {}); }, [profile?.id]);

  const refreshProfile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await loadProfile(session.user.id, session.user.email ?? '', { goHome: false });
    }
  }, [loadProfile]);

  const ctx: AppCtx | null = useMemo(() => profile ? ({
    role: profile.role, userId: profile.id, name: profile.name, email: profile.email, avatarUrl: profile.avatarUrl,
    go, goBack, goHome, params: nav.params ?? {}, toast, signOut, wide, mid, tick, refresh, refreshProfile,
  }) : null, [profile, go, goBack, goHome, nav.params, toast, signOut, wide, mid, tick, refresh, refreshProfile]);

  if (!fontsLoaded || !ready) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.coral} />
        <Muted size={13} style={{ marginTop: 12 }}>Loading EquiAI…</Muted>
      </SafeAreaView>
    );
  }
  const top = Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0;

  const forcePw = !!profile?.mustChangePassword;
  if (!profile || !ctx || recovery || forcePw) {
    return (
      <SafeAreaView style={{ flex: 1, width: '100%', height: '100%', backgroundColor: colors.cream, paddingTop: top }}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={colors.cream} />
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <Auth
            recovery={recovery}
            forcePasswordChange={forcePw && !recovery}
            onRecovered={() => {
              setRecovery(false);
              if (profile) void loadProfile(profile.id, profile.email, { goHome: true });
              else setProfile(null);
            }}
            initialNotice={notice}
          />
        </ScrollView>
        {toastMsg ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 28, left: 0, right: 0, alignItems: 'center', opacity: toastAnim, transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
            <View style={{ backgroundColor: TOAST_BG[toastTone], paddingVertical: 13, paddingHorizontal: 20, borderRadius: 12, maxWidth: '90%' }}>
              <T size={13} w="med" color="#fff">{toastMsg}</T>
            </View>
          </Animated.View>
        ) : null}
        <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
      </SafeAreaView>
    );
  }

  const role = profile.role;
  const active = (() => {
    const n = nav.name;
    if (n === 'feedback') return 'feedback';
    if (n === 'profile') return 'profile';
    if (n === 'aiconsole') return 'aiconsole';
    if (n === 'home' || n === 'assign') return 'home';
    if (n === 'policies' || n === 'policy') return 'policies';
    if (n === 'vote' || n === 'standing' || (n === 'requests' && nav.params?.filter === 'voting')) return 'vote';
    if (n === 'approve' || n === 'committee' || n === 'revert' || (n === 'requests' && nav.params?.filter === 'action')) return 'approve';
    if (n === 'requests' || n === 'request' || n === 'new' || n === 'feedback') return n === 'feedback' ? 'feedback' : 'requests';
    return '';
  })();

  const items = [
    { k: 'home', g: '⌂', l: 'Home', to: 'home' as string, p: undefined as any },
    { k: 'profile', g: '☺', l: 'Profile', to: 'profile', p: undefined },
    { k: 'policies', g: '☰', l: 'Existing policy', to: 'policies', p: undefined },
    { k: 'requests', g: '✉', l: 'Requests', to: 'requests', p: undefined },
    { k: 'vote', g: '◎', l: 'Votes', to: 'requests', p: { filter: 'voting' } },
    { k: 'feedback', g: '★', l: 'Feedback', to: 'feedback', p: undefined },
    ...(role === 'executive' || role === 'admin' ? [{ k: 'approve', g: '✓', l: 'Approve', to: 'requests', p: { filter: 'action' } }] : []),
    ...(role === 'admin' ? [{ k: 'aiconsole', g: '⚙', l: 'AI console', to: 'aiconsole', p: undefined }] : []),
  ];

  const screen = (() => {
    switch (nav.name) {
      case 'policies': return <PoliciesList />;
      case 'policy': return <PolicyDetail />;
      case 'requests': return <RequestsList />;
      case 'request': return <RequestDetail />;
      case 'new': return <NewRequest />;
      case 'vote': return <CastVote />;
      case 'standing': return <Standing />;
      case 'approve': return <Approve />;
      case 'committee': return <Committee />;
      case 'revert': return <Revert />;
      case 'live': return <Live />;
      case 'why': return <Why />;
      case 'feedback': return <AuthorFeedback />;
      case 'assign': return <AssignRole />;
      case 'aiconsole': return <AiConsole />;
      case 'profile': return <Profile />;
      default: return <Dashboard />;
    }
  })();

  const bare = BARE.has(nav.name);
  const pad = wide ? { paddingHorizontal: 28, paddingVertical: 24 } : mid ? { paddingHorizontal: 20, paddingVertical: 20 } : { paddingHorizontal: 14, paddingVertical: 16 };
  const canGoBack = history.length > 0 || nav.name !== 'home';
  const screenTitle = SCREEN_TITLES[nav.name] || 'EquiAI';

  const drawerWidth = Math.min(300, width * 0.82);
  const drawerTranslate = drawerAnim.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] });
  const backdropOpacity = drawerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.4] });

  const NavList = ({ onNavigate }: { onNavigate?: () => void }) => (
    <View style={{ flex: 1, paddingTop: 12 }}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Home"
        onPress={() => { goHome(); onNavigate?.(); }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 24 }}
      >
        <LogoDots size={11} />
        <T size={17} w="semi">EquiAI</T>
      </TouchableOpacity>
      {items.map((n) => {
        const on = active === n.k;
        return (
          <TouchableOpacity
            key={n.k}
            accessibilityRole="button"
            accessibilityLabel={n.l}
            accessibilityState={{ selected: on }}
            onPress={() => { go(n.to, n.p); onNavigate?.(); }}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 12,
              marginHorizontal: 12, marginBottom: 4, paddingVertical: 12, paddingHorizontal: 14,
              borderRadius: 12, backgroundColor: on ? colors.ink : 'transparent',
            }}
          >
            <Text style={{ fontSize: 16, color: on ? '#fff' : colors.muted }}>{n.g}</Text>
            <T size={14} w={on ? 'semi' : 'reg'} color={on ? '#fff' : colors.ink}>{n.l}</T>
          </TouchableOpacity>
        );
      })}
      <View style={{ marginTop: 'auto', padding: 16, borderTopWidth: 1, borderTopColor: colors.border }}>
        <TouchableOpacity
          onPress={() => { go('profile'); onNavigate?.(); }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
        >
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: AVATAR_LIGHT[role], alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {profile.avatarUrl ? (
              <Image source={{ uri: profile.avatarUrl }} style={{ width: 36, height: 36 }} />
            ) : (
              <T size={13} w="semi" color="#fff">{profile.name.charAt(0).toUpperCase()}</T>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <T size={13} w="semi" numberOfLines={1}>{profile.name}</T>
            <Muted size={11} style={{ textTransform: 'capitalize' }}>{role}</Muted>
          </View>
        </TouchableOpacity>
        <Btn sm variant="outline" title={dark ? 'Light mode' : 'Dark mode'} onPress={() => { toggleDark(); }} style={{ marginBottom: 8 }} />
        <Btn sm variant="outline" title="Sign out" onPress={() => { onNavigate?.(); signOut(); toast('Signed out', 'info'); }} />
      </View>
    </View>
  );

  /** Shared header chrome: Back · title · Home */
  const TopChrome = ({ showMenu }: { showMenu?: boolean }) => (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: showMenu ? 14 : 16, paddingVertical: 10,
        backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border,
        minHeight: 52,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
        {showMenu ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            onPress={() => setDrawerOpen(true)}
            style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track }}
          >
            <T size={18}>☰</T>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          disabled={!canGoBack}
          onPress={goBack}
          style={{
            width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
            backgroundColor: canGoBack ? colors.track : 'transparent', opacity: canGoBack ? 1 : 0.35,
          }}
        >
          <T size={18} color={colors.ink}>←</T>
        </TouchableOpacity>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={14} w="semi" numberOfLines={1}>{screenTitle}</T>
          <Muted size={11} numberOfLines={1}>{profile.name} · {role}</Muted>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Home"
          onPress={goHome}
          style={{
            paddingHorizontal: 12, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
            backgroundColor: nav.name === 'home' ? colors.ink : colors.track, flexDirection: 'row', gap: 6,
          }}
        >
          <T size={13} w="semi" color={nav.name === 'home' ? '#fff' : colors.ink}>⌂ Home</T>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          onPress={toggleDark}
          style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track }}
        >
          <T size={14}>{dark ? '☀' : '☾'}</T>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          onPress={() => go('profile')}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: AVATAR_LIGHT[role], alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        >
          {profile.avatarUrl ? (
            <Image source={{ uri: profile.avatarUrl }} style={{ width: 36, height: 36 }} />
          ) : (
            <T size={12} w="semi" color="#fff">{profile.name.charAt(0).toUpperCase()}</T>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <Ctx.Provider value={ctx}>
      <SafeAreaView style={{ flex: 1, width: '100%', height: '100%', backgroundColor: colors.cream, paddingTop: top }}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={colors.cream} />
        {/* Capture user activity to reset idle timer */}
        <View style={{ flex: 1, width: '100%', height: '100%' }}>
          <View style={{ flex: 1, width: '100%', flexDirection: 'row', overflow: 'hidden', minWidth: 0, maxWidth: '100%' }} onTouchStart={noteActivity}>
            {/* Desktop rail */}
            {!bare && sidebarOn ? (
              <View style={{ width: 72, backgroundColor: colors.white, borderRightWidth: 1, borderRightColor: colors.border, alignItems: 'center', paddingVertical: 20 }}>
                <TouchableOpacity accessibilityLabel="Home" onPress={goHome} style={{ marginBottom: 20 }}><LogoDots /></TouchableOpacity>
                {items.map((n) => (
                  <TouchableOpacity
                    key={n.k}
                    accessibilityLabel={n.l}
                    accessibilityState={{ selected: active === n.k }}
                    onPress={() => go(n.to, n.p)}
                    style={{ width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6, backgroundColor: active === n.k ? colors.ink : 'transparent' }}
                  >
                    <Text style={{ fontSize: 16, color: active === n.k ? '#fff' : colors.muted }}>{n.g}</Text>
                  </TouchableOpacity>
                ))}
                <View style={{ marginTop: 'auto', gap: 8, alignItems: 'center' }}>
                  <TouchableOpacity
                    accessibilityLabel="Go back"
                    disabled={!canGoBack}
                    onPress={goBack}
                    style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', opacity: canGoBack ? 1 : 0.35 }}
                  >
                    <T size={16}>←</T>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityLabel="Toggle theme" onPress={toggleDark} style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track }}>
                    <T size={14}>{dark ? '☀' : '☾'}</T>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityLabel="Open menu" onPress={() => setDrawerOpen(true)} style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={14} color={colors.muted}>☰</T>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityLabel="Your profile" onPress={() => go('profile')} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: AVATAR_LIGHT[role], alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {profile.avatarUrl ? (
                      <Image source={{ uri: profile.avatarUrl }} style={{ width: 36, height: 36 }} />
                    ) : (
                      <T size={12} w="semi" color="#fff">{profile.name.charAt(0).toUpperCase()}</T>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <View style={{ flex: 1, minWidth: 0 }}>
              {/* Top bar — always show Back + Home when not bare wizard */}
              {!bare ? <TopChrome showMenu={!sidebarOn} /> : (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <TouchableOpacity accessibilityLabel="Go back" onPress={goBack} style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track }}>
                    <T size={18}>←</T>
                  </TouchableOpacity>
                  <RowLogo />
                  <TouchableOpacity accessibilityLabel="Home" onPress={goHome} style={{ paddingHorizontal: 12, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track }}>
                    <T size={13} w="semi">⌂ Home</T>
                  </TouchableOpacity>
                </View>
              )}

              <ScrollView
                key={`${nav.name}:${JSON.stringify(nav.params ?? {})}`}
                style={{ flex: 1, minWidth: 0, width: '100%' }}
                contentContainerStyle={bare
                  ? { flexGrow: 1, width: '100%', paddingBottom: 32 }
                  : { ...pad, flexGrow: 1, width: '100%', maxWidth: '100%', minHeight: '100%', paddingBottom: 48 }}
                showsVerticalScrollIndicator={false}
                onScrollBeginDrag={noteActivity}
                keyboardShouldPersistTaps="handled"
              >
                <Animated.View style={{ width: '100%', maxWidth: '100%', minWidth: 0, opacity: screenAnim, transform: [{ translateY: screenAnim.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}>
                  {screen}
                </Animated.View>
              </ScrollView>
            </View>
          </View>
        </View>

        {/* Drawer */}
        <Modal visible={drawerOpen} transparent animationType="none" onRequestClose={() => setDrawerOpen(false)}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <Animated.View style={{ width: drawerWidth, height: '100%', backgroundColor: colors.white, transform: [{ translateX: drawerTranslate }], ...(shadow as object) }}>
              <SafeAreaView style={{ flex: 1 }}>
                <NavList onNavigate={() => setDrawerOpen(false)} />
              </SafeAreaView>
            </Animated.View>
            <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)}>
              <Animated.View style={{ flex: 1, backgroundColor: '#000', opacity: backdropOpacity }} />
            </Pressable>
          </View>
        </Modal>

        {/* Flash toast */}
        {toastMsg ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute', bottom: 28, left: 0, right: 0, alignItems: 'center',
              opacity: toastAnim,
              transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            }}
          >
            <View style={{ backgroundColor: TOAST_BG[toastTone], paddingVertical: 13, paddingHorizontal: 20, borderRadius: 12, maxWidth: '92%', ...(shadow as object) }}>
              <T size={13} w="med" color="#fff">{toastMsg}</T>
            </View>
          </Animated.View>
        ) : null}

        <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />

        <PolicyAwarenessModal
          visible={awarenessOpen && !!awarenessPolicy}
          policy={awarenessPolicy}
          onAnswer={async (knows) => {
            if (!awarenessPolicy) return;
            try {
              await api.recordPolicyAwareness(awarenessPolicy.id, knows);
              toast(knows ? 'Thanks — marked as known.' : 'Thanks — noted as unfamiliar.', 'success');
            } catch (e: any) {
              toast(e?.message || 'Could not save answer.', 'error');
            } finally {
              setAwarenessOpen(false);
              setAwarenessPolicy(null);
            }
          }}
          onSkip={() => {
            setAwarenessOpen(false);
            setAwarenessPolicy(null);
          }}
        />
      </SafeAreaView>
    </Ctx.Provider>
  );
}


function RowLogo() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <LogoDots size={10} />
      <T size={15} w="semi">EquiAI</T>
    </View>
  );
}

function ConfirmModal({
  state,
  onClose,
}: {
  state: { title: string; message: string; resolve: (v: boolean) => void } | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  if (!state) return null;
  const finish = (v: boolean) => { state.resolve(v); onClose(); };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => finish(false)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: colors.white, borderRadius: 18, padding: 22, width: '100%', maxWidth: 400, ...(shadow as object) }}>
          <T size={17} w="semi" style={{ marginBottom: 8 }}>{state.title}</T>
          <Muted size={14} lh={21} style={{ marginBottom: 20 }}>{state.message}</Muted>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <Btn sm variant="outline" title="Cancel" onPress={() => finish(false)} />
            <Btn sm title="Confirm" onPress={() => finish(true)} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
