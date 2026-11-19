import { useEffect } from 'react';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { AppText, Button, Card, ListRow, Row, SectionHeader } from '@/core/ui';
import { formatDateKey, go, usePetAccess } from './components/common';
import { DuePill } from './components/PetCards';
import { upcomingReminders, type Reminder } from './domain/schedule';
import { PET_ICONS } from './domain/schemas';
import { usePetStore } from './store';

/** Pet care on the Care tab — only when the household has pets switched on. */
export function CareSection() {
  const household = useSession((s) => s.household);
  if (!careEnabled(household, 'pets')) return null;
  return <PetSection />;
}

function PetSection() {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const pets = usePetStore((s) => s.pets);
  const medications = usePetStore((s) => s.medications);
  const appointments = usePetStore((s) => s.appointments);
  const grooming = usePetStore((s) => s.grooming);
  const sendDueReminders = usePetStore((s) => s.sendDueReminders);
  const today = todayKey();
  const reminders = upcomingReminders({ medications, appointments, grooming }, today);
  const petName = (id: string) => pets.find((p) => p.id === id)?.name ?? '';
  const reminderName = (r: Reminder) => (r.kind === 'grooming' ? t(`groomKinds.${r.name}`) : r.name);
  const { lang, actor } = access;

  useEffect(() => {
    sendDueReminders(
      (r) => t('reminder', { pet: pets.find((p) => p.id === r.petId)?.name ?? '', name: r.name, date: formatDateKey(r.due) }),
      lang,
      actor,
    );
  }, [sendDueReminders, medications, pets, t, lang, actor]);

  return (
    <Card testID="care-pet-section">
      <SectionHeader title={`🐾 ${t('title')}`} right={<Button compact kind="ghost" label={t('section.open')} onPress={() => go('/care-pet')} testID="care-pet-open" />} />
      {pets.map((p) => (
        <ListRow key={p.id} icon={PET_ICONS[p.type]} title={p.name} subtitle={[t(`types.${p.type}`), p.breed].filter(Boolean).join(' · ')}
          onPress={() => go(`/care-pet/${p.id}`)} testID={`section-pet-${p.id}`} />
      ))}
      <AppText bold>{t('section.upcoming')}</AppText>
      {reminders.length === 0 ? <AppText muted>{t('section.nothingDue')}</AppText> : null}
      {reminders.slice(0, 5).map((r) => (
        <ListRow key={r.key} title={`${petName(r.petId)} · ${reminderName(r)}`} subtitle={r.time ? `${formatDateKey(r.due)} ${r.time}` : formatDateKey(r.due)}
          right={<DuePill due={r.due} />} testID={`reminder-${r.key}`} />
      ))}
      <Row wrap>
        <Button compact kind="secondary" icon="📋" label={t('list.schedule')} onPress={() => go('/care-pet/schedule')} />
        <Button compact kind="secondary" icon="🩺" label={t('list.health')} onPress={() => go('/care-pet/health')} />
      </Row>
      <AppText variant="caption" muted>{t('disclaimer')}</AppText>
    </Card>
  );
}
