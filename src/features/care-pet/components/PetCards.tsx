import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, ListRow, Pill, Row, SectionHeader, TextField } from '@/core/ui';
import { buildDayPlan } from '../domain/day-plan';
import { dutiesForPetType } from '../domain/duties';
import { dueState, nextGroomingDue, type DueState } from '../domain/schedule';
import { invalidFields, supplyInputSchema } from '../domain/schemas';
import type { Pet } from '../domain/types';
import { usePetStore } from '../store';
import { asTranslate, describeEntry } from '../today';
import { formatDateKey, usePetAccess } from './common';
import { AppointmentForm, FeedingForm, GroomingForm, MedicationForm } from './ScheduleForms';

const TONE: Readonly<Record<DueState, 'danger' | 'warning' | 'info' | 'neutral'>> = {
  overdue: 'danger', today: 'warning', soon: 'info', later: 'neutral',
};

export function DuePill({ due }: { due: string }) {
  const { t } = useT('carePet');
  const state = dueState(due, todayKey());
  const label = state === 'overdue' || state === 'today' ? t(`due.${state}`) : t(`due.${state}`, { date: formatDateKey(due) });
  return <Pill label={label} tone={TONE[state]} />;
}

/** MP2 — feeding schedule with portion, food photo and the helper's "Fed" tick. */
export function FeedingCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const feedings = usePetStore((s) => s.feedings);
  const feedLogs = usePetStore((s) => s.feedLogs);
  const { addFeeding, setFeedingPhoto, removeFeeding, logFed } = usePetStore.getState();
  const today = todayKey();
  const mine = feedings.filter((f) => f.petId === pet.id).sort((a, b) => a.time.localeCompare(b.time));

  const pickPhoto = async (id: string) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsEditing: true });
    const uri = res.canceled ? undefined : res.assets[0]?.uri;
    if (uri) setFeedingPhoto(id, uri, access.actor);
  };

  return (
    <Card testID="feeding-card">
      <SectionHeader title={`🍖 ${t('feeding.title')}`} />
      {mine.length === 0 ? <AppText muted>{t('feeding.empty')}</AppText> : null}
      {mine.map((f) => {
        const fed = feedLogs.some((l) => l.scheduleId === f.id && l.date === today);
        return (
          <View key={f.id} style={{ gap: spacing.sm }} testID={`feeding-${f.id}`}>
            <ListRow
              icon={f.photoUri ? undefined : '🥣'}
              title={`${f.time} · ${f.food}`}
              subtitle={f.portion}
              right={f.photoUri ? (
                <Image source={{ uri: f.photoUri }} style={{ width: 56, height: 56, borderRadius: radius.sm }} accessibilityLabel={t('feeding.photoOf', { food: f.food })} />
              ) : undefined}
            />
            <Row wrap>
              {fed ? <Pill label={t('feeding.fedDone')} tone="success" /> : null}
              {!fed && access.canLog ? (
                <Button compact kind="success" icon="✅" label={t('feeding.fed')} onPress={() => logFed(f.id, access.actor)} testID={`fed-${f.id}`} />
              ) : null}
              {access.canConfigure ? (
                <>
                  <Button compact kind="secondary" icon="📷" label={f.photoUri ? t('feeding.changePhoto') : t('feeding.addPhoto')} onPress={() => void pickPhoto(f.id)} testID={`photo-${f.id}`} />
                  <Button compact kind="ghost" label={t('actions.delete')} onPress={() => removeFeeding(f.id, access.actor)} testID={`feed-remove-${f.id}`} />
                </>
              ) : null}
            </Row>
          </View>
        );
      })}
      {access.canConfigure ? <FeedingForm petId={pet.id} lang={access.lang} onSubmit={(input) => addFeeding(input, access.actor)} /> : null}
    </Card>
  );
}

/** MP3 — routine care derived from the pet type; helper ticks each slot. */
export function DailyCareCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const careLogs = usePetStore((s) => s.careLogs);
  const logCare = usePetStore((s) => s.logCare);
  const plans = dutiesForPetType(pet.type);
  const entries = buildDayPlan({
    pets: [pet], careLogs, feedings: [], feedLogs: [], grooming: [], medications: [], appointments: [], healthNotes: [], remindedKeys: [],
  }, todayKey());
  return (
    <Card testID="care-card">
      <SectionHeader title={`🧹 ${t('care.title')}`} />
      {plans.length === 0 ? <AppText muted>{t('care.noDuties')}</AppText> : null}
      {plans.map((p) => (
        <AppText key={p.duty} variant="caption" muted>
          {p.icon} {t(`duties.${p.duty}`)} · {p.everyDays <= 1 ? t('care.daily') : t('care.every', { count: p.everyDays })}
          {p.times.length > 0 ? ` · ${p.times.join(', ')}` : ''}
        </AppText>
      ))}
      {entries.map((e) => (
        e.kind === 'duty' ? (
          <ListRow
            key={e.id}
            icon={e.icon}
            title={describeEntry(e, pet.name, asTranslate(t)).title}
            subtitle={e.time}
            right={e.done ? <Pill label={t('care.completed')} tone="success" /> : access.canLog ? (
              <Button compact kind="success" label={t('care.done')} onPress={() => logCare(pet.id, e.duty, e.slot, access.actor)} testID={`duty-${e.duty}-${e.slot}`} />
            ) : undefined}
          />
        ) : null
      ))}
    </Card>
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
    <Card testID="grooming-card">
      <SectionHeader title={`🛁 ${t('grooming.title')}`} />
      {mine.map((g) => {
        const due = nextGroomingDue(g);
        return (
          <View key={g.id} style={{ gap: spacing.xs }} testID={`grooming-${g.id}`}>
            <ListRow title={t(`groomKinds.${g.kind}`)} subtitle={`${t('grooming.every', { count: g.everyWeeks })} · ${t('grooming.nextDue', { date: formatDateKey(due) })}`} right={<DuePill due={due} />} />
            <Row wrap>
              {access.canLog && g.lastDone !== todayKey() ? (
                <Button compact kind="success" label={t('grooming.markDone')} onPress={() => markGroomed(g.id, access.actor)} testID={`groom-done-${g.id}`} />
              ) : null}
              {access.canConfigure ? <Button compact kind="ghost" label={t('actions.delete')} onPress={() => removeGrooming(g.id, access.actor)} /> : null}
            </Row>
          </View>
        );
      })}
      {access.canConfigure ? <GroomingForm petId={pet.id} onSubmit={(input) => addGrooming(input, access.actor)} /> : null}
    </Card>
  );
}

/** MP5 — medication, vaccination and licence renewal reminders. */
export function MedicationCard({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const medications = usePetStore((s) => s.medications);
  const { addMedication, markMedicationDone, removeMedication } = usePetStore.getState();
  const mine = medications.filter((m) => m.petId === pet.id).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  return (
    <Card testID="meds-card">
      <SectionHeader title={`💊 ${t('meds.title')}`} />
      {mine.map((m) => (
        <View key={m.id} style={{ gap: spacing.xs }} testID={`med-${m.id}`}>
          <ListRow
            icon={m.kind === 'licence' ? '📄' : m.kind === 'vaccination' ? '💉' : '💊'}
            title={m.name}
            subtitle={[t(`medKinds.${m.kind}`), m.dose].filter(Boolean).join(' · ')}
            right={m.active ? <DuePill due={m.nextDue} /> : <Pill label={t('meds.closed')} tone="success" />}
          />
          <Row wrap>
            {m.active && access.canLog && m.lastDone !== todayKey() ? (
              <Button compact kind="success" label={t('meds.markDone')} onPress={() => markMedicationDone(m.id, access.actor)} testID={`med-done-${m.id}`} />
            ) : null}
            {access.canConfigure ? <Button compact kind="ghost" label={t('actions.delete')} onPress={() => removeMedication(m.id, access.actor)} /> : null}
          </Row>
        </View>
      ))}
      {access.canConfigure ? <MedicationForm petId={pet.id} lang={access.lang} onSubmit={(input) => addMedication(input, access.actor)} /> : null}
    </Card>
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
    <Card testID="appointments-card">
      <SectionHeader title={`🏥 ${t('appointments.title')}`} />
      {mine.map((a) => (
        <View key={a.id} style={{ gap: spacing.xs }} testID={`appt-${a.id}`}>
          <ListRow title={a.reason} subtitle={`${formatDateKey(a.date)} ${a.time} · ${a.clinic}`} right={<DuePill due={a.date} />} />
          <Row wrap>
            {access.canLog ? <Button compact kind="success" label={t('appointments.markDone')} onPress={() => completeAppointment(a.id, access.actor)} testID={`appt-done-${a.id}`} /> : null}
            {access.canConfigure ? <Button compact kind="ghost" label={t('actions.delete')} onPress={() => removeAppointment(a.id, access.actor)} /> : null}
          </Row>
        </View>
      ))}
      {access.canConfigure ? <AppointmentForm petId={pet.id} lang={access.lang} defaultClinic={pet.vetClinic} onSubmit={(input) => addAppointment(input, access.actor)} /> : null}
    </Card>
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
    <Card testID="supplies-card">
      <SectionHeader title={`🛒 ${t('supplies.title')}`} />
      <Row wrap>
        {foods.map((f) => (
          <Button key={f.id} compact kind="secondary" label={t('supplies.quick', { food: f.food })} onPress={() => report({ name: f.food, lang: f.lang })} testID={`low-${f.id}`} />
        ))}
      </Row>
      <TextField label={t('supplies.name')} value={name} onChangeText={setName} error={bad ? t('errors.invalid') : undefined} testID="supply-name" />
      <TextField label={t('supplies.quantity')} value={quantity} onChangeText={setQuantity} testID="supply-qty" />
      <Button kind="secondary" icon="🛒" label={t('supplies.report')} onPress={() => report({ name, quantity, lang: access.lang })} testID="supply-report" />
      {status ? <AppText variant="caption" muted testID="supply-status">{t(`supplies.${status}`)}</AppText> : null}
    </Card>
  );
}
