import { StyleSheet, View } from 'react-native';

import { radius, ramp } from '@/core/theme/tokens';

export function ProgressBar({ value, max, color, testID }: { value: number; max: number; color: string; testID?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
      testID={testID}
    >
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: radius.pill, backgroundColor: ramp.sand[200], overflow: 'hidden', flex: 1 },
  fill: { height: '100%', borderRadius: radius.pill },
});
