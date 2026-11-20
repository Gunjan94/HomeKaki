import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { radius, ramp } from '@/core/theme/tokens';

/** The deep-teal gradient card behind the Now card and the wallet hero (two soft coral / teal glows). */
export function HeroSurface({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[styles.shadow, style]} testID={testID}>
      <View style={styles.clip}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
          <Defs>
            <LinearGradient id="hero-bg" x1="0" y1="0" x2="0.55" y2="1">
              <Stop offset="0" stopColor="#15776C" />
              <Stop offset="0.6" stopColor={ramp.teal[700]} />
              <Stop offset="1" stopColor={ramp.teal[800]} />
            </LinearGradient>
            <RadialGradient id="hero-coral" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={ramp.coral[300]} stopOpacity="0.42" />
              <Stop offset="0.7" stopColor={ramp.coral[300]} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="hero-teal" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={ramp.teal[200]} stopOpacity="0.22" />
              <Stop offset="0.7" stopColor={ramp.teal[200]} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#hero-bg)" />
          <Circle cx="92%" cy="-10" r="110" fill="url(#hero-coral)" />
          <Circle cx="5%" cy="105%" r="80" fill="url(#hero-teal)" />
        </Svg>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: radius.xl, backgroundColor: ramp.teal[700],
    shadowColor: ramp.teal[800], shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 14 }, elevation: 6,
  },
  clip: { borderRadius: radius.xl, overflow: 'hidden', paddingTop: 18, paddingHorizontal: 18, paddingBottom: 8 },
});
