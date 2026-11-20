import { Pressable, StyleSheet, View } from 'react-native';

import { radius, ramp } from '@/core/theme/tokens';
import { AppText } from './AppText';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  testID?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'md' | 'lg';
  accessibilityLabel?: string;
  testID?: string;
}

export function SegmentedControl<T extends string>({ options, value, onChange, size = 'md', accessibilityLabel, testID }: SegmentedControlProps<T>) {
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} testID={testID}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={o.testID ?? `segment-${o.value}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              if (!on) onChange(o.value);
            }}
            style={[styles.seg, size === 'lg' ? styles.lg : styles.md, on && styles.on]}
          >
            <AppText variant={size === 'lg' ? 'callout' : 'subhead'} weight="semibold" color={on ? ramp.sand[900] : ramp.sand[700]} numberOfLines={1}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: ramp.sand[200], borderRadius: radius.sm, padding: 3, gap: 2 },
  seg: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 9, paddingHorizontal: 12 },
  md: { minHeight: 40 },
  lg: { minHeight: 44 },
  on: {
    backgroundColor: '#FFFFFF', shadowColor: ramp.sand[800], shadowOpacity: 0.14, shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
});
