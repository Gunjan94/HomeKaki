import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, minTouch, radius } from '@/core/theme/tokens';
import { AppText } from './AppText';

/** L1 — Help & emergency numbers are one tap away from every screen. */
export function HelpButton() {
  const { t } = useT();
  return (
    <Pressable
      testID="help-button"
      accessibilityRole="button"
      accessibilityLabel={t('help')}
      onPress={() => router.push('/help' as never)}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}
    >
      <AppText style={{ fontSize: 22 }}>🆘</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minWidth: minTouch, minHeight: minTouch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger,
  },
});
