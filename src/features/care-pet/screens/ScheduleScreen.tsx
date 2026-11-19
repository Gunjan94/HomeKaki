import { Stack } from 'expo-router';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { Button, Card, EmptyState, ListRow, Pill, Screen } from '@/core/ui';
import { usePetAccess, VetDisclaimer } from '../components/common';
import { buildDayPlan } from '../domain/day-plan';
import { usePetStore } from '../store';
import { asTranslate, completeEntry, describeEntry } from '../today';

/** Today's checklist across all pets: feeds, walks / litter / cleaning, grooming, meds, vet visits. */
export function ScheduleScreen() {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const pets = usePetStore((s) => s.pets);
  const feedings = usePetStore((s) => s.feedings);
  const feedLogs = usePetStore((s) => s.feedLogs);
  const careLogs = usePetStore((s) => s.careLogs);
  const grooming = usePetStore((s) => s.grooming);
  const medications = usePetStore((s) => s.medications);
  const appointments = usePetStore((s) => s.appointments);
  const plan = buildDayPlan(
    { pets, feedings, feedLogs, careLogs, grooming, medications, appointments, healthNotes: [], remindedKeys: [] },
    todayKey(),
  );
  const names = new Map(pets.map((p) => [p.id, p.name]));
  return (
    <Screen title={t('list.schedule')} testID="pet-schedule-screen">
      <Stack.Screen options={{ title: t('title') }} />
      <Card>
        {plan.length === 0 ? <EmptyState icon="🐾" message={t('feeding.empty')} /> : null}
        {plan.map((e) => {
          const d = describeEntry(e, names.get(e.petId) ?? '', asTranslate(t));
          return (
            <ListRow
              key={e.id}
              icon={d.icon}
              title={d.title}
              subtitle={[e.time, d.subtitle].filter(Boolean).join(' · ')}
              testID={`plan-${e.id}`}
              right={e.done ? <Pill label={e.kind === 'feed' ? t('feeding.fedDone') : t('care.completed')} tone="success" /> : access.canLog ? (
                <Button compact kind="success" label={e.kind === 'feed' ? t('feeding.fed') : t('care.done')}
                  onPress={() => completeEntry(e, access.actor, usePetStore.getState())} testID={`do-${e.id}`} />
              ) : undefined}
            />
          );
        })}
      </Card>
      <VetDisclaimer />
    </Screen>
  );
}
