import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { colors, minTouch, motion, ramp } from '@/core/theme/tokens';

export interface PackToggleProps {
  on: boolean;
  label: string;
  /** Spoken state ("On" / "Off"); the switch role already announces checked. */
  stateLabel?: string;
  onToggle: (on: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

const W = 51;
const H = 31;
const KNOB = 27;

/** iOS-style switch with a 48 pt touch area. */
export function PackToggle({ on, label, stateLabel, onToggle, disabled, testID }: PackToggleProps) {
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(on ? W - KNOB - 4 : 0, { duration: motion.scrimFade }) }] }), [on]);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: on, disabled: !!disabled }}
      accessibilityLabel={label}
      accessibilityValue={stateLabel ? { text: stateLabel } : undefined}
      disabled={disabled}
      onPress={() => onToggle(!on)}
      hitSlop={8}
      style={styles.hit}
    >
      <View style={[styles.track, on && styles.on, disabled && styles.disabled]}>
        <Animated.View style={[styles.knob, knob]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: minTouch, minWidth: minTouch, alignItems: 'center', justifyContent: 'center' },
  track: { width: W, height: H, borderRadius: H / 2, backgroundColor: ramp.sand[300], padding: 2 },
  on: { backgroundColor: colors.primary },
  disabled: { opacity: 0.5 },
  knob: {
    width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#FFFFFF',
    shadowColor: ramp.sand[900], shadowOpacity: 0.2, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2,
  },
});
