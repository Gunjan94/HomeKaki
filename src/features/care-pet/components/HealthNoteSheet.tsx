import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, Sheet, TextField, useToast } from '@/core/ui';
import { SYMPTOM_ICONS } from '../domain/health';
import { healthNoteInputSchema, invalidFields, PET_ICONS, SYMPTOMS, type Symptom } from '../domain/schemas';
import { usePetStore } from '../store';
import { usePetAccess } from './common';

/** MP7 — the helper reports vomiting / not eating / injury in a few taps; the family is alerted. */
export function HealthNoteSheet({ visible, onClose, petId: fixedPetId, onSent }: {
  visible: boolean; onClose: () => void; petId?: string; onSent?: () => void;
}) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const toast = useToast();
  const pets = usePetStore((s) => s.pets);
  const addHealthNote = usePetStore((s) => s.addHealthNote);
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [symptom, setSymptom] = useState<Symptom>('notEating');
  const [text, setText] = useState('');
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set());
  const petId = fixedPetId ?? chosen ?? pets[0]?.id;
  const pet = pets.find((p) => p.id === petId);

  const close = () => {
    setBad(new Set());
    onClose();
  };
  const send = () => {
    const r = healthNoteInputSchema.safeParse({ petId, symptom, text, lang: access.lang });
    if (!r.success) {
      setBad(invalidFields(r.error));
      return;
    }
    addHealthNote(r.data, access.actor, {
      title: t('health.alertTitle', { pet: pets.find((p) => p.id === r.data.petId)?.name ?? '', symptom: t(`symptoms.${r.data.symptom}`) }),
      titleLang: access.lang,
      body: r.data.text || undefined,
    });
    toast.show({ message: t('health.sent'), icon: 'bell' });
    setText('');
    setBad(new Set());
    onSent?.();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={pet ? t('health.sheetTitle', { pet: pet.name }) : t('health.report')}
      subtitle={t('health.familyWillKnow')}
      icon="paw"
      tone="coral"
      testID="health-sheet"
      footer={(
        <JourneyTarget id="pet.healthNote.send" radius={radius.md}>
          <Button size="lg" block icon="send" label={t('health.send')} onPress={send} testID="health-send" />
        </JourneyTarget>
      )}
    >
      {!fixedPetId && pets.length > 1 ? (
        <View style={styles.chips}>
          {pets.map((p) => (
            <Chip key={p.id} icon={PET_ICONS[p.type]} label={p.name} selected={petId === p.id} onPress={() => setChosen(p.id)} testID={`health-pet-${p.id}`} />
          ))}
        </View>
      ) : null}
      <AppText variant="callout" weight="semibold">{t('health.symptom')}</AppText>
      <View style={styles.grid}>
        {SYMPTOMS.map((s) => (
          <View key={s} style={styles.cell}>
            <Button
              kind={symptom === s ? 'secondary' : 'ghost'}
              icon={SYMPTOM_ICONS[s]}
              label={t(`symptoms.${s}`)}
              block
              onPress={() => setSymptom(s)}
              testID={`symptom-${s}`}
              accessibilityHint={symptom === s ? t('health.selected') : undefined}
            />
          </View>
        ))}
      </View>
      <TextField
        label={t('health.details')}
        value={text}
        onChangeText={setText}
        multiline
        error={bad.has('text') ? t('errors.invalid') : undefined}
        testID="health-text"
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: '48%', flexGrow: 1 },
});
