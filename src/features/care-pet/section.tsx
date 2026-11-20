import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { spacing } from '@/core/theme/tokens';
import { AppText, ListGroup, ListRow, SectionHeader } from '@/core/ui';
import { formatDateKey, go, usePetAccess } from './components/common';
import { DuePill } from './components/PetCards';
import { PetCareCard } from './components/PetCareCard';
import { upcomingReminders, type Reminder } from './domain/schedule';
import { usePetStore } from './store';

const REMINDERS_SHOWN = 3;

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
    <View style={styles.section} testID="care-pet-section">
      {pets.map((p) => <PetCareCard key={p.id} pet={p} testID={`section-pet-${p.id}`} />)}
      {reminders.length ? (
        <>
          <SectionHeader title={t('section.reminders')} icon="paw" actionLabel={t('section.open')} onAction={() => go('/care-pet')} testID="care-pet-open" />
          <ListGroup>
            {reminders.slice(0, REMINDERS_SHOWN).map((r) => (
              <ListRow
                key={r.key}
                icon={r.kind === 'appointment' ? 'medical' : r.kind === 'grooming' ? 'bath' : 'pill'}
                tone={r.kind === 'appointment' ? 'sky' : r.kind === 'grooming' ? 'coral' : 'plum'}
                title={`${petName(r.petId)} · ${reminderName(r)}`}
                subtitle={r.time ? `${formatDateKey(r.due)} ${r.time}` : formatDateKey(r.due)}
                right={<DuePill due={r.due} />}
                testID={`reminder-${r.key}`}
              />
            ))}
          </ListGroup>
        </>
      ) : null}
      <AppText variant="caption" muted>{t('disclaimer')}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
});
