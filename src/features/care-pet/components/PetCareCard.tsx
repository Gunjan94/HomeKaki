import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { ramp, spacing } from '@/core/theme/tokens';
import { AppText, Card, Chip, Icon, IconTile } from '@/core/ui';
import { PET_ICONS } from '../domain/schemas';
import type { Pet } from '../domain/types';
import { usePetStore } from '../store';
import { formatDateKey, go } from './common';
import { petSubtitle } from './PetHeader';
import { usePetPlan } from './PlanList';

/** One pet on the Care hub / pet list: who, the last or next feed, and the next vet visit. */
export function PetCareCard({ pet, testID }: { pet: Pet; testID?: string }) {
  const { t } = useT('carePet');
  const { plan } = usePetPlan(todayKey(), pet.id);
  const nextVisit = usePetStore((s) => s.appointments
    .filter((a) => a.petId === pet.id && !a.done)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0]);
  const feeds = plan.filter((e) => e.kind === 'feed');
  const fed = feeds.filter((e) => e.done);
  const lastFed = fed[fed.length - 1];
  const nextFeed = feeds.find((e) => !e.done);
  const left = plan.filter((e) => !e.done && e.kind !== 'feed').length;
  return (
    <Card onPress={() => go(`/care-pet/${pet.id}`)} accessibilityLabel={t('list.open', { name: pet.name })} testID={testID ?? `pet-${pet.id}`}>
      <View style={styles.head}>
        <IconTile name={PET_ICONS[pet.type]} tone={pet.type === 'fish' ? 'sky' : 'coral'} size="lg" />
        <View style={styles.text}>
          <AppText variant="headline">{pet.name}</AppText>
          <AppText variant="subhead" muted numberOfLines={1}>{petSubtitle(pet, (k) => t(k))}</AppText>
        </View>
        <Icon name="chev-r" size={20} color={ramp.sand[400]} />
      </View>
      <View style={styles.chips}>
        {lastFed ? <Chip icon="check" tone="success" label={t('card.fed', { time: lastFed.time })} /> : null}
        {nextFeed && !lastFed ? <Chip icon="clock" tone="sand" label={t('card.feed', { time: nextFeed.time })} /> : null}
        {left ? <Chip icon="list" tone="amber" label={t('care.left', { count: left })} /> : null}
        {nextVisit ? <Chip icon="medical" tone="sky" label={t('card.vet', { date: formatDateKey(nextVisit.date), time: nextVisit.time })} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  text: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
