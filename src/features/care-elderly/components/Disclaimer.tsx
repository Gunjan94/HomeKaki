import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Icon } from '@/core/ui';

export function Disclaimer() {
  const { t } = useT('careElderly');
  return (
    <View style={styles.row} testID="ce-disclaimer">
      <Icon name="info" size={16} color={colors.textTertiary} />
      <AppText variant="caption" muted style={{ flex: 1 }}>{t('disclaimer')}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xs, alignItems: 'flex-start' },
});
