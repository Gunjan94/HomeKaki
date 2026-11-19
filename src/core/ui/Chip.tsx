import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: string;
  testID?: string;
}

export function Chip({ label, selected, onPress, icon, testID }: ChipProps) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label} onPress={onPress}
      style={[styles.chip, selected && styles.selected]}>
      <AppText variant="body" color={selected ? colors.onPrimary : colors.text}>
        {icon ? `${icon} ` : ''}{label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.accent, borderColor: colors.accent },
});
