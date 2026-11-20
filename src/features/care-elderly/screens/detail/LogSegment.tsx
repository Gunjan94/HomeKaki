import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { toDateKey, todayKey } from '@/core/data/clock';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { Button, ListGroup, ListRow, SectionHeader, StatusPill } from '@/core/ui';
import { WellbeingCard } from '../../components/WellbeingCard';
import { fluidTotalMl } from '../../domain/diet';
import { formatReading, READING_ICONS } from '../../domain/readings';
import { latestReading } from '../../domain/summary';
import { READING_KINDS, type ElderlyProfile } from '../../domain/types';
import { toTime } from '../../format';
import { useCareElderly } from '../../store';

export function LogSegment({ profile }: { profile: ElderlyProfile }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const readings = useCareElderly((s) => s.readings);
  const meals = useCareElderly((s) => s.meals);
  const id = profile.id;
  const dateKey = todayKey();
  const go = (sub: string) => router.push(`/care-elderly/${id}/${sub}` as never);
  const todaysMeals = meals.filter((m) => m.elderlyId === id && m.kind === 'meal' && toDateKey(new Date(m.at)) === dateKey);
  const fluid = fluidTotalMl(meals, id, dateKey);
  const canLog = can(role, 'care.log');

  return (
    <View style={styles.wrap} testID="ce-log">
      {canLog ? <WellbeingCard elderlyId={id} /> : null}

      <View style={styles.section}>
        <SectionHeader title={t('readings.title')} />
        <ListGroup>
          {READING_KINDS.map((kind) => {
            const latest = latestReading(readings, id, kind, profile.thresholds);
            return (
              <ListRow
                key={kind}
                icon={READING_ICONS[kind]}
                tone="plum"
                title={t(`readings.kinds.${kind}`)}
                subtitle={latest ? `${formatReading(latest.reading)} · ${toTime(latest.reading.at)}` : t('readings.none')}
                right={latest ? (
                  <StatusPill tone={latest.status === 'ok' ? 'success' : 'danger'} label={t(`readings.status.${latest.status}`)} />
                ) : undefined}
                chevron
                onPress={() => go(`readings?kind=${kind}`)}
                testID={`ce-log-reading-${kind}`}
              />
            );
          })}
        </ListGroup>
        {canLog ? (
          <JourneyTarget id="elderly.log.reading">
            <Button label={t('ui.logReading')} icon="plus" block size="lg" onPress={() => go('readings')} testID="ce-go-readings" />
          </JourneyTarget>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('meals.title')} />
        <ListGroup>
          <ListRow
            icon="utensils"
            tone="amber"
            title={t('ui.mealsToday', { count: todaysMeals.length })}
            subtitle={t('ui.drinksToday', { ml: fluid })}
            chevron
            onPress={() => go('meals')}
            testID="ce-go-meals"
          />
        </ListGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  section: { gap: spacing.sm },
});
