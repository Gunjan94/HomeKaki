import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { spacing } from '@/core/theme/tokens';
import { AppText, Card, EmptyState, ListRow, Pill, Screen, SectionHeader } from '@/core/ui';

import { PackToggle } from '../components/PackToggle';

import { FESTIVAL_ICON } from '../data/festivals';
import { PACK_ICON } from '../data/packs';
import { upcomingFestivals } from '../domain/calendar';
import { PACK_IDS } from '../domain/types';
import { formatDay } from '../format';
import { useActor, useCanConfigure, useCultureT, useEnabledPacks, useHouseholdCultures } from '../hooks';
import { useCultureStore } from '../store';

export function CultureHomeScreen() {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const cultures = useHouseholdCultures();
  const canConfigure = useCanConfigure();
  const actor = useActor();
  const setPackEnabled = useCultureStore((s) => s.setPackEnabled);
  const upcoming = upcomingFestivals(todayKey(), packs);

  return (
    <Screen testID="culture-home">
      <Card tone="muted">
        <AppText variant="title">{t('intro.title')}</AppText>
        <AppText>{t('intro.body')}</AppText>
        {!canConfigure ? <AppText variant="caption" muted>{t('readOnly')}</AppText> : null}
      </Card>

      <SectionHeader title={t('packsHeader')} />
      <Card>
        {PACK_IDS.map((pack) => {
          const on = packs.includes(pack);
          const name = t(`packs.${pack}.name`);
          const state = on ? t('status.on') : t('status.off');
          // The toggle sits beside the pressable row, not inside it, so screen readers reach it on its own.
          return (
            <View key={pack} style={styles.packRow}>
              <View style={styles.packLink}>
                <ListRow
                  testID={`pack-${pack}`}
                  icon={PACK_ICON[pack]}
                  title={name}
                  subtitle={t(`packs.${pack}.description`)}
                  onPress={() => router.push(`/culture/${pack}` as never)}
                />
              </View>
              {canConfigure ? (
                <PackToggle on={on} label={t('packToggle', { name })} stateLabel={state} testID={`pack-toggle-${pack}`}
                  onToggle={(next) => setPackEnabled(pack, next, cultures, actor)} />
              ) : (
                <View accessible accessibilityLabel={`${name}: ${state}`}>
                  <Pill label={state} tone={on ? 'success' : 'neutral'} />
                </View>
              )}
            </View>
          );
        })}
      </Card>

      <SectionHeader title={t('upcomingHeader')} />
      {packs.length === 0 ? (
        <EmptyState icon="🏮" message={t('noPacks')} />
      ) : upcoming.length === 0 ? (
        <EmptyState icon="📅" message={t('noUpcoming')} />
      ) : (
        <Card>
          {upcoming.map((f) => (
            <ListRow
              key={f.id}
              testID={`festival-${f.id}`}
              icon={FESTIVAL_ICON[f.festivalId]}
              title={t(`festivals.${f.festivalId}.name`)}
              subtitle={f.endDate
                ? `${formatDay(f.date, t, true)} – ${formatDay(f.endDate, t)}`
                : formatDay(f.date, t, true)}
              right={f.confidence === 'approximate' ? <Pill label={t('status.approximate')} tone="warning" /> : undefined}
              onPress={() => router.push(`/culture/festival/${f.id}` as never)}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  packRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  packLink: { flex: 1 },
});
