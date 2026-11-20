import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ramp } from '@/core/theme/tokens';
import { AppText } from './AppText';

export interface ProgressRingProps {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  /** Centre content; defaults to "value/max". */
  children?: ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}

export function ringOffset(value: number, max: number, circumference: number): number {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return circumference * (1 - ratio);
}

export function ProgressRing({
  value, max, size = 56, stroke = 6, color = ramp.teal[600], track = ramp.teal[100], children, accessibilityLabel, testID = 'progress-ring',
}: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const big = size >= 64;
  return (
    <View
      style={{ width: size, height: size }}
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
    >
      <Svg width={size} height={size} style={styles.rotate}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <Circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={ringOffset(value, max, c)}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        {children ?? (
          <View style={styles.row}>
            <AppText weight="bold" tabular style={{ fontSize: big ? 20 : 17, lineHeight: big ? 24 : 20 }}>{value}</AppText>
            <AppText weight="semibold" tabular muted style={{ fontSize: 11, lineHeight: 14 }}>/{max}</AppText>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rotate: { transform: [{ rotate: '-90deg' }] },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'baseline' },
});
