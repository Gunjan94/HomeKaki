import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, ramp, semantic, spacing, type Tone } from '@/core/theme/tokens';
import { AppText, Card, IconTile, type IconName } from '@/core/ui';

export type MetricState = 'ok' | 'alert' | 'none';

interface MetricTileProps {
  icon: IconName;
  tone: Tone;
  label: string;
  value: string;
  unit?: string;
  status: string;
  state: MetricState;
  children?: ReactNode;
  onPress?: () => void;
  testID?: string;
}

const DOT: Record<MetricState, string> = { ok: semantic.success.fill, alert: semantic.danger.fill, none: ramp.sand[400] };

/** One of the 2×2 "Today" tiles on a person's overview. */
export function MetricTile({ icon, tone, label, value, unit, status, state, children, onPress, testID }: MetricTileProps) {
  const alert = state === 'alert';
  return (
    <Card
      onPress={onPress}
      tone={alert ? 'danger' : 'default'}
      accessibilityLabel={[label, value, unit, status].filter(Boolean).join(', ')}
      testID={testID}
      style={styles.tile}
    >
      <View style={styles.head}>
        <IconTile name={icon} tone={alert ? 'danger' : tone} size="sm" />
        <AppText variant="caption" weight="semibold" color={ramp.sand[800]} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</AppText>
      </View>
      <View style={styles.value}>
        <AppText variant="title1" tabular numberOfLines={1} adjustsFontSizeToFit>{value}</AppText>
        {unit ? <AppText variant="caption" muted>{unit}</AppText> : null}
      </View>
      <View style={styles.status}>
        <View style={[styles.dot, { backgroundColor: DOT[state] }]} />
        <AppText variant="caption" weight={alert ? 'bold' : 'medium'} color={alert ? semantic.danger.text : colors.textMuted} style={{ flexShrink: 1 }}>
          {status}
        </AppText>
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 0, padding: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: spacing.xs },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
