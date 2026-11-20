import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, ramp, semantic, spacing, type Tone } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { Glyph, Icon, IconTile, isIconName, type IconLike, type IconName } from './icons';

export interface SectionHeaderProps {
  title: string;
  icon?: IconName;
  /** Shown after the title as "· 3" (or a string such as "2 left"). */
  count?: number | string;
  /** Count as a coral badge instead of muted text ("Needs you" style). */
  badge?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
  testID?: string;
}

export function SectionHeader({ title, icon, count, badge, actionLabel, onAction, right, testID }: SectionHeaderProps) {
  const hasCount = count !== undefined && count !== '';
  return (
    <View style={styles.section} testID={testID}>
      {icon ? <Icon name={icon} size={20} color={colors.textMuted} /> : null}
      <AppText variant="callout" weight="bold" accessibilityRole="header" color={ramp.sand[800]}>{title}</AppText>
      {hasCount && badge ? (
        <View style={styles.badge}><AppText variant="caption" weight="bold" color="#FFFFFF" tabular>{String(count)}</AppText></View>
      ) : hasCount ? (
        <AppText variant="caption" muted tabular>· {count}</AppText>
      ) : null}
      <View style={{ flex: 1 }} />
      {right}
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12} style={styles.action}>
          <AppText variant="subhead" weight="semibold" color={colors.primary}>{actionLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface EmptyStateProps {
  icon?: IconLike;
  tone?: Tone;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

export function EmptyState({ icon = 'home', tone = 'success', title, message, actionLabel, onAction, testID }: EmptyStateProps) {
  return (
    <View style={styles.empty} testID={testID}>
      {isIconName(icon) ? <IconTile name={icon} tone={tone} size="lg" /> : <Glyph icon={icon} size={44} />}
      {title ? <AppText variant="headline" style={styles.center}>{title}</AppText> : null}
      <AppText variant="subhead" muted style={styles.center}>{message}</AppText>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} size="sm" kind="secondary" /> : null}
    </View>
  );
}

export type PillTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'teal' | 'coral' | 'plum' | 'amber';
const PILL: Record<PillTone, { bg: string; fg: string }> = {
  neutral: { bg: ramp.sand[100], fg: ramp.sand[700] },
  success: { bg: semantic.success.tint, fg: semantic.success.text },
  warning: { bg: semantic.warning.tint, fg: semantic.warning.text },
  danger: { bg: semantic.danger.tint, fg: semantic.danger.text },
  info: { bg: semantic.info.tint, fg: semantic.info.text },
  teal: { bg: ramp.teal[50], fg: ramp.teal[700] },
  coral: { bg: ramp.coral[50], fg: ramp.coral[700] },
  plum: { bg: ramp.plum[50], fg: ramp.plum[700] },
  amber: { bg: ramp.amber[50], fg: ramp.amber[700] },
};

export interface StatusPillProps {
  label: string;
  tone?: PillTone;
  icon?: IconName;
  testID?: string;
}

/** Small status label: "Late", "Pending", "Approved"… (24 pt, tinted). */
export function StatusPill({ label, tone = 'neutral', icon, testID }: StatusPillProps) {
  const c = PILL[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]} testID={testID}>
      {icon ? <Icon name={icon} size={14} color={c.fg} strokeWidth={2.2} /> : null}
      <AppText variant="caption" weight="semibold" color={c.fg} numberOfLines={1}>{label}</AppText>
    </View>
  );
}

/** @deprecated use StatusPill. */
export function Pill({ label, tone = 'neutral' }: { label: string; tone?: PillTone }) {
  return <StatusPill label={label} tone={tone} />;
}

export function Row({ children, gap = spacing.sm, wrap }: { children: ReactNode; gap?: number; wrap?: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }}>{children}</View>;
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs, marginTop: spacing.sm },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 7, backgroundColor: ramp.coral[700], alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 32, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  center: { textAlign: 'center' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24, paddingHorizontal: 9,
    borderRadius: radius.pill, alignSelf: 'flex-start',
  },
});
