import { Pressable, StyleSheet } from 'react-native';

import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText } from '@/core/ui';

export interface PackToggleProps {
  on: boolean;
  label: string;
  stateLabel: string;
  onToggle: (on: boolean) => void;
  testID?: string;
}

export function PackToggle({ on, label, stateLabel, onToggle, testID }: PackToggleProps) {
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label}
      onPress={() => onToggle(!on)} style={[styles.toggle, on && styles.on]}>
      <AppText color={on ? colors.onPrimary : colors.text}>{stateLabel}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: {
    minHeight: minTouch, minWidth: minTouch, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  on: { backgroundColor: colors.accent, borderColor: colors.accent },
});
