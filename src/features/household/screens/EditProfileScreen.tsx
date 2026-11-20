import { router } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole, useSession } from '@/core/session/session-store';
import { Button, EmptyState, Screen } from '@/core/ui';
import { NavTitle } from '../components/NavTitle';
import { ProfileForm } from '../components/ProfileForm';
import { profileFromHousehold, validateProfile, type HouseholdProfile } from '../domain/profile';

export function EditProfileScreen() {
  const { t } = useT('household');
  const household = useSession((s) => s.household);
  const update = useSession((s) => s.updateHousehold);
  const role = useCurrentRole();
  const [draft, setDraft] = useState<HouseholdProfile | null>(() => (household ? profileFromHousehold(household) : null));
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});

  if (!household || !draft || !can(role, 'household.manage')) {
    return (
      <Screen back title={t('profile.edit')}>
        <NavTitle title={t('profile.edit')} />
        <EmptyState icon="lock" tone="sand" message={t('profile.notAllowed')} />
      </Screen>
    );
  }

  const save = () => {
    const r = validateProfile(draft);
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    update({ ...r.value, address: r.value.address || undefined });
    router.back();
  };

  return (
    <Screen back title={t('profile.edit')} footer={<Button testID="profile-save" block size="lg" icon="check" label={t('actions.save')} onPress={save} />}>
      <NavTitle title={t('profile.edit')} />
      <ProfileForm value={draft} onChange={setDraft} errors={errors} />
    </Screen>
  );
}
