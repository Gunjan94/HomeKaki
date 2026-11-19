import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { Button, Card, EmptyState, ListRow, Pill, Row, Screen, SectionHeader } from '@/core/ui';
import { usePetAccess, VetDisclaimer } from '../components/common';
import { AppointmentsCard, DailyCareCard, FeedingCard, GroomingCard, MedicationCard, SuppliesCard } from '../components/PetCards';
import { PetForm } from '../components/PetForm';
import { PET_ICONS } from '../domain/schemas';
import { usePetStore } from '../store';

export function PetDetailScreen() {
  const { t } = useT('carePet');
  const { id } = useLocalSearchParams<{ id: string }>();
  const access = usePetAccess();
  const pet = usePetStore((s) => s.pets.find((p) => p.id === id));
  const { updatePet, removePet } = usePetStore.getState();
  const [editing, setEditing] = useState(false);

  if (!pet) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('title') }} />
        <EmptyState icon="🐾" message={t('profile.notFound')} />
      </Screen>
    );
  }

  return (
    <Screen title={`${PET_ICONS[pet.type]} ${pet.name}`} subtitle={[t(`types.${pet.type}`), pet.breed].filter(Boolean).join(' · ')} testID="pet-detail-screen">
      <Stack.Screen options={{ title: pet.name }} />
      <VetDisclaimer />
      <Card testID="profile-card">
        <SectionHeader title={t('profile.title')} right={!access.canConfigure ? <Pill label={t('viewOnly')} /> : undefined} />
        {editing ? (
          <PetForm initial={pet} lang={access.lang} onSubmit={(input) => { updatePet(pet.id, input, access.actor); setEditing(false); }} onCancel={() => setEditing(false)} />
        ) : (
          <>
            <ListRow icon="🍽️" title={t('profile.diet')} subtitle={pet.diet ?? '—'} />
            <ListRow icon="⚠️" title={t('profile.allergies')} subtitle={pet.allergies.length > 0 ? pet.allergies.join(', ') : t('profile.noAllergies')} />
            <ListRow icon="🏥" title={t('profile.vetClinic')} subtitle={[pet.vetClinic, pet.vetPhone].filter(Boolean).join(' · ') || '—'} />
            <ListRow icon="🔖" title={t('profile.microchip')} subtitle={pet.microchip ?? '—'} />
            {access.canConfigure ? (
              <Row wrap>
                <Button compact kind="secondary" label={t('profile.edit')} onPress={() => setEditing(true)} testID="edit-pet" />
                <Button compact kind="danger" label={t('profile.remove')} onPress={() => { removePet(pet.id, access.actor); router.back(); }} testID="remove-pet" />
              </Row>
            ) : null}
          </>
        )}
      </Card>
      <FeedingCard pet={pet} />
      <DailyCareCard pet={pet} />
      <GroomingCard pet={pet} />
      <MedicationCard pet={pet} />
      <AppointmentsCard pet={pet} />
      <SuppliesCard pet={pet} />
    </Screen>
  );
}
