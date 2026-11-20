import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Icon } from '@/core/ui';

/** F2 rest-day meter and F3 MOM deferral warning are v1.1 — placeholder only. */
export function RestNotes() {
  const { t } = useT('rest');
  return (
    <View style={styles.wrap}>
      <View style={styles.notice} testID="rest-later">
        <Icon name="info" size={20} color={colors.textMuted} />
        <View style={styles.text}>
          <AppText variant="subhead" weight="semibold">{t('later.title')}</AppText>
          <AppText variant="caption" muted>{t('later.body')}</AppText>
        </View>
      </View>
      <AppText variant="caption" muted testID="rest-disclaimer" style={styles.disclaimer}>{t('disclaimer')}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, marginTop: spacing.sm },
  notice: { flexDirection: 'row', gap: spacing.md, padding: 14, borderRadius: radius.md, backgroundColor: ramp.sand[50], borderWidth: 1, borderColor: colors.border },
  text: { flex: 1, gap: 2 },
  disclaimer: { paddingHorizontal: spacing.xs },
});
