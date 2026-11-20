import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { HeroSurface } from './HeroSurface';
import { Icon } from './icons';

export interface WalletHeroProps {
  /** e.g. "In Siti's wallet". */
  label: string;
  /** Amount in cents. */
  balanceCents: number;
  /** e.g. "After 2 pending spends · November". */
  caption?: string;
  /** Usually a white Button ("Top up") and a glass one ("Record spend"). */
  actions?: ReactNode;
  currency?: string;
  testID?: string;
}

export function formatMoney(cents: number, currency = 'S$'): string {
  const sign = cents < 0 ? '−' : '';
  return `${sign}${currency}${(Math.abs(cents) / 100).toFixed(2)}`;
}

/** Petty-cash balance hero on the teal surface. */
export function WalletHero({ label, balanceCents, caption, actions, currency = 'S$', testID = 'wallet-hero' }: WalletHeroProps) {
  const amount = formatMoney(balanceCents, currency);
  return (
    <HeroSurface testID={testID} style={styles.wrap}>
      <View style={styles.lab}>
        <Icon name="wallet" size={14} color="#FFFFFF" strokeWidth={2.2} />
        <AppText variant="caption" weight="bold" color="#FFFFFF" style={styles.labText}>{label}</AppText>
      </View>
      <AppText weight="bold" color="#FFFFFF" tabular style={styles.amount} accessibilityLabel={`${label}: ${amount}`}>
        {amount}
      </AppText>
      {caption ? <AppText variant="callout" weight="regular" color="rgba(255,255,255,0.86)">{caption}</AppText> : null}
      {actions ? <View style={styles.acts}>{actions}</View> : <View style={{ height: spacing.md }} />}
    </HeroSurface>
  );
}

const styles = StyleSheet.create({
  wrap: {},
  lab: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26, paddingHorizontal: 10, borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.14)', alignSelf: 'flex-start',
  },
  labText: { textTransform: 'uppercase', letterSpacing: 0.6 },
  amount: { fontSize: 40, lineHeight: 48, letterSpacing: -1, marginTop: 10, marginBottom: 2 },
  acts: { flexDirection: 'row', gap: 10, marginTop: spacing.lg, marginBottom: spacing.md },
});
