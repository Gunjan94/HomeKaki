import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { radius, spacing } from '@/core/theme/tokens';
import { Button, Card, EmptyState, ListGroup, ListRow, Screen, SectionHeader, SegmentedControl, Sheet, StatusPill } from '@/core/ui';
import { HealthHistory } from '../components/HealthHistory';
import { HealthNoteSheet } from '../components/HealthNoteSheet';
import { callVet, formatDateKey, usePetAccess, usePetBack, VetDisclaimer } from '../components/common';
import { AppointmentsCard, DailyCareCard, FeedingCard, GroomingCard, MedicationCard, SuppliesCard } from '../components/PetCards';
import { PetForm } from '../components/PetForm';
import { PetHeader } from '../components/PetHeader';
import { PlanList, usePetPlan } from '../components/PlanList';
import type { Pet } from '../domain/types';
import { usePetStore } from '../store';

const SEGMENTS = ['overview', 'schedule', 'log', 'profile'] as const;
type Segment = (typeof SEGMENTS)[number];
const isSegment = (v: unknown): v is Segment => SEGMENTS.includes(v as Segment);

export function PetDetailScreen() {
  const { t } = useT('carePet');
  const { id, segment: initial } = useLocalSearchParams<{ id: string; segment?: string }>();
  const back = usePetBack();
  const pet = usePetStore((s) => s.pets.find((p) => p.id === id));
  const [segment, setSegment] = useState<Segment>(isSegment(initial) ? initial : 'overview');

  if (!pet) {
    return (
      <Screen back={back.label} onBack={back.onBack}>
        <Stack.Screen options={{ title: t('title') }} />
        <EmptyState icon="paw" tone="sand" message={t('profile.notFound')} />
      </Screen>
    );
  }

  return (
    <Screen back={back.label} onBack={back.onBack} testID="pet-detail-screen">
      <Stack.Screen options={{ title: pet.name }} />
      <PetHeader pet={pet} />
      <SegmentedControl
        options={SEGMENTS.map((s) => ({ value: s, label: t(`segments.${s}`), testID: `pet-seg-${s}` }))}
        value={segment}
        onChange={setSegment}
        accessibilityLabel={pet.name}
      />
      {segment === 'overview' ? <Overview pet={pet} /> : null}
      {segment === 'schedule' ? (
        <>
          <FeedingCard pet={pet} />
          <DailyCareCard pet={pet} />
          <GroomingCard pet={pet} />
          <MedicationCard pet={pet} />
          <AppointmentsCard pet={pet} />
        </>
      ) : null}
      {segment === 'log' ? <HealthHistory petId={pet.id} /> : null}
      {segment === 'profile' ? <Profile pet={pet} /> : null}
      <VetDisclaimer />
    </Screen>
  );
}

function Overview({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const { plan, petName } = usePetPlan(todayKey(), pet.id);
  const nextVisit = usePetStore((s) => s.appointments
    .filter((a) => a.petId === pet.id && !a.done)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0]);
  const [reporting, setReporting] = useState(false);
  return (
    <>
      <View style={styles.section}>
        <SectionHeader title={t('schedule.today')} icon="clock" />
        {plan.length === 0 ? (
          <Card padded={false}><EmptyState icon="paw" tone="sand" message={t('schedule.empty')} /></Card>
        ) : <PlanList plan={plan} petName={petName} testID="pet-plan" />}
      </View>
      {access.canLog ? (
        <JourneyTarget id="pet.healthNote" radius={radius.md}>
          <Button kind="secondary" size="lg" block icon="pulse" label={t('health.write')} onPress={() => setReporting(true)} testID="health-open" />
        </JourneyTarget>
      ) : null}
      {pet.vetClinic || nextVisit ? (
        <ListGroup>
          <ListRow
            icon="medical"
            tone="sky"
            title={pet.vetClinic ?? nextVisit?.clinic ?? ''}
            subtitle={nextVisit ? t('profile.nextVisit', { date: formatDateKey(nextVisit.date), time: nextVisit.time }) : pet.vetPhone}
            right={pet.vetPhone ? (
              <Button size="sm" kind="secondary" icon="phone" label={t('profile.call')} onPress={() => callVet(pet.vetPhone ?? '')} testID="vet-call" />
            ) : undefined}
            testID="vet-row"
          />
        </ListGroup>
      ) : null}
      <SuppliesCard pet={pet} />
      {access.canLog ? <HealthNoteSheet visible={reporting} onClose={() => setReporting(false)} petId={pet.id} /> : null}
    </>
  );
}

function Profile({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const { updatePet, removePet } = usePetStore.getState();
  const [editing, setEditing] = useState(false);
  return (
    <View style={styles.section} testID="profile-card">
      <SectionHeader title={t('profile.title')} right={!access.canConfigure ? <StatusPill label={t('viewOnly')} icon="lock" /> : undefined} />
      <ListGroup>
        <ListRow icon="utensils" tone="sand" title={t('profile.diet')} subtitle={pet.diet ?? '—'} />
        <ListRow icon="alert" tone={pet.allergies.length ? 'danger' : 'sand'} title={t('profile.allergies')}
          subtitle={pet.allergies.length > 0 ? pet.allergies.join(', ') : t('profile.noAllergies')} />
        <ListRow icon="medical" tone="sky" title={t('profile.vetClinic')} subtitle={[pet.vetClinic, pet.vetPhone].filter(Boolean).join(' · ') || '—'} />
        <ListRow icon="link" tone="sand" title={t('profile.microchip')} subtitle={pet.microchip ?? '—'} />
      </ListGroup>
      {access.canConfigure ? (
        <>
          <Button kind="secondary" block icon="pencil" label={t('profile.edit')} onPress={() => setEditing(true)} testID="edit-pet" />
          <Button kind="dangerSoft" block icon="trash" label={t('profile.remove')} onPress={() => { removePet(pet.id, access.actor); router.back(); }} testID="remove-pet" />
          <Sheet visible={editing} onClose={() => setEditing(false)} title={t('profile.edit')} icon="paw" tone="coral" testID="pet-edit-sheet">
            <PetForm initial={pet} lang={access.lang} onSubmit={(input) => { updatePet(pet.id, input, access.actor); setEditing(false); }} onCancel={() => setEditing(false)} />
          </Sheet>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
});
