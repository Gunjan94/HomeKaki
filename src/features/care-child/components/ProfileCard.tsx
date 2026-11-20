import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, ListGroup, ListRow, SectionHeader } from '@/core/ui';
import { canSendDailyNote } from '../domain/daily-notes';
import { ageOf, type Child, type Contact } from '../domain/profile';
import { useCareChild } from '../store';
import { useActor } from './use-actor';

function ContactRows({ contacts, testID }: { contacts: readonly Contact[]; testID: string }) {
  return contacts.map((c, i) => (
    <ListRow
      key={`${c.name}-${i}`}
      icon="phone"
      tone="teal"
      title={`${c.name} (${c.relationship})`}
      subtitle={c.phone}
      onPress={() => void Linking.openURL(`tel:${c.phone.replace(/\s/g, '')}`)}
      testID={`${testID}-${i}`}
    />
  ));
}

/** MC1 — profile, emergency contacts and the explicit pick-up allow-list. */
export function ProfileCard({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const setEnabled = useCareChild((s) => s.setDailyNotesEnabled);
  const canConfigure = can(actor.role, 'care.configure');
  const notesOn = canSendDailyNote(child);
  return (
    <View style={styles.wrap} testID="cc-profile">
      <ListGroup>
        <ListRow icon="user" tone="amber" title={t('profile.age')} value={t('age', ageOf(child.dateOfBirth, todayKey()))} />
        {child.school ? <ListRow icon="school" tone="amber" title={child.school} subtitle={child.className || undefined} /> : null}
        <ListRow
          icon="alert"
          tone={child.allergies.length ? 'danger' : 'sand'}
          title={t('profile.allergies')}
          subtitle={child.allergies.length ? child.allergies.join(', ') : t('profile.noAllergies')}
        />
        {child.diet ? <ListRow icon="utensils" tone="sand" title={t('fields.diet')} subtitle={child.diet} /> : null}
      </ListGroup>

      <SectionHeader title={t('fields.emergencyContacts')} icon="phone" />
      <ListGroup><ContactRows contacts={child.emergencyContacts} testID="cc-emergency" /></ListGroup>

      <SectionHeader title={t('fields.pickupAllowList')} icon="shield" />
      <AppText variant="caption" muted>{t('profile.pickupHint')}</AppText>
      <ListGroup><ContactRows contacts={child.pickupAllowList} testID="cc-pickup" /></ListGroup>

      <SectionHeader title={t('notes.section')} icon="note" />
      <ListGroup>
        <ListRow
          icon="note"
          tone={notesOn ? 'success' : 'sand'}
          title={t('notes.title')}
          subtitle={notesOn ? t('notes.onHint') : t('notes.off', { name: child.name })}
          right={canConfigure ? (
            <Button
              size="sm"
              kind={notesOn ? 'ghost' : 'secondary'}
              label={notesOn ? t('notes.turnOff') : t('notes.turnOn')}
              onPress={() => setEnabled(child.id, !notesOn, actor)}
              testID="cc-notes-toggle"
            />
          ) : undefined}
        />
      </ListGroup>

      {canConfigure ? (
        <Button kind="secondary" block icon="pencil" label={t('profile.edit')} onPress={() => router.push(`/care-child/edit?id=${child.id}`)} testID="cc-edit" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.sm } });
