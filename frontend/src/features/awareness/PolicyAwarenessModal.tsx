import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { radius, shadow } from '../../theme/theme';
import { Btn, Kicker, Muted, T } from '../../components/Ui';
import type { Policy } from '../../lib/api';

type Props = {
  visible: boolean;
  policy: Policy | null;
  onAnswer: (knows: boolean) => Promise<void>;
  onSkip?: () => void;
};

export default function PolicyAwarenessModal({ visible, policy, onAnswer, onSkip }: Props) {
  const { colors } = useTheme();
  const [saving, setSaving] = useState(false);

  if (!policy) return null;

  const bodyPreview = (policy.body || '').replace(/\s+/g, ' ').trim().slice(0, 280);
  const hasMore = (policy.body || '').length > 280;

  const answer = async (knows: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      await onAnswer(knows);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onSkip}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: 'rgba(26,26,26,0.45)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}
        onPress={onSkip}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 420,
            backgroundColor: colors.cream,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 22,
            ...shadow,
          }}
        >
          <Kicker>Policy check</Kicker>
          <T size={22} w="bold" style={{ marginTop: 4, marginBottom: 6 }}>
            Do you know this policy?
          </T>
          <Muted size={13} style={{ marginBottom: 16 }}>
            Your answer helps us understand how familiar the community is with university rules.
          </Muted>

          <View
            style={{
              backgroundColor: colors.white,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 14,
              marginBottom: 18,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
              <View
                style={{
                  backgroundColor: colors.track,
                  borderRadius: radius.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                }}
              >
                <T size={11} w="semi" color={colors.muted}>{policy.code}</T>
              </View>
              {policy.section ? (
                <Muted size={11}>{policy.section}</Muted>
              ) : null}
            </View>
            <T size={16} w="semi" style={{ marginBottom: 8 }}>{policy.name}</T>
            <ScrollView style={{ maxHeight: 120 }} nestedScrollEnabled>
              <Muted size={13} lh={20}>
                {bodyPreview}{hasMore ? '…' : ''}
              </Muted>
            </ScrollView>
          </View>

          {saving ? (
            <View style={{ alignItems: 'center', paddingVertical: 12 }}>
              <ActivityIndicator color={colors.coral} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Btn title="No" variant="outline" block onPress={() => void answer(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Btn title="Yes" variant="black" block onPress={() => void answer(true)} />
              </View>
            </View>
          )}


          {onSkip && !saving ? (
            <Pressable onPress={onSkip} style={{ marginTop: 14, alignItems: 'center' }}>
              <Muted size={12}>Skip for now</Muted>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
