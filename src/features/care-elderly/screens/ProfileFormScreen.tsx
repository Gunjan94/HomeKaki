import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Screen, SectionHeader, TextField } from '@/core/ui';
import { parseList } from '../domain/schemas';
import { DIETS, type Diet, type ElderlyProfile } from '../domain/types';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

/** ME1 — care profile: conditions, allergies, diet, mobility aids, doctor & clinic. Employers only. */
export function ProfileFormScreen({ elderlyId }: { elderlyId?: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const existing = useProfile(elderlyId ?? '');
  const title = existing ? t('profile.edit') : t('list.add');
  if (!can(role, 'care.configure')) {
    return (
      <Screen title={title} back>
        <Stack.Screen options={{ title }} />
        <EmptyState icon="lock" message={t('errors.denied')} />
      </Screen>
    );
  }
  return <ProfileForm key={existing?.id ?? 'new'} existing={existing} title={title} />;
}

function ProfileForm({ existing, title }: { existing?: ElderlyProfile; title: string }) {
  const { t } = useT('careElderly');
  const lang = useWritingLang();
  const saveProfile = useCareElderly((s) => s.saveProfile);
  const [name, setName] = useState(existing?.name ?? '');
  const [conditions, setConditions] = useState(existing?.conditions.join(', ') ?? '');
  const [allergies, setAllergies] = useState(existing?.allergies.join(', ') ?? '');
  const [diets, setDiets] = useState<readonly Diet[]>(existing?.diets ?? []);
  const [dietNote, setDietNote] = useState(existing?.dietNote ?? '');
  const [aids, setAids] = useState(existing?.mobilityAids.join(', ') ?? '');
  const [doctorName, setDoctorName] = useState(existing?.contacts.doctorName ?? '');
  const [doctorPhone, setDoctorPhone] = useState(existing?.contacts.doctorPhone ?? '');
  const [clinicName, setClinicName] = useState(existing?.contacts.clinicName ?? '');
  const [clinicPhone, setClinicPhone] = useState(existing?.contacts.clinicPhone ?? '');
  const [error, setError] = useState<string>();

  const toggleDiet = (d: Diet) => setDiets(diets.includes(d) ? diets.filter((x) => x !== d) : [...diets, d]);
  const submit = () => {
    const res = saveProfile(
      {
        name, lang: existing?.lang ?? lang, avatarEmoji: existing?.avatarEmoji ?? '👵', memberId: existing?.memberId,
        conditions: parseList(conditions), allergies: parseList(allergies), diets: [...diets], dietNote, mobilityAids: parseList(aids),
        contacts: { doctorName, doctorPhone, clinicName, clinicPhone },
      },
      existing?.id,
    );
    if (!res.ok) return setError(res.error);
    router.replace(`/care-elderly/${res.value}` as never);
  };

  return (
    <Screen
      title={title}
      back
      testID="ce-profile-form"
      footer={<Button block size="lg" label={t('common:actions.save')} onPress={submit} testID="ce-save-profile" />}
    >
      <Stack.Screen options={{ title }} />
      <Card>
        <TextField label={t('profile.name')} value={name} onChangeText={setName} testID="ce-name" />
        <TextField label={t('profile.conditions')} placeholder={t('profile.listHint')} value={conditions} onChangeText={setConditions} multiline testID="ce-conditions" />
        <TextField label={t('profile.allergies')} placeholder={t('profile.listHint')} value={allergies} onChangeText={setAllergies} testID="ce-allergies" />
        <AppText variant="caption" muted>{t('profile.diet')}</AppText>
        <View style={styles.chips}>
          {DIETS.map((d) => (
            <Chip key={d} label={t(`diets.${d}`)} selected={diets.includes(d)} onPress={() => toggleDiet(d)} testID={`ce-diet-${d}`} />
          ))}
        </View>
        {diets.includes('other') ? <TextField label={t('profile.dietNote')} value={dietNote} onChangeText={setDietNote} /> : null}
        <TextField label={t('profile.mobilityAids')} placeholder={t('profile.listHint')} value={aids} onChangeText={setAids} />
      </Card>
      <SectionHeader title={t('ui.doctor')} />
      <Card>
        <TextField label={t('profile.doctorName')} value={doctorName} onChangeText={setDoctorName} />
        <TextField label={t('profile.doctorPhone')} value={doctorPhone} onChangeText={setDoctorPhone} keyboardType="phone-pad" />
        <TextField label={t('profile.clinicName')} value={clinicName} onChangeText={setClinicName} />
        <TextField label={t('profile.clinicPhone')} value={clinicPhone} onChangeText={setClinicPhone} keyboardType="phone-pad" testID="ce-clinic-phone" />
      </Card>
      {error ? <AppText color={colors.danger} testID="ce-error">{t(error)}</AppText> : null}
    </Screen>
  );
}

export function NewProfileRoute() {
  return <ProfileFormScreen />;
}

export function EditProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileFormScreen elderlyId={id} />;
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
