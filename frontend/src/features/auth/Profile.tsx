import React, { useEffect, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { colors } from '../../theme/theme';
import { Btn, Card, Chip, Field, Muted, Row, Serif, T } from '../../components/Ui';
import { confirmAsync, ROLE_LABEL, useApp } from '../../lib/ctx';
import { supabase } from '../../lib/supabase';

const AVATAR: Record<string, string> = {
  student: '#1A1A1A',
  faculty: '#6BB8A8',
  executive: '#E07A5F',
  admin: '#1A1A1A',
};

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

type AppProfileCtx = ReturnType<typeof useApp> & {
  refreshProfile?: () => Promise<void>;
  avatarUrl?: string | null;
};

async function pickImageFile(): Promise<{ blob: Blob; ext: string; preview: string } | null> {
  // Web file picker (Expo web + browser)
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = ACCEPT;
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) { resolve(null); return; }
        if (!file.type.startsWith('image/')) {
          resolve(null);
          return;
        }
        if (file.size > MAX_BYTES) {
          resolve(null);
          return;
        }
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        const preview = URL.createObjectURL(file);
        resolve({ blob: file, ext, preview });
      };
      input.click();
    });
  }

  // Native: optional expo-image-picker if installed
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ImagePicker = require('expo-image-picker');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return null;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
      base64: false,
    });
    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    const uri = asset.uri as string;
    const res = await fetch(uri);
    const blob = await res.blob();
    if (blob.size > MAX_BYTES) return null;
    const ext = (uri.split('.').pop() || 'jpg').toLowerCase().split('?')[0] || 'jpg';
    return { blob, ext, preview: uri };
  } catch {
    return null;
  }
}

function AvatarView({
  uri,
  name,
  role,
  size = 64,
}: {
  uri?: string | null;
  name: string;
  role: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const showImg = !!uri && !failed;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: AVATAR[role] || colors.ink,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {showImg ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          onError={() => setFailed(true)}
        />
      ) : (
        <T size={Math.round(size * 0.38)} w="semi" color="#fff">
          {(name || '?').charAt(0).toUpperCase()}
        </T>
      )}
    </View>
  );
}

export default function Profile() {
  const ctx = useApp() as AppProfileCtx;
  const { role, userId, name, email, go, toast, params, refreshProfile, signOut, avatarUrl } = ctx;

  const startEdit = params?.edit === true;
  const [editing, setEditing] = useState(!!startEdit);

  const [fullName, setFullName] = useState(name || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const [localAvatar, setLocalAvatar] = useState<string | null>(avatarUrl || null);
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');

  useEffect(() => {
    setFullName(name || '');
  }, [name]);

  useEffect(() => {
    setLocalAvatar(avatarUrl || null);
  }, [avatarUrl]);

  useEffect(() => {
    if (params?.edit) setEditing(true);
  }, [params?.edit]);

  const uploadPhoto = async () => {
    setMsg('');
    setPhotoBusy(true);
    try {
      if (!userId) throw new Error('You must be signed in to upload a photo.');

      const picked = await pickImageFile();
      if (!picked) {
        throw new Error(
          Platform.OS === 'web'
            ? 'No image selected, or file is over 3 MB / not an image.'
            : 'Could not open the photo library. Install expo-image-picker and allow photo access, or upload from the web app.',
        );
      }

      // Always store as avatar under the user folder
      const ext = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(picked.ext) ? picked.ext : 'jpg';
      const path = `${userId}/avatar.${ext}`;
      const contentType =
        picked.blob.type
        || (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg');

      // Prefer ArrayBuffer — more reliable than Blob in RN/Expo
      const buffer = await picked.blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      // Remove any previous avatar files, then upload (avoids upsert policy issues)
      await supabase.storage.from('avatars').remove([
        `${userId}/avatar.jpg`,
        `${userId}/avatar.jpeg`,
        `${userId}/avatar.png`,
        `${userId}/avatar.webp`,
        `${userId}/avatar.gif`,
        path,
      ]);

      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, bytes, { contentType, cacheControl: '3600', upsert: true });
      if (upErr) {
        throw new Error(
          `Storage upload failed: ${upErr.message}. `
          + 'In Supabase, run 004_avatar.sql (create public “avatars” bucket + storage policies).',
        );
      }

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
      if (!pub?.publicUrl) throw new Error('Could not get public URL for the uploaded photo.');
      const publicUrl = `${pub.publicUrl}?v=${Date.now()}`;

      // Prefer security-definer RPC (avoids profiles RLS permission denied)
      const { data: rpcUrl, error: rpcErr } = await supabase.rpc('set_my_avatar', { p_url: publicUrl });
      if (rpcErr) {
        // Fallback: direct update if RPC not deployed yet
        const { data: updated, error: dbErr } = await supabase
          .from('profiles')
          .update({ avatar_url: publicUrl })
          .eq('id', userId)
          .select('id, avatar_url')
          .maybeSingle();
        if (dbErr || !updated) {
          throw new Error(
            `Photo uploaded, but profile was not updated: ${(rpcErr || dbErr)?.message || 'permission denied'}. `
            + 'Run the latest 004_avatar.sql in Supabase SQL Editor (creates set_my_avatar + profiles_update_own).',
          );
        }
      }

      setLocalAvatar(publicUrl);
      // Refresh name/avatar in header without leaving this screen
      if (refreshProfile) await refreshProfile();
      toast('Profile photo updated', 'success');
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Could not upload photo';
      setMsg(m);
      toast(m, 'error');
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = () => {
    confirmAsync('Remove your profile photo?', async () => {
      setPhotoBusy(true);
      setMsg('');
      try {
        // Best-effort delete of common object names
        await supabase.storage.from('avatars').remove([
          `${userId}/avatar.jpg`,
          `${userId}/avatar.jpeg`,
          `${userId}/avatar.png`,
          `${userId}/avatar.webp`,
          `${userId}/avatar.gif`,
        ]);
        const { error: rpcErr } = await supabase.rpc('clear_my_avatar');
        if (rpcErr) {
          const { error } = await supabase
            .from('profiles')
            .update({ avatar_url: null })
            .eq('id', userId);
          if (error) throw error;
        }
        setLocalAvatar(null);
        if (refreshProfile) await refreshProfile();
        toast('Profile photo removed', 'info');
      } catch (e) {
        setMsg(e instanceof Error ? e.message : 'Could not remove photo');
      } finally {
        setPhotoBusy(false);
      }
    }, 'Remove photo');
  };

  const save = () => {
    confirmAsync('Save changes to your profile?', async () => {
      setBusy(true);
      setMsg('');
      try {
        const trimmed = fullName.trim();
        if (!trimmed || trimmed.length < 2) {
          throw new Error('Enter your full name (at least 2 characters).');
        }

        const { error } = await supabase
          .from('profiles')
          .update({ full_name: trimmed })
          .eq('id', userId);
        if (error) throw error;

        if (newPw || newPw2) {
          if (newPw.length < 8) throw new Error('New password must be at least 8 characters.');
          if (newPw !== newPw2) throw new Error('The two passwords do not match.');
          const { error: pwErr } = await supabase.auth.updateUser({ password: newPw });
          if (pwErr) throw pwErr;
        }

        if (refreshProfile) await refreshProfile();
        setNewPw('');
        setNewPw2('');
        setEditing(false);
        toast(newPw ? 'Profile and password updated' : 'Profile updated', 'success');
      } catch (e) {
        setMsg(e instanceof Error ? e.message : 'Could not save profile');
      } finally {
        setBusy(false);
      }
    }, 'Save profile');
  };

  const cancel = () => {
    setFullName(name || '');
    setNewPw('');
    setNewPw2('');
    setMsg('');
    setEditing(false);
    if (params?.edit) go('profile');
  };

  return (
    <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <T size={13} color={colors.muted} style={{ marginBottom: 2 }}>Account</T>
      <Serif size={28} style={{ marginBottom: 6 }}>{editing ? 'Edit profile' : 'Your profile'}</Serif>
      <Muted size={13} style={{ marginBottom: 20 }}>
        {editing
          ? 'Update your photo and how your name appears across EquiAI.'
          : 'This is how other participants see you on requests and votes.'}
      </Muted>

      <Card style={{ marginBottom: 16 }}>
        <Row style={{ gap: 14, alignItems: 'center', marginBottom: 12 }}>
          <AvatarView uri={localAvatar} name={fullName || name || email} role={role} size={72} />
          <View style={{ flex: 1 }}>
            {!editing ? (
              <>
                <T size={18} w="semi">{name || '—'}</T>
                <Muted size={13}>{email}</Muted>
                <Row style={{ marginTop: 8, gap: 8, flexWrap: 'wrap' }}>
                  <Chip tone="neutral">{ROLE_LABEL[role] || role}</Chip>
                </Row>
              </>
            ) : (
              <Muted size={12}>
                Upload a square photo when possible (JPG, PNG, or WebP, max 3 MB). Role and email stay institution-managed.
              </Muted>
            )}
          </View>
        </Row>

        <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: editing ? 8 : 0 }}>
          <Btn
            sm
            title={photoBusy ? 'Uploading…' : localAvatar ? 'Change photo' : 'Upload photo'}
            disabled={photoBusy || busy}
            onPress={() => { void uploadPhoto(); }}
          />
          {localAvatar ? (
            <Btn sm variant="outline" title="Remove photo" disabled={photoBusy || busy} onPress={removePhoto} />
          ) : null}
        </Row>

        {editing ? (
          <View style={{ marginTop: 12 }}>
            <T size={12} w="semi" style={{ marginBottom: 6 }}>Full name</T>
            <Field icon="👤" placeholder="Your full name" value={fullName} onChangeText={setFullName} />

            <T size={12} w="semi" style={{ marginBottom: 6, marginTop: 8 }}>Email</T>
            <Field icon="✉" value={email} onChangeText={() => {}} />
            <Muted size={11} style={{ marginTop: -4, marginBottom: 12 }}>
              Email cannot be changed here. Contact an admin if you need a different login address.
            </Muted>

            <T size={12} w="semi" style={{ marginBottom: 6 }}>Role</T>
            <View style={{ marginBottom: 14 }}>
              <Chip tone="neutral">{ROLE_LABEL[role] || role}</Chip>
            </View>

            <Serif size={16} style={{ marginBottom: 6 }}>Change password (optional)</Serif>
            <Muted size={12} style={{ marginBottom: 10 }}>Leave blank to keep your current password.</Muted>
            <Field icon="🔒" secure placeholder="New password" value={newPw} onChangeText={setNewPw} />
            <Field icon="🔒" secure placeholder="Confirm new password" value={newPw2} onChangeText={setNewPw2} />
          </View>
        ) : (
          <View style={{ marginTop: 12, gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Muted size={13}>Full name</Muted>
              <T size={13} w="semi">{name || '—'}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Muted size={13}>Email</Muted>
              <T size={13} w="semi">{email}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Muted size={13}>Role</Muted>
              <T size={13} w="semi">{ROLE_LABEL[role] || role}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Muted size={13}>User ID</Muted>
              <T size={11} color={colors.muted} numberOfLines={1} style={{ maxWidth: '58%' }}>{userId}</T>
            </Row>
          </View>
        )}
      </Card>

      {msg ? (
        <View style={{ backgroundColor: colors.coralSoft, borderRadius: 12, padding: 12, marginBottom: 12 }}>
          <T size={12}>{msg}</T>
        </View>
      ) : null}

      {editing ? (
        <Row style={{ gap: 10, flexWrap: 'wrap' }}>
          <Btn title={busy ? 'Saving…' : 'Save changes'} disabled={busy || photoBusy} onPress={save} />
          <Btn variant="outline" title="Cancel" disabled={busy || photoBusy} onPress={cancel} />
        </Row>
      ) : (
        <Row style={{ gap: 10, flexWrap: 'wrap' }}>
          <Btn title="Edit profile" onPress={() => setEditing(true)} />
          <Btn variant="outline" title="Home" onPress={() => go('home')} />
          <Btn variant="outline" title="Sign out" onPress={() => { signOut(); toast('Signed out', 'info'); }} />
        </Row>
      )}
    </View>
  );
}
