import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';

/** Shown in demo mode: tap to switch which household member you are viewing as. */
export function DemoBanner() {
  const { t } = useT();
  const demo = useSession((s) => s.demoMode);
  const me = useCurrentMember();
  if (!demo) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/demo')} style={styles.bar} testID="demo-banner">
      <AppText variant="caption" color="#fff">
        {t('demo.banner')} · {t('demo.viewAs')}: {me?.avatarEmoji} {me?.displayName} ▾
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({ bar: { backgroundColor: colors.accent, paddingVertical: spacing.xs, paddingHorizontal: spacing.lg } });
