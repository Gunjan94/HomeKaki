import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { now, toDateKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, minTouch, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Pill, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { checklistProgress, localIso, upcomingAppointments } from '../domain/appointments';
import { parseList } from '../domain/schemas';
import { APPOINTMENT_PLACES, type Appointment, type AppointmentPlace } from '../domain/types';
import { formatDateTime } from '../format';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

export const PLACE_ICONS: Record<AppointmentPlace, string> = { polyclinic: '🏥', hospital: '🏨', gp: '👩‍⚕️' };

/** ME6 — polyclinic / hospital / GP visits with transport note and a "bring" checklist. */
export function AppointmentsScreen({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const all = useCareElderly((s) => s.appointments);
  const upcoming = upcomingAppointments(all, elderlyId, now());
  return (
    <Screen title={t('appointments.title')} subtitle={profile?.name} testID="ce-appointments">
      <Stack.Screen options={{ title: t('appointments.title') }} />
      {upcoming.length === 0 ? <EmptyState icon="🏥" message={t('appointments.none')} /> : null}
      {upcoming.map((a) => <AppointmentCard key={a.id} appt={a} />)}
      {can(role, 'care.configure') ? <AddAppointmentForm elderlyId={elderlyId} /> : null}
    </Screen>
  );
}

function AppointmentCard({ appt }: { appt: Appointment }) {
  const { t, i18n } = useT('careElderly');
  const role = useCurrentRole();
  const toggle = useCareElderly((s) => s.toggleChecklist);
  const markAttended = useCareElderly((s) => s.markAttended);
  const removeAppointment = useCareElderly((s) => s.removeAppointment);
  const canLog = can(role, 'care.log');
  const progress = checklistProgress(appt);
  return (
    <Card testID={`ce-appt-${appt.id}`}>
      <Row>
        <AppText style={{ fontSize: 30 }}>{PLACE_ICONS[appt.place]}</AppText>
        <AppText variant="bodyLarge" bold style={{ flex: 1 }}>{appt.clinicName}</AppText>
        <Pill tone="info" label={t(`appointments.places.${appt.place}`)} />
      </Row>
      <AppText>🗓️ {formatDateTime(appt.at, i18n.language)}</AppText>
      {appt.transport ? (
        <Row>
          <AppText>🚕</AppText>
          <TranslatedText variant="body" text={appt.transport} lang={appt.lang} />
        </Row>
      ) : null}
      <SectionHeader title={t('appointments.bring')} right={<Pill tone={progress.done === progress.total ? 'success' : 'neutral'} label={`${progress.done}/${progress.total}`} />} />
      {appt.checklist.map((item) => {
        const label = item.key ? t(`appointments.items.${item.key}`) : (item.text ?? '');
        return (
          <Pressable
            key={item.id}
            testID={`ce-bring-${appt.id}-${item.id}`}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: item.done, disabled: !canLog }}
            disabled={!canLog}
            onPress={() => toggle(appt.id, item.id)}
            style={styles.item}
          >
            <AppText variant="title" color={item.done ? colors.success : colors.textMuted}>{item.done ? '☑' : '☐'}</AppText>
            <AppText variant="bodyLarge" style={item.done ? styles.done : undefined}>{label}</AppText>
          </Pressable>
        );
      })}
      <Row wrap>
        {canLog ? <Button compact kind="success" icon="✓" label={t('appointments.attended')} onPress={() => markAttended(appt.id)} testID={`ce-attended-${appt.id}`} /> : null}
        {can(role, 'care.configure') ? <Button compact kind="ghost" label={t('common:actions.delete')} onPress={() => removeAppointment(appt.id)} /> : null}
      </Row>
    </Card>
  );
}

function AddAppointmentForm({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const lang = useWritingLang();
  const addAppointment = useCareElderly((s) => s.addAppointment);
  const [place, setPlace] = useState<AppointmentPlace>('polyclinic');
  const [clinicName, setClinicName] = useState('');
  const [date, setDate] = useState(() => toDateKey(now()));
  const [time, setTime] = useState('09:00');
  const [transport, setTransport] = useState('');
  const [extra, setExtra] = useState('');
  const [error, setError] = useState<string>();
  const submit = () => {
    const at = localIso(date, time);
    if (!at) return setError('errors.date');
    const res = addAppointment(elderlyId, { place, clinicName, lang, at, transport, extraItems: parseList(extra) });
    if (!res.ok) return setError(res.error);
    setError(undefined);
    setClinicName('');
    setTransport('');
    setExtra('');
  };
  return (
    <Card testID="ce-add-appt">
      <SectionHeader title={t('appointments.add')} />
      <Row wrap>
        {APPOINTMENT_PLACES.map((p) => (
          <Chip key={p} icon={PLACE_ICONS[p]} label={t(`appointments.places.${p}`)} selected={place === p} onPress={() => setPlace(p)} testID={`ce-place-${p}`} />
        ))}
      </Row>
      <TextField label={t('appointments.clinic')} value={clinicName} onChangeText={setClinicName} testID="ce-appt-clinic" />
      <Row>
        <TextFieldFlex label={t('appointments.date')} value={date} onChangeText={setDate} testID="ce-appt-date" />
        <TextFieldFlex label={t('appointments.time')} value={time} onChangeText={setTime} testID="ce-appt-time" />
      </Row>
      <TextField label={t('appointments.transport')} placeholder={t('appointments.transportHint')} value={transport} onChangeText={setTransport} multiline />
      <TextField label={t('appointments.extra')} placeholder={t('profile.listHint')} value={extra} onChangeText={setExtra} />
      {error ? <AppText color={colors.danger} testID="ce-appt-error">{t(error)}</AppText> : null}
      <Button icon="➕" label={t('appointments.add')} onPress={submit} testID="ce-appt-save" />
    </Card>
  );
}

function TextFieldFlex(props: { label: string; value: string; onChangeText: (v: string) => void; testID?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <TextField {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch },
  done: { textDecorationLine: 'line-through', color: colors.textMuted },
});

export function AppointmentsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AppointmentsScreen elderlyId={id} />;
}
