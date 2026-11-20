import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';

import { useT } from '@/core/i18n';
import { motion, ramp } from '@/core/theme/tokens';
import { useActiveJourney, useJourney } from './store';

export interface JourneyTargetProps {
  id: string;
  children: ReactNode;
  /** Corner radius of the wrapped element, so the ring hugs it. */
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Wraps an element a journey step can point at: a pulsing coral ring while it is the current target; tap advances. */
export function JourneyTarget({ id, children, radius = 20, style }: JourneyTargetProps) {
  const active = useActiveJourney()?.current.targetId === id;
  return (
    <View style={style}>
      {children}
      {active ? <Ring id={id} radius={radius} /> : null}
    </View>
  );
}

function Ring({ id, radius }: { id: string; radius: number }) {
  const { t } = useT();
  const tapTarget = useJourney((s) => s.tapTarget);
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.set(withRepeat(withTiming(0.35, { duration: motion.tapRingPulse / 2, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);

  const halo = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Pressable
      testID={`journey-target-${id}`}
      accessibilityRole="button"
      accessibilityLabel={t('actions.next')}
      onPress={() => tapTarget(id)}
      style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
    >
      <Animated.View pointerEvents="none" style={[styles.halo, { borderRadius: radius + 7 }, halo]} />
      <View pointerEvents="none" style={[styles.ring, { borderRadius: radius + 3 }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderWidth: 3, borderColor: ramp.coral[500] },
  halo: { position: 'absolute', top: -7, left: -7, right: -7, bottom: -7, borderWidth: 4, borderColor: 'rgba(220,106,71,0.28)' },
});
