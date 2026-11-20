import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { spacing } from '@/core/theme/tokens';
import { Button, Card, EmptyState, ListGroup, ListRow, SectionHeader, Sheet, StatusPill, TextField } from '@/core/ui';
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
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<AppointmentKind>('doctor');
  const [text, setText] = useState('');
  const [dateKey, setDateKey] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [remind, setRemind] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const at = now();
  const list = upcomingAppointments(appointments.filter((a) => a.childId === child.id), at);
  const canConfigure = can(actor.role, 'care.configure');

  const close = () => {
    setAdding(false);
    setError(null);
  };
  const submit = () => {
    const r = add({
      childId: child.id, kind, text, lang, dateKey: dateKey.trim(), time: time.trim(), place,
      remindDaysBefore: Number(remind || '0'),
    }, actor);
    setError(resultMessage(t, r));
    if (r.ok) {
      setText('');
      setDateKey('');
      setTime('');
      setPlace('');
      setAdding(false);
    }
  };

  return (
    <View style={styles.section} testID="cc-appointments">
      <SectionHeader
        title={t('appointments.title')}
        actionLabel={canConfigure ? t('common:actions.add') : undefined}
        onAction={canConfigure ? () => setAdding(true) : undefined}
        testID="cc-appointments-header"
      />
      {list.length === 0 ? (
        <Card padded={false}><EmptyState icon="medical" tone="sand" message={t('appointments.empty')} /></Card>
      ) : (
        <ListGroup>
          {list.map((a) => {
            const days = daysUntil(a, at);
            const when = days === 0 ? t('appointments.today') : t('appointments.inDays', { count: days });
            return (
              <ListRow
                key={a.id}
                icon={APPOINTMENT_ICON[a.kind]}
                tone="sky"
                title={a.text}
                subtitle={[`${dateKeyOf(a.at)} ${hhmm(new Date(a.at))}`, a.place].filter(Boolean).join(' · ')}
                right={(
                  <View style={styles.actions}>
                    <StatusPill tone={days <= 1 ? 'warning' : 'neutral'} icon="calendar" label={when} />
                    {can(actor.role, 'care.log') ? (
                      <Button size="sm" kind="ghost" label={t('appointments.markDone')} onPress={() => markDone(a.id, actor)} testID={`cc-appt-done-${a.id}`} />
                    ) : null}
                  </View>
                )}
                testID={`cc-appt-${a.id}`}
              />
            );
          })}
        </ListGroup>
      )}
      <Sheet
        visible={adding && canConfigure}
        onClose={close}
        title={t('appointments.add')}
        icon="medical"
        tone="sky"
        testID="cc-appt-sheet"
        footer={<Button size="lg" block icon="plus" label={t('appointments.add')} onPress={submit} testID="cc-appt-add" />}
      >
        <OptionChips options={APPOINTMENT_KINDS} value={kind} onChange={setKind} label={(k) => t(`appointments.kinds.${k}`)} testID="cc-appt-kind" />
        <TextField label={t('fields.text')} value={text} onChangeText={setText} testID="cc-appt-text" />
        <TextField label={t('fields.dateKey')} value={dateKey} onChangeText={setDateKey} placeholder="2026-12-01" testID="cc-appt-date" />
        <TextField label={t('fields.time')} value={time} onChangeText={setTime} placeholder="09:30" testID="cc-appt-time" />
        <TextField label={t('fields.place')} value={place} onChangeText={setPlace} />
        <TextField label={t('fields.remindDaysBefore')} value={remind} onChangeText={setRemind} keyboardType="number-pad" />
        <Message text={error} tone="error" />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  actions: { alignItems: 'flex-end', gap: spacing.xs },
});
