import React, { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { Btn, Card, Muted, Serif, T } from './Ui';
import type { AsyncState } from '../lib/ctx';
import { useApp } from '../lib/ctx';

export function Loading() {
  const { colors } = useTheme();
  return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={colors.coral} /></View>;
}
export function ErrorBox({ message }: { message: string }) {
  const { refresh } = useApp();
  return (
    <Card tone="coral">
      <Serif size={20} style={{ marginBottom: 4 }}>Something went wrong</Serif>
      <Muted size={13} lh={19}>{message}</Muted>
      <Btn sm title="Retry" onPress={refresh} style={{ marginTop: 12 }} />
    </Card>
  );
}
export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <Card>
      <Serif size={20} style={{ marginBottom: 4 }}>{title}</Serif>
      <Muted size={13} lh={19}>{text}</Muted>
      {action ? <View style={{ marginTop: 12 }}>{action}</View> : null}
    </Card>
  );
}
export function Guard<T>({ s, children }: { s: AsyncState<T>; children: (data: T) => ReactNode }) {
  if (s.loading) return <Loading />;
  if (s.error) return <ErrorBox message={s.error} />;
  if (s.data === undefined || s.data === null) return <Empty title="Nothing here" text="No data to show yet." />;
  return <>{children(s.data)}</>;
}
