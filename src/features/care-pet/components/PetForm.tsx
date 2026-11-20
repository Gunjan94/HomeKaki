import { useState } from 'react';

import { useT } from '@/core/i18n';
import { AppText, Button, Chip, Row, TextField } from '@/core/ui';
import { invalidFields, PET_ICONS, PET_TYPES, petInputSchema, splitList, type PetInput, type PetType } from '../domain/schemas';
import type { Pet } from '../domain/types';

interface Props {
  initial?: Pet;
  lang: string;
  onSubmit: (input: PetInput) => void;
  onCancel?: () => void;
}

/** MP1 — pet profile form (employers only). */
export function PetForm({ initial, lang, onSubmit, onCancel }: Props) {
  const { t } = useT('carePet');
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<PetType>(initial?.type ?? 'dog');
  const [breed, setBreed] = useState(initial?.breed ?? '');
  const [diet, setDiet] = useState(initial?.diet ?? '');
  const [allergies, setAllergies] = useState((initial?.allergies ?? []).join(', '));
  const [vetClinic, setVetClinic] = useState(initial?.vetClinic ?? '');
  const [vetPhone, setVetPhone] = useState(initial?.vetPhone ?? '');
  const [microchip, setMicrochip] = useState(initial?.microchip ?? '');
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set());

  const submit = () => {
    const r = petInputSchema.safeParse({
      name, type, breed, diet, allergies: splitList(allergies), vetClinic, vetPhone, microchip, lang: initial?.lang ?? lang,
    });
    if (!r.success) {
      setBad(invalidFields(r.error));
      return;
    }
    setBad(new Set());
    onSubmit(r.data);
  };
  const err = (f: string) => (bad.has(f) ? t('errors.invalid') : undefined);

  return (
    <>
      <TextField label={t('profile.name')} value={name} onChangeText={setName} error={err('name')} testID="pet-name" />
      <AppText variant="caption" muted>{t('profile.type')}</AppText>
      <Row wrap>
        {PET_TYPES.map((pt) => (
          <Chip key={pt} icon={PET_ICONS[pt]} label={t(`types.${pt}`)} selected={type === pt} onPress={() => setType(pt)} testID={`pet-type-${pt}`} />
        ))}
      </Row>
      <TextField label={t('profile.breed')} value={breed} onChangeText={setBreed} error={err('breed')} testID="pet-breed" />
      <TextField label={t('profile.diet')} value={diet} onChangeText={setDiet} multiline error={err('diet')} testID="pet-diet" />
      <TextField label={t('profile.allergies')} placeholder={t('profile.allergiesHint')} value={allergies} onChangeText={setAllergies} error={err('allergies')} testID="pet-allergies" />
      <TextField label={t('profile.vetClinic')} value={vetClinic} onChangeText={setVetClinic} error={err('vetClinic')} testID="pet-vet" />
      <TextField label={t('profile.vetPhone')} value={vetPhone} onChangeText={setVetPhone} keyboardType="phone-pad" error={err('vetPhone')} testID="pet-vet-phone" />
      <TextField label={t('profile.microchip')} placeholder={t('profile.microchipHint')} value={microchip} onChangeText={setMicrochip} keyboardType="number-pad" error={err('microchip')} testID="pet-microchip" />
      <Row>
        <Button label={t('profile.save')} onPress={submit} testID="pet-save" />
        {onCancel ? <Button kind="ghost" label={t('common:actions.cancel')} onPress={onCancel} /> : null}
      </Row>
    </>
  );
}
