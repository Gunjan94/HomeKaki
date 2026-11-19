import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouch, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';

export interface ListRowProps {
  icon?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  testID?: string;
}

export function ListRow({ icon, title, subtitle, right, onPress, testID }: ListRowProps) {
  const body = (
    <View style={styles.row}>
      {icon ? <AppText style={styles.icon}>{icon}</AppText> : null}
      <View style={styles.text}>
        <AppText variant="bodyLarge">{title}</AppText>
        {subtitle ? <AppText variant="caption" muted>{subtitle}</AppText> : null}
      </View>
      {right}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch,
    paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  icon: { fontSize: 28, width: 40, textAlign: 'center' },
  text: { flex: 1 },
});
