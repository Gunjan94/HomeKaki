import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { colors, elevation as shadows, radius, semantic, spacing, type ElevationLevel } from '@/core/theme/tokens';

export type CardTone = 'default' | 'muted' | 'warning' | 'danger' | 'success' | 'info';

export interface CardProps extends ViewProps {
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: CardTone;
  /** 1 list rows / chips (default), 2 cards and hero, 3 sheets and toasts, 0 flat. */
  elevation?: ElevationLevel;
  /** Inner padding; false for edge-to-edge content such as grouped list rows. */
  padded?: boolean;
}

const BG: Record<CardTone, string> = {
  default: colors.surface,
  muted: colors.surfaceMuted,
  warning: semantic.warning.tint,
  danger: semantic.danger.tint,
  success: semantic.success.tint,
  info: semantic.info.tint,
};
const EDGE: Partial<Record<CardTone, string>> = { warning: '#F6DDB0', danger: '#F4C7BE', success: '#C9E7D5', info: '#C9DCF0' };

export function Card({ onPress, style, children, accessibilityLabel, tone = 'default', elevation = 1, padded = true, testID, ...rest }: CardProps) {
  const s = [
    styles.card,
    shadows[elevation],
    { backgroundColor: BG[tone] },
    EDGE[tone] ? { borderWidth: 1, borderColor: EDGE[tone] } : null,
    padded ? styles.padded : styles.flush,
    style,
  ];
  if (onPress) {
    return (
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
        style={({ pressed }) => [s, pressed && styles.pressed]}>
        {children}
      </Pressable>
    );
  }
  return <View testID={testID} style={s} {...rest}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg },
  padded: { padding: spacing.lg, gap: spacing.sm },
  flush: {},
  pressed: { opacity: 0.9 },
});
