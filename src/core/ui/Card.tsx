import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radius, spacing } from '@/core/theme/tokens';

export interface CardProps extends ViewProps {
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: 'default' | 'muted' | 'warning' | 'danger' | 'success';
}

const toneBg = {
  default: colors.surface, muted: colors.surfaceMuted, warning: '#FFF4E0', danger: '#FDECEC', success: '#EAF6EC',
} as const;

export function Card({ onPress, style, children, accessibilityLabel, tone = 'default', ...rest }: CardProps) {
  const s = [styles.card, { backgroundColor: toneBg[tone] }, style];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
        style={({ pressed }) => [s, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={s} {...rest}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.sm,
  },
});
