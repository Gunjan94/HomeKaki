import { router } from 'expo-router';

import { todayKey } from '@/core/data/clock';
import { AppText, Card, Chip, EmptyState, ListRow, Pill, Screen, SectionHeader } from '@/core/ui';

import { FESTIVAL_ICON } from '../data/festivals';
import { PACK_ICON } from '../data/packs';
import { upcomingFestivals } from '../domain/calendar';
import { PACK_IDS } from '../domain/types';
import { formatDay } from '../format';
import { useCanConfigure, useCultureT, useEnabledPacks, useHouseholdCultures } from '../hooks';
import { useCultureStore } from '../store';

export function CultureHomeScreen() {
  const { t, lang } = useCultureT();
  const packs = useEnabledPacks();
  const cultures = useHouseholdCultures();
  const canConfigure = useCanConfigure();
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
          return (
            <ListRow
              key={pack}
              testID={`pack-${pack}`}
              icon={PACK_ICON[pack]}
              title={t(`packs.${pack}.name`)}
              subtitle={t(`packs.${pack}.description`)}
              onPress={() => router.push(`/culture/${pack}` as never)}
              right={canConfigure ? (
                <Chip label={on ? t('status.on') : t('status.off')} selected={on} testID={`pack-toggle-${pack}`}
                  onPress={() => setPackEnabled(pack, !on, cultures)} />
              ) : (
                <Pill label={on ? t('status.on') : t('status.off')} tone={on ? 'success' : 'neutral'} />
              )}
            />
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
                ? `${formatDay(f.date, lang, true)} – ${formatDay(f.endDate, lang)}`
                : formatDay(f.date, lang, true)}
              right={f.confidence === 'approximate' ? <Pill label={t('status.approximate')} tone="warning" /> : undefined}
              onPress={() => router.push(`/culture/festival/${f.id}` as never)}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
