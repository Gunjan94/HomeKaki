import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { radius, semantic, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Icon } from './icons';

/** L1 — the SOS pill: help & emergency numbers are one tap away from every screen. */
export function HelpButton() {
  const { t } = useT();
  return (
    <Pressable
      testID="help-button"
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.sos')} — ${t('help')}`}
      hitSlop={4}
      onPress={() => router.push('/help' as never)}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}
    >
      <Icon name="sos" size={20} color={semantic.danger.text} />
      <AppText variant="subhead" weight="bold" color={semantic.danger.text} style={styles.label}>{t('ui.sos')}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 40, minWidth: 48, paddingLeft: 10, paddingRight: 14, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center',
    gap: 6, backgroundColor: semantic.danger.tint, marginVertical: spacing.xs,
  },
  label: { letterSpacing: 0.28 },
});
