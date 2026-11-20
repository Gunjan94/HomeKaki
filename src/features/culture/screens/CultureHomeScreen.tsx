import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Card, EmptyState, Icon, ListGroup, ListRow, Screen, SectionHeader, StatusPill } from '@/core/ui';

import { FestivalHero } from '../components/FestivalsSection';
import { festivalLook, PACK_LOOK } from '../components/look';
import { PackToggle } from '../components/PackToggle';
import { upcomingFestivals } from '../domain/calendar';
import { PACK_IDS } from '../domain/types';
import { formatDay } from '../format';
import { useActor, useCanConfigure, useCultureT, useEnabledPacks, useHouseholdCultures } from '../hooks';
import { useCultureStore } from '../store';

const isLunarDay = (id: string) => id === 'lunarFirst' || id === 'lunarFifteenth';

export function CultureHomeScreen() {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const cultures = useHouseholdCultures();
  const canConfigure = useCanConfigure();
  const actor = useActor();
  const setPackEnabled = useCultureStore((s) => s.setPackEnabled);
  const upcoming = upcomingFestivals(todayKey(), packs);
  const hero = upcoming.find((f) => !isLunarDay(f.festivalId));

  return (
    <Screen title={t('title')} back testID="culture-home">
      <View style={styles.notice}>
        <Icon name="info" size={20} color={colors.textMuted} />
        <View style={styles.flex}>
          <AppText variant="subhead" weight="semibold">{t('intro.title')}</AppText>
          <AppText variant="caption" muted>{t('intro.body')}</AppText>
          {!canConfigure ? <AppText variant="caption" muted style={styles.gapTop}>{t('readOnly')}</AppText> : null}
        </View>
      </View>

      {hero ? <FestivalHero occurrence={hero} /> : null}

      <SectionHeader title={t('packsHeader')} icon="sparkle" count={packs.length} />
      <Card padded={false}>
        {PACK_IDS.map((pack, i) => {
          const on = packs.includes(pack);
          const name = t(`packs.${pack}.name`);
          const state = on ? t('status.on') : t('status.off');
          // The toggle sits beside the pressable row, not inside it, so screen readers reach it on its own.
          return (
            <View key={pack} style={[styles.packRow, i > 0 && styles.sep]}>
              <View style={styles.flex}>
                <ListRow
                  testID={`pack-${pack}`}
                  icon={PACK_LOOK[pack].icon}
                  tone={PACK_LOOK[pack].tone}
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
                  <StatusPill label={state} tone={on ? 'success' : 'neutral'} />
                </View>
              )}
            </View>
          );
        })}
      </Card>

      <SectionHeader title={t('upcomingHeader')} icon="calendar" count={upcoming.length || undefined} />
      {packs.length === 0 ? (
        <EmptyState icon="sparkle" tone="coral" message={t('noPacks')} />
      ) : upcoming.length === 0 ? (
        <EmptyState icon="calendar" message={t('noUpcoming')} />
      ) : (
        <ListGroup>
          {upcoming.map((f) => {
            const look = festivalLook(f);
            return (
              <ListRow
                key={f.id}
                testID={`festival-${f.id}`}
                icon={look.icon}
                tone={look.tone}
                title={t(`festivals.${f.festivalId}.name`)}
                subtitle={f.endDate
                  ? `${formatDay(f.date, t, true)} – ${formatDay(f.endDate, t)}`
                  : formatDay(f.date, t, true)}
                right={f.confidence === 'approximate' ? <StatusPill label={t('status.approximate')} tone="warning" /> : undefined}
                chevron
                onPress={() => router.push(`/culture/festival/${f.id}` as never)}
              />
            );
          })}
        </ListGroup>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row', gap: spacing.md, padding: 14, borderRadius: radius.md,
    backgroundColor: ramp.sand[50], borderWidth: 1, borderColor: colors.border,
  },
  flex: { flex: 1, minWidth: 0 },
  gapTop: { marginTop: spacing.xs },
  packRow: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  sep: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.border },
});
