import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { DemoBanner } from './DemoBanner';
import { HelpButton } from './HelpButton';

export interface ScreenProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  headerRight?: ReactNode;
  /** L1: the 🆘 Help button is on every titled screen; hide it on the help screens themselves. */
  hideHelp?: boolean;
  testID?: string;
}

export function Screen({ title, subtitle, children, scroll = true, footer, headerRight, hideHelp, testID }: ScreenProps) {
  const header = title || !hideHelp ? (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        {title ? <AppText variant="display" accessibilityRole="header">{title}</AppText> : null}
        {subtitle ? <AppText muted>{subtitle}</AppText> : null}
      </View>
      {headerRight}
      {hideHelp ? null : <HelpButton />}
    </View>
  ) : null;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']} testID={testID}>
      <DemoBanner />
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>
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
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  footer: { padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.surface },
});
