import { Stack } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { Button, Card, EmptyState, ListGroup, ListRow, Screen, Sheet } from '@/core/ui';
import { go, usePetAccess, usePetBack, VetDisclaimer } from '../components/common';
import { PetCareCard } from '../components/PetCareCard';
import { PetForm } from '../components/PetForm';
import { usePetStore } from '../store';

export function PetListScreen() {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const back = usePetBack();
  const pets = usePetStore((s) => s.pets);
  const addPet = usePetStore((s) => s.addPet);
  const [adding, setAdding] = useState(false);
  return (
    <Screen
      title={t('title')}
      back={back.label}
      onBack={back.onBack}
      testID="pet-list-screen"
      footer={access.canConfigure ? <Button size="lg" block icon="plus" label={t('list.add')} onPress={() => setAdding(true)} testID="add-pet" /> : undefined}
    >
      <Stack.Screen options={{ title: t('title') }} />
      {pets.length === 0 ? <Card padded={false}><EmptyState icon="paw" tone="sand" title={t('list.empty')} message={t('list.emptyHint')} /></Card> : null}
      {pets.map((p) => <PetCareCard key={p.id} pet={p} />)}
      <ListGroup>
        <ListRow icon="list" tone="coral" title={t('list.schedule')} chevron onPress={() => go('/care-pet/schedule')} testID="open-schedule" />
        <ListRow icon="pulse" tone="plum" title={t('list.health')} chevron onPress={() => go('/care-pet/health')} testID="open-health" />
      </ListGroup>
      <VetDisclaimer />
      {access.canConfigure ? (
        <Sheet visible={adding} onClose={() => setAdding(false)} title={t('list.add')} icon="paw" tone="coral" testID="pet-add-sheet">
          <PetForm lang={access.lang} onSubmit={(input) => { addPet(input, access.actor); setAdding(false); }} onCancel={() => setAdding(false)} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
