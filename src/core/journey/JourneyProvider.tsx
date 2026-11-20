import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { StoryBar } from './StoryBar';

/** Hosts the StoryBar above every screen while a journey plays. Mounted once in the root layout. */
export function JourneyProvider({ children }: { children: ReactNode }) {
  return (
    <View style={styles.fill}>
      {children}
      <StoryBar />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
