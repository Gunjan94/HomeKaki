import { useState } from 'react';
import type { z } from 'zod';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { AppText, Button, Chip, Row, TextField } from '@/core/ui';
import {
  appointmentInputSchema, feedingInputSchema, GROOM_KINDS, groomingInputSchema, invalidFields, MED_KINDS,
  medicationInputSchema, type AppointmentInput, type FeedingInput, type GroomingInput, type GroomKind,
  type MedicationInput, type MedKind,
} from '../domain/schemas';

type Fields = Record<string, unknown>;

/** Shared form state: validate with the zod schema, highlight bad fields, reset on success. */
function useValidated<T>(schema: { safeParse: (v: unknown) => z.ZodSafeParseResult<T> }) {
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set());
  const validate = (values: Fields): T | null => {
    const r = schema.safeParse(values);
    if (!r.success) {
      setBad(invalidFields(r.error));
      return null;
    }
    setBad(new Set());
    return r.data;
  };
  return { bad, validate };
}

interface FormProps<T> {
  petId: string;
  lang: string;
  onSubmit: (input: T) => void;
}

export function FeedingForm({ petId, lang, onSubmit }: FormProps<FeedingInput>) {
  const { t } = useT('carePet');
  const [time, setTime] = useState('08:00');
  const [food, setFood] = useState('');
  const [portion, setPortion] = useState('');
  const { bad, validate } = useValidated<FeedingInput>(feedingInputSchema);
  const err = (f: string) => (bad.has(f) ? t('errors.invalid') : undefined);
  const submit = () => {
    const v = validate({ petId, time, food, portion, lang });
    if (!v) return;
    onSubmit(v);
    setFood('');
    setPortion('');
  };
  return (
    <>
      <TextField label={t('feeding.time')} value={time} onChangeText={setTime} error={err('time')} testID="feed-time" />
      <TextField label={t('feeding.portion')} value={portion} onChangeText={setPortion} error={err('portion')} testID="feed-portion" />
      <TextField label={t('feeding.food')} value={food} onChangeText={setFood} error={err('food')} testID="feed-food" />
      <Button size="lg" block icon="plus" label={t('feeding.add')} onPress={submit} testID="feed-add" />
    </>
  );
}

export function GroomingForm({ petId, onSubmit }: Omit<FormProps<GroomingInput>, 'lang'>) {
  const { t } = useT('carePet');
  const [kind, setKind] = useState<GroomKind>('bath');
  const [everyWeeks, setEveryWeeks] = useState('2');
  const [lastDone, setLastDone] = useState('');
  const { bad, validate } = useValidated<GroomingInput>(groomingInputSchema);
  const submit = () => {
    const v = validate({ petId, kind, everyWeeks, lastDone: lastDone.trim() || undefined });
    if (v) onSubmit(v);
  };
  return (
    <>
      <Row wrap>
        {GROOM_KINDS.map((k) => (
          <Chip key={k} label={t(`groomKinds.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`groom-kind-${k}`} />
        ))}
      </Row>
      <TextField label={t('grooming.everyWeeks')} value={everyWeeks} onChangeText={setEveryWeeks} keyboardType="number-pad" error={bad.has('everyWeeks') ? t('errors.invalid') : undefined} testID="groom-weeks" />
      <TextField label={t('grooming.lastDone')} value={lastDone} onChangeText={setLastDone} error={bad.has('lastDone') ? t('errors.invalid') : undefined} testID="groom-last" />
      <Button size="lg" block icon="plus" label={t('grooming.add')} onPress={submit} testID="groom-add" />
    </>
  );
}

export function MedicationForm({ petId, lang, onSubmit }: FormProps<MedicationInput>) {
  const { t } = useT('carePet');
  const [kind, setKind] = useState<MedKind>('medication');
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [everyDays, setEveryDays] = useState('30');
  const [nextDue, setNextDue] = useState(todayKey());
  const { bad, validate } = useValidated<MedicationInput>(medicationInputSchema);
  const err = (f: string) => (bad.has(f) ? t('errors.invalid') : undefined);
  const pickKind = (k: MedKind) => {
    setKind(k);
    if (k !== 'medication') setEveryDays('365');
  };
  const submit = () => {
    const v = validate({ petId, kind, name, dose, everyDays, nextDue, lang });
    if (!v) return;
    onSubmit(v);
    setName('');
    setDose('');
  };
  return (
    <>
      <Row wrap>
        {MED_KINDS.map((k) => (
          <Chip key={k} label={t(`medKinds.${k}`)} selected={kind === k} onPress={() => pickKind(k)} testID={`med-kind-${k}`} />
        ))}
      </Row>
      <TextField label={t('meds.name')} value={name} onChangeText={setName} error={err('name')} testID="med-name" />
      <TextField label={t('meds.dose')} value={dose} onChangeText={setDose} error={err('dose')} testID="med-dose" />
      <TextField label={t('meds.everyDays')} value={everyDays} onChangeText={setEveryDays} keyboardType="number-pad" error={err('everyDays')} testID="med-every" />
      <AppText variant="caption" muted>{t('meds.everyDaysHint')}</AppText>
      <TextField label={t('meds.nextDue')} value={nextDue} onChangeText={setNextDue} error={err('nextDue')} testID="med-due" />
      <Button size="lg" block icon="plus" label={t('meds.add')} onPress={submit} testID="med-add" />
    </>
  );
}

export function AppointmentForm({ petId, lang, defaultClinic, onSubmit }: FormProps<AppointmentInput> & { defaultClinic?: string }) {
  const { t } = useT('carePet');
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState('10:00');
  const [clinic, setClinic] = useState(defaultClinic ?? '');
  const [reason, setReason] = useState('');
  const { bad, validate } = useValidated<AppointmentInput>(appointmentInputSchema);
  const err = (f: string) => (bad.has(f) ? t('errors.invalid') : undefined);
  const submit = () => {
    const v = validate({ petId, date, time, clinic, reason, lang });
    if (!v) return;
    onSubmit(v);
    setReason('');
  };
  return (
    <>
      <TextField label={t('appointments.date')} value={date} onChangeText={setDate} error={err('date')} testID="appt-date" />
      <TextField label={t('appointments.time')} value={time} onChangeText={setTime} error={err('time')} testID="appt-time" />
      <TextField label={t('appointments.clinic')} value={clinic} onChangeText={setClinic} error={err('clinic')} testID="appt-clinic" />
      <TextField label={t('appointments.reason')} value={reason} onChangeText={setReason} error={err('reason')} testID="appt-reason" />
      <Button size="lg" block icon="plus" label={t('appointments.add')} onPress={submit} testID="appt-add" />
    </>
  );
}
