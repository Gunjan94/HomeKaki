import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { ramp, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Icon } from './icons';

/** Demo mode strip: opens the journey picker (/demo), where you can play a story or switch person. */
export function DemoBanner() {
  const { t } = useT();
  const demo = useSession((s) => s.demoMode);
  if (!demo) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('demo.banner')} · ${t('demo.pickStory')}`}
      onPress={() => router.push('/demo')}
      style={({ pressed }) => [styles.bar, pressed && { opacity: 0.85 }]}
      testID="demo-banner"
    >
      <Icon name="sparkle" size={16} color={ramp.coral[700]} />
      <AppText variant="caption" weight="semibold" color={ramp.coral[700]} style={{ flex: 1 }} numberOfLines={1}>
        {t('demo.banner')}
      </AppText>
      <AppText variant="caption" weight="bold" color={ramp.coral[700]}>{t('demo.pickStory')}</AppText>
      <Icon name="chev-r" size={16} color={ramp.coral[700]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: ramp.coral[50],
    paddingVertical: 6, paddingHorizontal: spacing.lg,
  },
});
