import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';

type Kind = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: Kind;
  icon?: string; // emoji
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  testID?: string;
  accessibilityHint?: string;
}

const bg: Record<Kind, string> = {
  primary: colors.primary, secondary: colors.surfaceMuted, danger: colors.danger,
  ghost: 'transparent', success: colors.success,
};
const fg: Record<Kind, string> = {
  primary: colors.onPrimary, secondary: colors.text, danger: '#fff', ghost: colors.primary, success: '#fff',
};

export function Button({ label, onPress, kind = 'primary', icon, disabled, loading, compact, testID, accessibilityHint }: ButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        { backgroundColor: bg[kind], opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        kind === 'ghost' && styles.ghost,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg[kind]} />
      ) : (
        <View style={styles.row}>
          {icon ? <AppText variant="bodyLarge">{icon}</AppText> : null}
          <AppText variant="bodyLarge" bold color={fg[kind]}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouch, borderRadius: radius.md, paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm, alignItems: 'center', justifyContent: 'center',
  },
  compact: { minHeight: 40, paddingHorizontal: spacing.md },
  ghost: { borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
