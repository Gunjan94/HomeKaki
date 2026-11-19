import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';

export function SectionHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>{title}</AppText>
      {right}
    </View>
  );
}

export function EmptyState({ icon = '🏠', message }: { icon?: string; message: string }) {
  return (
    <View style={styles.empty}>
      <AppText style={{ fontSize: 44 }}>{icon}</AppText>
      <AppText muted style={{ textAlign: 'center' }}>{message}</AppText>
    </View>
  );
}

type PillTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
const pillBg: Record<PillTone, string> = {
  neutral: colors.surfaceMuted, success: '#EAF6EC', warning: '#FFF4E0', danger: '#FDECEC', info: '#E8F1FB',
};
const pillFg: Record<PillTone, string> = {
  neutral: colors.textMuted, success: colors.success, warning: colors.warning, danger: colors.danger, info: colors.info,
};

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: PillTone }) {
  return (
    <View style={[styles.pill, { backgroundColor: pillBg[tone] }]}>
      <AppText variant="caption" bold color={pillFg[tone]}>{label}</AppText>
    </View>
  );
}

export function Row({ children, gap = spacing.sm, wrap }: { children: React.ReactNode; gap?: number; wrap?: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }}>{children}</View>;
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, alignSelf: 'flex-start' },
});
