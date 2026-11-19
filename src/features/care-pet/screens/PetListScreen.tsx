import { Stack } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { Button, Card, EmptyState, ListRow, Row, Screen } from '@/core/ui';
import { go, usePetAccess, VetDisclaimer } from '../components/common';
import { PetForm } from '../components/PetForm';
import { PET_ICONS } from '../domain/schemas';
import { usePetStore } from '../store';

export function PetListScreen() {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const pets = usePetStore((s) => s.pets);
  const addPet = usePetStore((s) => s.addPet);
  const [adding, setAdding] = useState(false);
  return (
    <Screen title={t('title')} testID="pet-list-screen">
      <Stack.Screen options={{ title: t('title') }} />
      <VetDisclaimer />
      <Row wrap>
        <Button kind="secondary" icon="📋" label={t('list.schedule')} onPress={() => go('/care-pet/schedule')} testID="open-schedule" />
        <Button kind="secondary" icon="🩺" label={t('list.health')} onPress={() => go('/care-pet/health')} testID="open-health" />
      </Row>
      <Card>
        {pets.length === 0 ? <EmptyState icon="🐾" message={t('list.empty')} /> : null}
        {pets.map((p) => (
          <ListRow key={p.id} icon={PET_ICONS[p.type]} title={p.name} subtitle={[t(`types.${p.type}`), p.breed].filter(Boolean).join(' · ')}
            onPress={() => go(`/care-pet/${p.id}`)} testID={`pet-${p.id}`} />
        ))}
      </Card>
      {access.canConfigure ? (
        adding ? (
          <Card>
            <PetForm lang={access.lang} onSubmit={(input) => { addPet(input, access.actor); setAdding(false); }} onCancel={() => setAdding(false)} />
          </Card>
        ) : (
          <Button icon="➕" label={t('list.add')} onPress={() => setAdding(true)} testID="add-pet" />
        )
      ) : null}
    </Screen>
  );
}
