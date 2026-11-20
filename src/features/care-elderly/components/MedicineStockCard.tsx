import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Card, Icon, IconTile, StatusPill } from '@/core/ui';
import { daysOfSupply, isRunningLow } from '../domain/doses';
import type { Medication } from '../domain/types';
import { useCareElderly } from '../store';
import { ProgressBar } from './ProgressBar';

/** Stock at a glance: tablets left, about how many days, and one tap to put it on the shopping list. */
export function MedicineStockCard({ med, onPress }: { med: Medication; onPress?: () => void }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const reportLow = useCareElderly((s) => s.reportLow);
  const low = isRunningLow(med);
  const days = daysOfSupply(med);
  const full = Math.max(med.stock ?? 0, (med.lowAt ?? 0) * 4, 30);
  const schedule = [med.dose, med.times.join(' & '), t(`food.${med.food}`)].join(' · ');
  return (
    <Card onPress={onPress} accessibilityLabel={`${med.name}, ${schedule}`} testID={`ce-stockcard-${med.id}`}>
      <View style={styles.head}>
        <IconTile name="pill" tone="plum" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="headline">{med.name}</AppText>
          <AppText variant="subhead" muted>{schedule}</AppText>
        </View>
        {onPress ? <Icon name="chev-r" size={20} color={ramp.sand[400]} /> : null}
      </View>
      {med.stock !== undefined ? (
        <>
          <View style={styles.bar}>
            <ProgressBar value={med.stock} max={full} color={low ? semantic.warning.fill : ramp.teal[500]} />
            <AppText variant="caption" weight="semibold" tabular color={low ? semantic.warning.text : semantic.success.text} testID={`ce-stock-${med.id}`}>
              {t('medicines.stock', { count: med.stock })}
            </AppText>
          </View>
          <View style={styles.foot}>
            {days !== undefined ? <AppText variant="caption" muted>{low ? t('ui.lowSoon', { days: t('medicines.days', { count: days }) }) : t('medicines.days', { count: days })}</AppText> : null}
            {med.restockRequestedAt ? (
              <StatusPill tone="info" icon="cart" label={t('medicines.onShoppingList')} />
            ) : low && can(role, 'care.log') ? (
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => reportLow(med.id)} testID={`ce-low-${med.id}`}>
                <AppText variant="caption" weight="semibold" color={colors.primary}>{t('ui.addToList')}</AppText>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.xs },
  foot: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'space-between' },
});
