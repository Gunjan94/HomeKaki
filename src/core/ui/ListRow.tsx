import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, helperMinTouch, ramp, spacing, type Tone } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Card } from './Card';
import { Glyph, Icon, IconTile, isIconName, type IconLike } from './icons';

export interface ListRowProps {
  /** Leading icon: an icon name renders in an IconTile (use `tone`); older screens may pass an emoji. */
  icon?: IconLike;
  tone?: Tone;
  /** Custom leading element (Avatar, check box…) instead of `icon`. */
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  /** Trailing value text (e.g. "S$218.20", "Bahasa Indonesia"). */
  value?: string;
  /** Trailing element (chip, switch, button). */
  right?: ReactNode;
  /** Trailing chevron; defaults to on for pressable rows without `right`. */
  chevron?: boolean;
  onPress?: () => void;
  /** Helper screens: taller row (72) and larger touch target. */
  large?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function ListRow({
  icon, tone = 'sand', leading, title, subtitle, value, right, chevron, onPress, large, disabled, accessibilityLabel, testID, style,
}: ListRowProps) {
  const lead =
    leading ??
    (icon ? (
      isIconName(icon) ? <IconTile name={icon} tone={tone} /> : <View style={styles.emoji}><Glyph icon={icon} size={26} /></View>
    ) : null);
  const showChevron = chevron ?? (!!onPress && !right);
  const body = (
    <View style={[styles.row, large && styles.large, style]}>
      {lead}
      <View style={styles.text}>
        <AppText variant="headline" numberOfLines={2}>{title}</AppText>
        {subtitle ? <AppText variant="subhead" muted>{subtitle}</AppText> : null}
      </View>
      {value ? <AppText variant="subhead" muted tabular numberOfLines={1} style={styles.value}>{value}</AppText> : null}
      {right}
      {showChevron ? <Icon name="chev-r" size={20} color={ramp.sand[400]} /> : null}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed, disabled && styles.disabled]}
    >
      {body}
    </Pressable>
  );
}

/** Inset grouped list: a card with hairline separators between rows. */
export function ListGroup({ children, testID, style }: { children: ReactNode; testID?: string; style?: StyleProp<ViewStyle> }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Card padded={false} testID={testID} style={style}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 ? <View style={styles.sep} /> : null}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64,
    paddingVertical: spacing.md, paddingHorizontal: 14,
  },
  large: { minHeight: Math.max(72, helperMinTouch) },
  emoji: { width: 44, alignItems: 'center' },
  text: { flex: 1, minWidth: 0 },
  value: { maxWidth: '45%' },
  sep: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border },
  pressed: { backgroundColor: colors.surfaceMuted },
  disabled: { opacity: 0.5 },
});
