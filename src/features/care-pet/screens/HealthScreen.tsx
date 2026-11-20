import { Stack } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { radius } from '@/core/theme/tokens';
import { Button, Screen } from '@/core/ui';
import { HealthHistory } from '../components/HealthHistory';
import { HealthNoteSheet } from '../components/HealthNoteSheet';
import { usePetAccess, usePetBack, VetDisclaimer } from '../components/common';
import { usePetStore } from '../store';

/** MP7 — every pet's health notes; the helper reports a new one from the sheet. */
export function HealthScreen() {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const back = usePetBack();
  const hasPets = usePetStore((s) => s.pets.length > 0);
  const [open, setOpen] = useState(false);
  const canReport = access.canLog && hasPets;
  return (
    <Screen
      title={t('health.title')}
      back={back.label}
      onBack={back.onBack}
      testID="pet-health-screen"
      footer={canReport ? (
        <JourneyTarget id="pet.healthNote" radius={radius.md}>
          <Button size="lg" block icon="pulse" label={t('health.report')} onPress={() => setOpen(true)} testID="health-open" />
        </JourneyTarget>
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('title') }} />
      <HealthHistory />
      <VetDisclaimer />
      {canReport ? <HealthNoteSheet visible={open} onClose={() => setOpen(false)} /> : null}
    </Screen>
  );
}
