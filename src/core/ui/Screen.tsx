import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/core/i18n';
import { colors, fontSize, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { DemoBanner } from './DemoBanner';
import { HelpButton } from './HelpButton';
import { Icon } from './icons';

export interface ScreenProps {
  title?: string;
  subtitle?: string;
  /** Small uppercase line above the large title (e.g. the date). */
  eyebrow?: string;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  /** Extra controls in the top bar, left of the SOS pill. */
  headerRight?: ReactNode;
  /** Replaces the back link on the left of the top bar (e.g. the helper's avatar + name). */
  leading?: ReactNode;
  /** Shown at the right of the large-title row (e.g. a ProgressRing). */
  titleRight?: ReactNode;
  /** `true` shows "Back"; a string sets the label. */
  back?: boolean | string;
  onBack?: () => void;
  /** The SOS pill is on every screen (L1); hide it on the help screens themselves. */
  hideHelp?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Screen({
  title, subtitle, eyebrow, children, scroll = true, footer, headerRight, leading, titleRight, back, onBack, hideHelp, contentStyle, testID,
}: ScreenProps) {
  const { t } = useT();
  const backLabel = typeof back === 'string' ? back : t('actions.back');
  const showNav = !!back || !!leading || !!headerRight || !hideHelp;
  const header = (
    <>
      {showNav ? (
        <View style={styles.navRow}>
          {back ? (
            <Pressable
              testID="screen-back"
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              hitSlop={8}
              onPress={onBack ?? (() => router.back())}
              style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
            >
              <Icon name="chev-l" size={24} color={colors.primary} />
              <AppText variant="headline" weight="medium" color={colors.primary}>{backLabel}</AppText>
            </Pressable>
          ) : leading}
          <View style={{ flex: 1 }} />
          {headerRight}
          {hideHelp ? null : <HelpButton />}
        </View>
      ) : null}
      {title || eyebrow ? (
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            {eyebrow ? <AppText eyebrow>{eyebrow}</AppText> : null}
            {title ? <AppText variant="display" accessibilityRole="header" style={styles.title}>{title}</AppText> : null}
            {subtitle ? <AppText variant="callout" muted>{subtitle}</AppText> : null}
          </View>
          {titleRight}
        </View>
      ) : null}
    </>
  );
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']} testID={testID}>
      <DemoBanner />
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }, contentStyle]}>
          {header}
          {children}
        </View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.lg, paddingBottom: spacing.xxl * 3 },
  navRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -spacing.sm, paddingRight: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md, marginTop: -spacing.sm },
  title: { marginTop: 2, fontSize: fontSize.display },
  footer: {
    padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.surface,
  },
});
