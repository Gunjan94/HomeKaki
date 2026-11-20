import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, minTouch, radius, ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Icon, isIconName, type IconLike } from './icons';

export type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSoft' | 'white' | 'glass' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  size?: ButtonSize;
  /** An icon name. Older screens still pass an emoji string; that renders as text until they are restyled. */
  icon?: IconLike;
  /** Show only the icon; `label` becomes the accessibility label. */
  iconOnly?: boolean;
  block?: boolean;
  disabled?: boolean;
  loading?: boolean;
  /** @deprecated use size="sm". */
  compact?: boolean;
  testID?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

const BG: Record<ButtonKind, string> = {
  primary: colors.primary,
  secondary: ramp.teal[50],
  ghost: colors.surface,
  danger: colors.danger,
  dangerSoft: semantic.danger.tint,
  white: colors.surface,
  glass: 'rgba(255,255,255,0.16)',
  success: semantic.success.text,
};
const FG: Record<ButtonKind, string> = {
  primary: colors.onPrimary,
  secondary: ramp.teal[800],
  ghost: ramp.sand[800],
  danger: '#FFFFFF',
  dangerSoft: semantic.danger.text,
  white: ramp.teal[800],
  glass: '#FFFFFF',
  success: '#FFFFFF',
};
const HEIGHT: Record<ButtonSize, number> = { sm: 40, md: 52, lg: 56 };
const ICON: Record<ButtonSize, number> = { sm: 18, md: 22, lg: 22 };

export function Button({
  label, onPress, kind = 'primary', size, icon, iconOnly, block, disabled, loading, compact, testID, accessibilityHint, style,
}: ButtonProps) {
  const s: ButtonSize = size ?? (compact ? 'sm' : 'md');
  const fg = disabled ? ramp.sand[500] : FG[kind];
  const glyph = icon ? (
    isIconName(icon) ? (
      <Icon name={icon} size={ICON[s]} color={fg} strokeWidth={2.2} />
    ) : (
      <Text style={{ fontSize: ICON[s] - 2 }}>{icon}</Text>
    )
  ) : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      hitSlop={s === 'sm' ? 4 : undefined}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: Math.max(HEIGHT[s], s === 'sm' ? 40 : minTouch),
          borderRadius: s === 'sm' ? radius.sm : radius.md,
          paddingHorizontal: iconOnly ? 0 : s === 'sm' ? 14 : 20,
          backgroundColor: disabled ? ramp.sand[200] : BG[kind],
        },
        iconOnly && { width: HEIGHT[s] },
        block && styles.block,
        kind === 'ghost' && !disabled && styles.ghost,
        (kind === 'primary' || kind === 'danger') && !disabled && styles.lift,
        kind === 'danger' && !disabled && { shadowColor: colors.danger },
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {glyph}
          {iconOnly ? null : (
            <AppText variant={s === 'sm' ? 'callout' : s === 'lg' ? 'headline' : 'body'} weight="bold" color={fg} style={styles.label}>
              {label}
            </AppText>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', alignSelf: 'auto' },
  block: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { textAlign: 'center', flexShrink: 1 },
  ghost: { borderWidth: 1.5, borderColor: ramp.sand[300] },
  lift: { shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
