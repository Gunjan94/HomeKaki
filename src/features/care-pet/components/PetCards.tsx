import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { radius, spacing } from '@/core/theme/tokens';
import { Button, Card, EmptyState, ListGroup, ListRow, SectionHeader, Sheet, StatusPill, TextField, type IconName, type PillTone } from '@/core/ui';
import { buildDayPlan } from '../domain/day-plan';
import { dutiesForPetType } from '../domain/duties';
import { dueState, nextGroomingDue, type DueState } from '../domain/schedule';
import { invalidFields, supplyInputSchema } from '../domain/schemas';
import type { Pet } from '../domain/types';
import { usePetStore } from '../store';
import { formatDateKey, usePetAccess } from './common';
import { AppointmentForm, FeedingForm, GroomingForm, MedicationForm } from './ScheduleForms';

const TONE: Readonly<Record<DueState, PillTone>> = {
  overdue: 'danger', today: 'warning', soon: 'info', later: 'neutral',
};

export function DuePill({ due }: { due: string }) {
  const { t } = useT('carePet');
  const state = dueState(due, todayKey());
  const label = state === 'overdue' || state === 'today' ? t(`due.${state}`) : t(`due.${state}`, { date: formatDateKey(due) });
  return <StatusPill label={label} tone={TONE[state]} icon={state === 'overdue' ? 'alert' : 'calendar'} />;
}

/** A section with an "Add" action that opens the form in a sheet (employers only). */
function Section({ title, icon, addLabel, canAdd, testID, children, form }: {
  title: string; icon: IconName; addLabel: string; canAdd: boolean; testID: string; children: ReactNode;
  form: (close: () => void) => ReactNode;
}) {
  const { t } = useT('carePet');
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <View style={styles.section} testID={testID}>
      <SectionHeader
        title={title}
        actionLabel={canAdd ? t('common:actions.add') : undefined}
        onAction={canAdd ? () => setOpen(true) : undefined}
        testID={`${testID}-header`}
      />
      {children}
      {canAdd ? (
        <Sheet visible={open} onClose={close} title={addLabel} icon={icon} tone="coral" testID={`${testID}-sheet`}>
          {form(close)}
        </Sheet>
      ) : null}
    </View>
  );
}

function Empty({ message, icon }: { message: string; icon: IconName }) {
  return <Card padded={false}><EmptyState icon={icon} tone="sand" message={message} /></Card>;
}

function RowActions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

/** MP2 — feeding schedule with portion and food photo; the "Fed" tick lives on the pet's Overview. */
export function FeedingCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const feedings = usePetStore((s) => s.feedings);
  const feedLogs = usePetStore((s) => s.feedLogs);
  const { addFeeding, setFeedingPhoto, removeFeeding } = usePetStore.getState();
  const today = todayKey();
  const mine = feedings.filter((f) => f.petId === pet.id).sort((a, b) => a.time.localeCompare(b.time));

  const pickPhoto = async (id: string) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsEditing: true });
    const uri = res.canceled ? undefined : res.assets[0]?.uri;
    if (uri) setFeedingPhoto(id, uri, access.actor);
  };

  return (
    <Section
      title={t('feeding.title')}
      icon="paw"
      addLabel={t('feeding.add')}
      canAdd={access.canConfigure}
      testID="feeding-card"
      form={(close) => <FeedingForm petId={pet.id} lang={access.lang} onSubmit={(input) => { addFeeding(input, access.actor); close(); }} />}
    >
      {mine.length === 0 ? <Empty icon="paw" message={t('feeding.empty')} /> : (
        <ListGroup>
          {mine.map((f) => {
            const fed = feedLogs.some((l) => l.scheduleId === f.id && l.date === today);
            return (
              <ListRow
                key={f.id}
                icon={f.photoUri ? undefined : 'paw'}
                tone="coral"
                leading={f.photoUri ? (
                  <Image source={{ uri: f.photoUri }} style={styles.photo} accessibilityLabel={t('feeding.photoOf', { food: f.food })} />
                ) : undefined}
                title={f.food}
                subtitle={`${f.time} · ${f.portion}`}
                right={(
                  <RowActions>
                    {fed ? <StatusPill label={t('feeding.fedDone')} tone="success" icon="check" /> : null}
                    {access.canConfigure ? (
                      <View style={styles.inline}>
                        <Button size="sm" kind="ghost" icon="camera" iconOnly label={f.photoUri ? t('feeding.changePhoto') : t('feeding.addPhoto')} onPress={() => void pickPhoto(f.id)} testID={`photo-${f.id}`} />
                        <Button size="sm" kind="ghost" icon="trash" iconOnly label={t('common:actions.delete')} onPress={() => removeFeeding(f.id, access.actor)} testID={`feed-remove-${f.id}`} />
                      </View>
                    ) : null}
                  </RowActions>
                )}
                testID={`feeding-${f.id}`}
              />
            );
          })}
        </ListGroup>
      )}
    </Section>
  );
}

/** MP3 — routine care derived from the pet type and today's slots. */
export function DailyCareCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const careLogs = usePetStore((s) => s.careLogs);
  const plans = dutiesForPetType(pet.type);
  const entries = buildDayPlan({
    pets: [pet], careLogs, feedings: [], feedLogs: [], grooming: [], medications: [], appointments: [], healthNotes: [], remindedKeys: [],
  }, todayKey());
  return (
    <View style={styles.section} testID="care-card">
      <SectionHeader title={t('care.title')} />
      {plans.length === 0 ? <Empty icon="sparkle" message={t('care.noDuties')} /> : (
        <ListGroup>
          {plans.map((p) => {
            const today = entries.filter((e) => e.kind === 'duty' && e.duty === p.duty);
            const left = today.filter((e) => !e.done).length;
            return (
              <ListRow
                key={p.duty}
                icon={p.icon}
                tone="coral"
                title={t(`duties.${p.duty}`)}
                subtitle={[p.everyDays <= 1 ? t('care.daily') : t('care.every', { count: p.everyDays }), p.times.join(', ')].filter(Boolean).join(' · ')}
                right={today.length ? (
                  left === 0
                    ? <StatusPill label={t('care.completed')} tone="success" icon="check" />
                    : <StatusPill label={t('care.left', { count: left })} tone="neutral" icon="clock" />
                ) : undefined}
                testID={`duty-plan-${p.duty}`}
              />
            );
          })}
        </ListGroup>
      )}
    </View>
  );
}

/** MP4 — grooming & bath every N weeks. */
export function GroomingCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const grooming = usePetStore((s) => s.grooming);
  const { addGrooming, markGroomed, removeGrooming } = usePetStore.getState();
  const mine = grooming.filter((g) => g.petId === pet.id);
  return (
    <Section
      title={t('grooming.title')}
      icon="bath"
      addLabel={t('grooming.add')}
      canAdd={access.canConfigure}
      testID="grooming-card"
      form={(close) => <GroomingForm petId={pet.id} onSubmit={(input) => { addGrooming(input, access.actor); close(); }} />}
    >
      {mine.length === 0 ? <Empty icon="bath" message={t('grooming.empty')} /> : (
        <ListGroup>
          {mine.map((g) => {
            const due = nextGroomingDue(g);
            return (
              <ListRow
                key={g.id}
                icon="bath"
                tone="coral"
                title={t(`groomKinds.${g.kind}`)}
                subtitle={`${t('grooming.every', { count: g.everyWeeks })} · ${t('grooming.nextDue', { date: formatDateKey(due) })}`}
                right={(
                  <RowActions>
                    <DuePill due={due} />
                    <View style={styles.inline}>
                      {access.canLog && g.lastDone !== todayKey() ? (
                        <Button size="sm" kind="secondary" label={t('grooming.markDone')} onPress={() => markGroomed(g.id, access.actor)} testID={`groom-done-${g.id}`} />
                      ) : null}
                      {access.canConfigure ? <Button size="sm" kind="ghost" icon="trash" iconOnly label={t('common:actions.delete')} onPress={() => removeGrooming(g.id, access.actor)} /> : null}
                    </View>
                  </RowActions>
                )}
                testID={`grooming-${g.id}`}
              />
            );
          })}
        </ListGroup>
      )}
    </Section>
  );
}

const MED_ICON: Readonly<Record<string, IconName>> = { licence: 'note', vaccination: 'shield', medication: 'pill' };

/** MP5 — medication, vaccination and licence renewal reminders. */
export function MedicationCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const medications = usePetStore((s) => s.medications);
  const { addMedication, markMedicationDone, removeMedication } = usePetStore.getState();
  const mine = medications.filter((m) => m.petId === pet.id).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  return (
    <Section
      title={t('meds.title')}
      icon="pill"
      addLabel={t('meds.add')}
      canAdd={access.canConfigure}
      testID="meds-card"
      form={(close) => <MedicationForm petId={pet.id} lang={access.lang} onSubmit={(input) => { addMedication(input, access.actor); close(); }} />}
    >
      {mine.length === 0 ? <Empty icon="pill" message={t('meds.empty')} /> : (
        <ListGroup>
          {mine.map((m) => (
            <ListRow
              key={m.id}
              icon={MED_ICON[m.kind] ?? 'pill'}
              tone="plum"
              title={m.name}
              subtitle={[t(`medKinds.${m.kind}`), m.dose].filter(Boolean).join(' · ')}
              right={(
                <RowActions>
                  {m.active ? <DuePill due={m.nextDue} /> : <StatusPill label={t('meds.closed')} tone="success" icon="check" />}
                  <View style={styles.inline}>
                    {m.active && access.canLog && m.lastDone !== todayKey() ? (
                      <Button size="sm" kind="secondary" label={t('meds.markDone')} onPress={() => markMedicationDone(m.id, access.actor)} testID={`med-done-${m.id}`} />
                    ) : null}
                    {access.canConfigure ? <Button size="sm" kind="ghost" icon="trash" iconOnly label={t('common:actions.delete')} onPress={() => removeMedication(m.id, access.actor)} /> : null}
                  </View>
                </RowActions>
              )}
              testID={`med-${m.id}`}
            />
          ))}
        </ListGroup>
      )}
    </Section>
  );
}

/** MP5 — vet appointments. */
export function AppointmentsCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const appointments = usePetStore((s) => s.appointments);
  const { addAppointment, completeAppointment, removeAppointment } = usePetStore.getState();
  const mine = appointments.filter((a) => a.petId === pet.id && !a.done).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  return (
    <Section
      title={t('appointments.title')}
      icon="medical"
      addLabel={t('appointments.add')}
      canAdd={access.canConfigure}
      testID="appointments-card"
      form={(close) => (
        <AppointmentForm petId={pet.id} lang={access.lang} defaultClinic={pet.vetClinic} onSubmit={(input) => { addAppointment(input, access.actor); close(); }} />
      )}
    >
      {mine.length === 0 ? <Empty icon="medical" message={t('appointments.empty')} /> : (
        <ListGroup>
          {mine.map((a) => (
            <ListRow
              key={a.id}
              icon="medical"
              tone="sky"
              title={a.reason}
              subtitle={`${formatDateKey(a.date)} ${a.time} · ${a.clinic}`}
              right={(
                <RowActions>
                  <DuePill due={a.date} />
                  <View style={styles.inline}>
                    {access.canLog ? <Button size="sm" kind="secondary" label={t('appointments.markDone')} onPress={() => completeAppointment(a.id, access.actor)} testID={`appt-done-${a.id}`} /> : null}
                    {access.canConfigure ? <Button size="sm" kind="ghost" icon="trash" iconOnly label={t('common:actions.delete')} onPress={() => removeAppointment(a.id, access.actor)} /> : null}
                  </View>
                </RowActions>
              )}
              testID={`appt-${a.id}`}
            />
          ))}
        </ListGroup>
      )}
    </Section>
  );
}

/** MP6 — food & supplies running low → shopping list ('pet' category). */
export function SuppliesCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const feedings = usePetStore((s) => s.feedings);
  const reportLowSupply = usePetStore((s) => s.reportLowSupply);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [bad, setBad] = useState(false);
  const [status, setStatus] = useState<'added' | 'unavailable' | null>(null);
  if (!access.canLog) return null;
  const foods = feedings
    .filter((f) => f.petId === pet.id)
    .filter((f, i, all) => all.findIndex((x) => x.food === f.food) === i);

  const report = (raw: { name: string; quantity?: string; lang: string }) => {
    const r = supplyInputSchema.safeParse(raw);
    if (!r.success) {
      setBad(invalidFields(r.error).has('name'));
      return;
    }
    setBad(false);
    setStatus(reportLowSupply(r.data, access.actor).ok ? 'added' : 'unavailable');
    setName('');
    setQuantity('');
  };

  return (
    <View style={styles.section} testID="supplies-card">
      <SectionHeader title={t('supplies.title')} icon="cart" />
      {foods.length ? (
        <ListGroup>
          {foods.map((f) => (
            <ListRow
              key={f.id}
              icon="cart"
              tone="coral"
              title={f.food}
              right={<Button size="sm" kind="secondary" label={t('supplies.low')} onPress={() => report({ name: f.food, lang: f.lang })} testID={`low-${f.id}`} />}
            />
          ))}
        </ListGroup>
      ) : null}
      <Card>
        <TextField label={t('supplies.name')} value={name} onChangeText={setName} error={bad ? t('errors.invalid') : undefined} testID="supply-name" />
        <TextField label={t('supplies.quantity')} value={quantity} onChangeText={setQuantity} testID="supply-qty" />
        <Button kind="secondary" block icon="cart" label={t('supplies.report')} onPress={() => report({ name, quantity, lang: access.lang })} testID="supply-report" />
      </Card>
      {status ? (
        <StatusPill tone={status === 'added' ? 'success' : 'warning'} icon={status === 'added' ? 'check' : 'alert'} label={t(`supplies.${status}`)} testID="supply-status" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  actions: { alignItems: 'flex-end', gap: spacing.xs },
  inline: { flexDirection: 'row', gap: spacing.xs },
  photo: { width: 44, height: 44, borderRadius: radius.sm },
});
