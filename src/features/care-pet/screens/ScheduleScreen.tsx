import { Stack } from 'expo-router';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { Card, EmptyState, Screen } from '@/core/ui';
import { PlanList, usePetPlan } from '../components/PlanList';
import { usePetBack, VetDisclaimer } from '../components/common';

/** Today's checklist across all pets: feeds, walks / litter / cleaning, grooming, meds, vet visits. */
export function ScheduleScreen() {
  const { t } = useT('carePet');
  const back = usePetBack();
  const { plan, petName } = usePetPlan(todayKey());
  return (
    <Screen title={t('list.schedule')} back={back.label} onBack={back.onBack} testID="pet-schedule-screen">
      <Stack.Screen options={{ title: t('title') }} />
      {plan.length === 0 ? (
        <Card padded={false}><EmptyState icon="paw" tone="sand" message={t('schedule.empty')} /></Card>
      ) : <PlanList plan={plan} petName={petName} />}
      <VetDisclaimer />
    </Screen>
  );
}
