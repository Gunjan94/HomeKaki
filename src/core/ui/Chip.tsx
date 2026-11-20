import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, ramp, spacing, tones, type Tone } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Glyph, Icon, isIconName, type IconLike } from './icons';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconLike;
  /** Static tinted chip (no onPress): "Pasar basah", "Low stock"… Ignored when selected. */
  tone?: Tone;
  size?: 'md' | 'lg';
  testID?: string;
}

export function Chip({ label, selected, onPress, icon, tone, size = onPress ? 'lg' : 'md', testID }: ChipProps) {
  const tinted = tone && !selected ? tones[tone] : null;
  const fg = selected ? colors.onPrimary : tinted ? tinted.fg : ramp.sand[800];
  const iconSize = size === 'lg' ? 16 : 14;
  const content = (
    <>
      {icon ? (isIconName(icon) ? <Icon name={icon} size={iconSize} color={fg} strokeWidth={2.2} /> : <Glyph icon={icon} size={iconSize} />) : null}
      <AppText variant={size === 'lg' ? 'subhead' : 'caption'} weight="semibold" color={fg} numberOfLines={1}>{label}</AppText>
    </>
  );
  const style = [
    styles.chip,
    size === 'lg' ? styles.lg : styles.md,
    tinted ? { backgroundColor: tinted.bg } : styles.outline,
    selected && styles.selected,
  ];
  if (!onPress) return <View testID={testID} style={style}>{content}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [style, pressed && { opacity: 0.85 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  md: { minHeight: 24, paddingHorizontal: 9 },
  lg: { minHeight: 40, paddingHorizontal: spacing.md },
  outline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: ramp.sand[300] },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
});
