import { Linking } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { AppText, Card, ListRow, Pill, SectionHeader } from '@/core/ui';
import { ageOf, type Child, type Contact } from '../domain/profile';

function ContactRows({ contacts, testID }: { contacts: readonly Contact[]; testID: string }) {
  return contacts.map((c, i) => (
    <ListRow key={`${c.name}-${i}`} icon="📞" title={`${c.name} (${c.relationship})`} subtitle={c.phone}
      onPress={() => void Linking.openURL(`tel:${c.phone.replace(/\s/g, '')}`)} testID={`${testID}-${i}`} />
  ));
}

/** MC1 — profile, emergency contacts and the explicit pick-up allow-list. */
export function ProfileCard({ child }: { child: Child }) {
  const { t } = useT('careChild');
  return (
    <Card testID="cc-profile">
      <AppText variant="title">{child.avatarEmoji} {child.name} · {t('age', ageOf(child.dateOfBirth, todayKey()))}</AppText>
      {child.school ? <AppText>{[child.school, child.className].filter(Boolean).join(' · ')}</AppText> : null}
      {child.allergies.length
        ? <Pill tone="danger" label={t('profile.allergyBadge', { allergens: child.allergies.join(', ') })} />
        : <AppText muted>{t('profile.noAllergies')}</AppText>}
      {child.diet ? <AppText>🍽️ {child.diet}</AppText> : null}
      <SectionHeader title={t('fields.emergencyContacts')} />
      <ContactRows contacts={child.emergencyContacts} testID="cc-emergency" />
      <SectionHeader title={`✅ ${t('fields.pickupAllowList')}`} />
      <AppText variant="caption" muted>{t('profile.pickupHint')}</AppText>
      <ContactRows contacts={child.pickupAllowList} testID="cc-pickup" />
    </Card>
  );
}
