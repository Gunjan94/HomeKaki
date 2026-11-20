import { StyleSheet, View } from 'react-native';

import { ramp } from '@/core/theme/tokens';
import { AppText } from '@/core/ui';

/** Coral count badge for list rows ("2 to approve"); core only ships it inside SectionHeader. */
export function CountBadge({ count }: { count: number }) {
  return (
    <View style={styles.badge}>
      <AppText variant="caption" weight="bold" color="#FFFFFF" tabular>{String(count)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: ramp.coral[700],
    alignItems: 'center', justifyContent: 'center',
  },
});
