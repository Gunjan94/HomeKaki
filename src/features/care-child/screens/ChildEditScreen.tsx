import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { Button, Card, EmptyState, ListGroup, ListRow, Screen, SectionHeader, TextField } from '@/core/ui';
import { Message, resultMessage } from '../components/form';
import { useActor } from '../components/use-actor';
import { parseList, type Contact } from '../domain/profile';
import { useCareChild } from '../store';

function ContactEditor({ title, contacts, onChange, testID }: {
  title: string; contacts: readonly Contact[]; onChange: (c: Contact[]) => void; testID: string;
}) {
  const { t } = useT('careChild');
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const add = () => {
    if (!name.trim()) return;
    onChange([...contacts, { name: name.trim(), relationship: relationship.trim(), phone: phone.trim() }]);
    setName('');
    setRelationship('');
    setPhone('');
  };
  return (
    <>
      <SectionHeader title={title} icon={testID === 'cc-pickup' ? 'shield' : 'phone'} />
      {contacts.length ? (
        <ListGroup>
          {contacts.map((c, i) => (
            <ListRow
              key={`${c.name}-${i}`}
              icon="user"
              tone="teal"
              title={`${c.name} (${c.relationship})`}
              subtitle={c.phone}
              right={<Button size="sm" kind="ghost" label={t('profile.remove')} onPress={() => onChange(contacts.filter((_, j) => j !== i))} />}
            />
          ))}
        </ListGroup>
      ) : null}
      <Card>
        <TextField label={t('fields.name')} value={name} onChangeText={setName} testID={`${testID}-name`} />
        <TextField label={t('fields.relationship')} value={relationship} onChangeText={setRelationship} testID={`${testID}-rel`} />
        <TextField label={t('fields.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID={`${testID}-phone`} />
        <Button kind="secondary" icon="plus" label={t('profile.addPickup')} onPress={add} testID={`${testID}-add`} />
      </Card>
    </>
  );
}

/** MC1 — employers create / edit a child profile and the pick-up allow-list. */
export function ChildEditScreen() {
  const { t } = useT('careChild');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const actor = useActor();
  const existing = useCareChild((s) => s.children.find((c) => c.id === id));
  const save = useCareChild((s) => s.saveChild);
  const remove = useCareChild((s) => s.removeChild);
  const [name, setName] = useState(existing?.name ?? '');
  const [dob, setDob] = useState(existing?.dateOfBirth ?? '');
  const [school, setSchool] = useState(existing?.school ?? '');
  const [className, setClassName] = useState(existing?.className ?? '');
  const [allergies, setAllergies] = useState(existing?.allergies.join(', ') ?? '');
  const [diet, setDiet] = useState(existing?.diet ?? '');
  const [emergency, setEmergency] = useState<Contact[]>([...(existing?.emergencyContacts ?? [])]);
  const [pickup, setPickup] = useState<Contact[]>([...(existing?.pickupAllowList ?? [])]);
  const [error, setError] = useState<string | null>(null);
  const title = existing ? t('profile.edit') : t('profile.new');

  if (!can(actor.role, 'care.configure')) {
    return (
      <Screen back onBack={() => router.back()}>
        <Stack.Screen options={{ title }} />
        <EmptyState icon="lock" tone="sand" message={t('errors.forbidden')} />
      </Screen>
    );
  }

  const submit = () => {
    const r = save({
      name, dateOfBirth: dob.trim(), school, className, allergies: parseList(allergies), diet, ...(existing ? { avatarEmoji: existing.avatarEmoji } : {}),
      emergencyContacts: emergency, pickupAllowList: pickup, dailyNotesEnabled: existing?.dailyNotesEnabled ?? true,
    }, actor, existing?.id);
    setError(resultMessage(t, r));
    if (r.ok) router.back();
  };

  return (
    <Screen
      back
      onBack={() => router.back()}
      title={title}
      testID="cc-edit-screen"
      footer={<Button size="lg" block icon="check" label={t('common:actions.save')} onPress={submit} testID="cc-save" />}
    >
      <Stack.Screen options={{ title }} />
      <Message text={error} tone="error" />
      <Card>
        <TextField label={t('fields.name')} value={name} onChangeText={setName} testID="cc-name" />
        <TextField label={t('fields.dateOfBirth')} value={dob} onChangeText={setDob} placeholder="2019-03-14" testID="cc-dob" />
        <TextField label={t('fields.school')} value={school} onChangeText={setSchool} />
        <TextField label={t('fields.className')} value={className} onChangeText={setClassName} />
        <TextField label={t('fields.allergies')} value={allergies} onChangeText={setAllergies} testID="cc-allergies" />
        <TextField label={t('fields.diet')} value={diet} onChangeText={setDiet} />
      </Card>
      <ContactEditor title={t('fields.emergencyContacts')} contacts={emergency} onChange={setEmergency} testID="cc-emergency" />
      <ContactEditor title={t('fields.pickupAllowList')} contacts={pickup} onChange={setPickup} testID="cc-pickup" />
      {existing ? (
        <Button
          kind="dangerSoft"
          block
          icon="trash"
          label={t('profile.removeChild')}
          onPress={() => {
            remove(existing.id, actor);
            router.replace('/care-child');
          }}
          testID="cc-remove"
        />
      ) : null}
    </Screen>
  );
}
