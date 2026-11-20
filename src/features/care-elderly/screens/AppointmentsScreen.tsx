import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { now, toDateKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, minTouch, semantic, spacing } from '@/core/theme/tokens';
import {
  AppText, Button, Card, Chip, EmptyState, Icon, IconTile, Screen, SectionHeader, Sheet, StatusPill, TextField, TranslatedText,
} from '@/core/ui';
import type { IconName } from '@/core/ui/icons/paths';
import { checklistProgress, localIso, upcomingAppointments } from '../domain/appointments';
import { parseList } from '../domain/schemas';
import { APPOINTMENT_PLACES, type Appointment, type AppointmentPlace } from '../domain/types';
import { formatDateTime } from '../format';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

export const PLACE_ICONS: Record<AppointmentPlace, IconName> = { polyclinic: 'medical', hospital: 'building', gp: 'user' };

/** ME6 — polyclinic / hospital / GP visits with transport note and a "bring" checklist. */
export function AppointmentsScreen({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const all = useCareElderly((s) => s.appointments);
  const [adding, setAdding] = useState(false);
  const upcoming = upcomingAppointments(all, elderlyId, now());
  const canConfigure = can(role, 'care.configure');
  return (
    <Screen
      title={t('appointments.title')}
      subtitle={profile?.name}
      back
      testID="ce-appointments"
      footer={canConfigure ? (
        <Button block size="lg" icon="plus" label={t('appointments.add')} onPress={() => setAdding(true)} testID="ce-add-appt-open" />
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('appointments.title') }} />
      {upcoming.length === 0 ? <EmptyState icon="calendar" tone="sky" message={t('appointments.none')} testID="ce-appt-empty" /> : null}
      {upcoming.map((a) => <AppointmentCard key={a.id} appt={a} />)}
      {canConfigure ? <AddAppointmentSheet elderlyId={elderlyId} visible={adding} onClose={() => setAdding(false)} /> : null}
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
      <View style={styles.head}>
        <IconTile name={PLACE_ICONS[appt.place]} tone="sky" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="headline">{appt.clinicName}</AppText>
          <AppText variant="subhead" muted>{formatDateTime(appt.at, i18n.language)}</AppText>
        </View>
        <StatusPill tone="info" label={t(`appointments.places.${appt.place}`)} />
      </View>
      {appt.transport ? (
        <View style={styles.line}>
          <Icon name="pin" size={18} color={colors.textMuted} />
          <TranslatedText variant="body" text={appt.transport} lang={appt.lang} />
        </View>
      ) : null}
      <SectionHeader
        title={t('appointments.bring')}
        right={<StatusPill tone={progress.done === progress.total ? 'success' : 'neutral'} label={`${progress.done}/${progress.total}`} />}
      />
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
            <View style={[styles.box, item.done && styles.boxDone]}>
              {item.done ? <Icon name="check" size={16} color={colors.surface} strokeWidth={3} /> : null}
            </View>
            <AppText variant="bodyLarge" style={item.done ? styles.done : undefined}>{label}</AppText>
          </Pressable>
        );
      })}
      <View style={styles.actions}>
        {canLog ? (
          <Button size="sm" kind="success" icon="check" label={t('appointments.attended')} onPress={() => markAttended(appt.id)} testID={`ce-attended-${appt.id}`} />
        ) : null}
        {can(role, 'care.configure') ? (
          <Button size="sm" kind="ghost" icon="trash" label={t('common:actions.delete')} onPress={() => removeAppointment(appt.id)} testID={`ce-appt-delete-${appt.id}`} />
        ) : null}
      </View>
    </Card>
  );
}

function AddAppointmentSheet({ elderlyId, visible, onClose }: { elderlyId: string; visible: boolean; onClose: () => void }) {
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
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('appointments.add')}
      icon="calendar"
      tone="sky"
      testID="ce-add-appt"
      footer={<Button block size="lg" label={t('appointments.add')} onPress={submit} testID="ce-appt-save" />}
    >
      <View style={styles.chips}>
        {APPOINTMENT_PLACES.map((p) => (
          <Chip key={p} icon={PLACE_ICONS[p]} label={t(`appointments.places.${p}`)} selected={place === p} onPress={() => setPlace(p)} testID={`ce-place-${p}`} />
        ))}
      </View>
      <TextField label={t('appointments.clinic')} value={clinicName} onChangeText={setClinicName} testID="ce-appt-clinic" />
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <TextField label={t('appointments.date')} value={date} onChangeText={setDate} testID="ce-appt-date" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label={t('appointments.time')} value={time} onChangeText={setTime} testID="ce-appt-time" />
        </View>
      </View>
      <TextField label={t('appointments.transport')} placeholder={t('appointments.transportHint')} value={transport} onChangeText={setTransport} multiline />
      <TextField label={t('appointments.extra')} placeholder={t('profile.listHint')} value={extra} onChangeText={setExtra} />
      {error ? <AppText color={colors.danger} testID="ce-appt-error">{t(error)}</AppText> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch },
  box: {
    width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  boxDone: { backgroundColor: semantic.success.fill, borderColor: semantic.success.fill },
  done: { textDecorationLine: 'line-through', color: colors.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm },
});

export function AppointmentsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AppointmentsScreen elderlyId={id} />;
}
