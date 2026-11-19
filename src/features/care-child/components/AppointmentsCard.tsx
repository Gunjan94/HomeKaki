import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { AppText, Button, Card, ListRow, SectionHeader, TextField } from '@/core/ui';
import { APPOINTMENT_ICON, APPOINTMENT_KINDS, daysUntil, upcomingAppointments, type AppointmentKind } from '../domain/appointments';
import type { Child } from '../domain/profile';
import { dateKeyOf, hhmm } from '../domain/time';
import { useCareChild } from '../store';
import { Message, OptionChips, resultMessage } from './form';
import { useActor } from './use-actor';

/** MC8 — doctor & vaccination appointments with reminders. */
export function AppointmentsCard({ child, lang }: { child: Child; lang: string }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const { appointments, add, markDone } = useCareChild(useShallow((s) => ({
    appointments: s.appointments, add: s.addAppointment, markDone: s.markAppointmentDone,
  })));
  const [kind, setKind] = useState<AppointmentKind>('doctor');
  const [text, setText] = useState('');
  const [dateKey, setDateKey] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [remind, setRemind] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const at = now();
  const list = upcomingAppointments(appointments.filter((a) => a.childId === child.id), at);

  const submit = () => {
    const r = add({
      childId: child.id, kind, text, lang, dateKey: dateKey.trim(), time: time.trim(), place,
      remindDaysBefore: Number(remind || '0'),
    }, actor);
    setError(resultMessage(t, r));
    if (r.ok) { setText(''); setDateKey(''); setTime(''); setPlace(''); }
  };

  return (
    <Card testID="cc-appointments">
      <SectionHeader title={t('appointments.title')} />
      {list.length === 0 ? <AppText muted>{t('appointments.empty')}</AppText> : null}
      {list.map((a) => {
        const days = daysUntil(a, at);
        const when = days === 0 ? t('appointments.today') : t('appointments.inDays', { count: days });
        return (
          <ListRow key={a.id} icon={APPOINTMENT_ICON[a.kind]} title={a.text}
            subtitle={[`${when} · ${dateKeyOf(a.at)} ${hhmm(new Date(a.at))}`, a.place].filter(Boolean).join(' · ')}
            right={can(actor.role, 'care.log') ? <Button compact kind="ghost" label={t('appointments.markDone')} onPress={() => markDone(a.id, actor)} /> : undefined}
            testID={`cc-appt-${a.id}`} />
        );
      })}
      {can(actor.role, 'care.configure') ? (
        <>
          <OptionChips options={APPOINTMENT_KINDS} value={kind} onChange={setKind} label={(k) => t(`appointments.kinds.${k}`)} />
          <TextField label={t('fields.text')} value={text} onChangeText={setText} testID="cc-appt-text" />
          <TextField label={t('fields.dateKey')} value={dateKey} onChangeText={setDateKey} placeholder="2026-12-01" testID="cc-appt-date" />
          <TextField label={t('fields.time')} value={time} onChangeText={setTime} placeholder="09:30" testID="cc-appt-time" />
          <TextField label={t('fields.place')} value={place} onChangeText={setPlace} />
          <TextField label={t('fields.remindDaysBefore')} value={remind} onChangeText={setRemind} keyboardType="number-pad" />
          <Button kind="secondary" label={t('appointments.add')} onPress={submit} testID="cc-appt-add" />
          <Message text={error} tone="error" />
        </>
      ) : null}
    </Card>
  );
}
