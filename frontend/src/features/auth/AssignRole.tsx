import React, { useState } from 'react';
import { Platform, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/theme';
import { Btn, Card, Chip, Field, Kicker, Muted, Row, Serif, T } from '../../components/Ui';
import { Empty, Guard } from '../../components/States';
import { api, ProfileRow, Role } from '../../lib/api';
import { confirmAsync, useApp, useAsync } from '../../lib/ctx';
import { supabase } from '../../lib/supabase';

const ROLES: Role[] = ['student', 'faculty', 'executive', 'admin'];

function genPassword(len = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function AssignRole() {
  const { role, toast, tick, refresh } = useApp();
  const [email, setEmail] = useState('');
  const [pick, setPick] = useState<Role>('faculty');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [issued, setIssued] = useState<{ email: string; password: string; role: string; name: string } | null>(null);
  const st = useAsync(async () => {
    if (filter === 'pending') {
      try { return await api.pendingRoleRequests(); } catch { return api.profiles(); }
    }
    return api.profiles();
  }, [tick, filter]);

  if (role !== 'admin') return <Muted size={13}>Only Admins can assign roles.</Muted>;

  const assign = async (targetEmail: string, newRole: Role, name?: string) => {
    setBusy(true); setMsg(''); setIssued(null);
    try {
      if (newRole === 'student') {
        await api.setRole(targetEmail, newRole);
        toast(`Kept ${targetEmail} as student`);
        refresh();
        setEmail('');
        return;
      }

      // Prefer Edge Function: sets password + emails credentials (bypasses Supabase free email limit if Resend is used)
      const { data, error } = await supabase.functions.invoke('issue-credentials', {
        body: { email: targetEmail, role: newRole, full_name: name || targetEmail },
      });

      if (error || data?.error) {
        // Fallback if function not deployed: role only + manual password display
        await api.setRole(targetEmail, newRole);
        const temp = genPassword();
        setIssued({ email: targetEmail, password: temp, role: newRole, name: name || targetEmail });
        setMsg(
          (data?.error || error?.message || 'Edge Function not available.') +
          ' Role was assigned. Share the temporary password below manually (or deploy issue-credentials + Resend).'
        );
        toast(`Verified ${newRole} · send password manually`);
      } else {
        setIssued({
          email: targetEmail,
          password: data.temporary_password || genPassword(),
          role: newRole,
          name: name || targetEmail,
        });
        if (data.emailed) {
          toast(`Verified ${newRole} · login email sent to ${targetEmail}`);
        } else {
          toast(`Verified ${newRole} · email not sent (see details)`);
          setMsg(data.email_error || 'Password set, but email was not sent. Share the temporary password below.');
        }
      }
      refresh();
      setEmail('');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not update role.');
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!email.trim()) { setMsg('Enter the user’s email.'); return; }
    const em = email.trim().toLowerCase();
    confirmAsync(
      `Assign role “${pick}” to ${em}?`,
      () => void assign(em, pick),
      'Confirm role assignment',
    );
  };

  const pending = (p: ProfileRow) =>
    !!p.requested_role && p.requested_role !== 'student' && p.role !== p.requested_role;

  const mailSubject = 'EquiAI account verified';
  const mailBody = issued
    ? `Hello ${issued.name},

Your EquiAI account has been verified as ${issued.role}.

Login email: ${issued.email}
Temporary password: ${issued.password}

How to finish setup:
1. Open EquiAI and go to the sign-in screen
2. Enter your email and the temporary password above
3. Choose a new permanent password when prompted (min. 8 characters)
4. Sign in again with your new password — your role is: ${issued.role}

Do not use the temporary password after you set a new one.

— EquiAI Admin`
    : '';

  /** Gmail compose draft (preferred). Falls back to mailto if Gmail is blocked. */
  const gmailDraft = issued
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(issued.email)}&su=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`
    : '';
  const mailtoDraft = issued
    ? `mailto:${issued.email}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`
    : '';

  const openEmailDraft = (provider: 'gmail' | 'mailto' = 'gmail') => {
    const url = provider === 'gmail' ? gmailDraft : mailtoDraft;
    if (!url) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      // Open Gmail in a new tab so the admin stays on EquiAI
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <View>
      <Kicker>Admin only</Kicker>
      <Serif size={28} style={{ marginBottom: 6 }}>Assign roles</Serif>
      <Muted size={13} lh={20} style={{ marginBottom: 16 }}>
        Registration creates a Student account. Review name, email, and expected role. After you verify Faculty/Executive, send credentials so they can log in and change their password.
      </Muted>

      {issued ? (
        <Card tone="tint" style={{ marginBottom: 16 }}>
          <T size={14} w="semi" style={{ marginBottom: 6 }}>Credentials ready · {issued.name}</T>
          <T size={13} style={{ marginBottom: 4 }}>Email: <T size={13} w="semi">{issued.email}</T></T>
          <T size={13} style={{ marginBottom: 4 }}>Role: <T size={13} w="semi">{issued.role}</T></T>
          <T size={13} style={{ marginBottom: 10 }}>Temporary password: <T size={13} w="semi">{issued.password}</T></T>
          <Muted size={12} lh={18} style={{ marginBottom: 12 }}>
            A password-reset email was also requested for this address. Send the note below so they know their role and can change the password on first login.
          </Muted>
          <Row style={{ gap: 8, flexWrap: 'wrap' }}>
            {Platform.OS === 'web' ? (
              <>
                <Btn sm title="Open in Gmail" onPress={() => openEmailDraft('gmail')} />
                <Btn sm variant="outline" title="Default mail app" onPress={() => openEmailDraft('mailto')} />
              </>
            ) : null}
            <Btn sm variant="outline" title="Dismiss" onPress={() => setIssued(null)} />
          </Row>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', backgroundColor: colors.track, borderRadius: 999, padding: 3, alignSelf: 'flex-start', marginBottom: 16 }}>
        {([['pending', 'Needs verification'], ['all', 'All users']] as const).map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setFilter(k)} style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, backgroundColor: filter === k ? colors.ink : 'transparent' }}>
            <T size={13} w="semi" color={filter === k ? '#fff' : colors.muted}>{l}</T>
          </TouchableOpacity>
        ))}
      </View>

      <Guard s={st}>{(rows) => {
        const list = filter === 'pending' ? rows.filter(pending) : rows;
        if (!list.length) {
          return (
            <Empty
              title={filter === 'pending' ? 'No pending role requests' : 'No users yet'}
              text={filter === 'pending' ? 'When someone registers with Faculty or Executive as expected role, they appear here.' : 'Registered accounts will appear in this list.'}
            />
          );
        }
        return (
          <Card style={{ marginBottom: 16, padding: 0 }}>
            {list.map((p, i) => {
              const needs = pending(p);
              return (
                <View
                  key={p.id}
                  style={{
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    borderBottomWidth: i === list.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                    gap: 10,
                  }}
                >
                  <Row style={{ justifyContent: 'space-between', gap: 10 }}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <T w="semi" size={15}>{p.full_name || 'Unnamed user'}</T>
                      <T size={13} color={colors.muted}>{p.email || 'No email'}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Chip tone={p.role === 'admin' ? 'coral' : p.role === 'executive' ? 'amber' : p.role === 'faculty' ? 'green' : 'neutral'}>
                        Current · {p.role}
                      </Chip>
                      {p.requested_role ? (
                        <Chip tone={needs ? 'amber' : 'neutral'}>Expected · {p.requested_role}</Chip>
                      ) : null}
                    </View>
                  </Row>
                  {needs ? (
                    <View style={{ backgroundColor: colors.amberSoft, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.amberBorder }}>
                      <T size={12} w="semi" color={colors.amber} style={{ marginBottom: 4 }}>Verification needed</T>
                      <T size={12} color={colors.muted} lh={18}>
                        {p.full_name || 'This user'} ({p.email}) requested <T size={12} w="semi">{p.requested_role}</T>. Confirm their identity, then verify and assign.
                      </T>
                      <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                        <Btn
                          sm
                          title={busy ? '…' : `Verify & assign ${p.requested_role}`}
                          disabled={busy || !p.email}
                          onPress={() => p.email && confirmAsync(`Verify and assign ${p.requested_role} to ${p.full_name || p.email}?`, () => assign(p.email!, p.requested_role as Role, p.full_name || undefined), 'Verify role')}
                        />
                        <Btn
                          sm
                          variant="outline"
                          title="Keep as student"
                          disabled={busy || !p.email}
                          onPress={() => p.email && confirmAsync(`Keep ${p.full_name || p.email} as student?`, () => assign(p.email!, 'student', p.full_name || undefined), 'Confirm role')}
                        />
                      </Row>
                    </View>
                  ) : (
                    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                      {ROLES.filter((r) => r !== p.role).map((r) => (
                        <Btn key={r} sm variant="outline" title={r} disabled={busy || !p.email} onPress={() => p.email && confirmAsync(`Assign role “${r}” to ${p.full_name || p.email}?`, () => assign(p.email!, r, p.full_name || undefined), 'Confirm role')} />
                      ))}
                    </Row>
                  )}
                </View>
              );
            })}
          </Card>
        );
      }}</Guard>

      <Card>
        <T size={14} w="semi" style={{ marginBottom: 8 }}>Assign by email</T>
        <Muted size={12} style={{ marginBottom: 10 }}>If someone is missing from the list, enter their email and choose a role.</Muted>
        <Field icon="✉" placeholder="name@university.edu" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <T size={12} w="semi" style={{ marginBottom: 8 }}>New role</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {ROLES.map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setPick(r)}
              style={{
                paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5,
                borderColor: pick === r ? colors.ink : colors.border,
                backgroundColor: pick === r ? colors.ink : '#fff',
              }}
            >
              <T size={12} w="semi" color={pick === r ? '#fff' : colors.muted}>{r}</T>
            </TouchableOpacity>
          ))}
        </View>
        {msg ? <View style={{ backgroundColor: colors.coralSoft, borderRadius: 10, padding: 12, marginBottom: 12 }}><T size={12}>{msg}</T></View> : null}
        <Btn title={busy ? 'Saving…' : 'Assign role'} disabled={busy} onPress={submit} />
      </Card>
    </View>
  );
}
