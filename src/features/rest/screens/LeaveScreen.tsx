import * as ImagePicker from 'expo-image-picker';
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';

import { todayKey } from '@/core/data/clock';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Button, Card, Chip, EmptyState, ListRow, Row, Screen, SectionHeader, TextField } from '@/core/ui';
import { leaveSummary, upcomingLeave } from '../domain/leave';
import { LEAVE_TYPES, type LeaveType } from '../domain/types';
import { LeaveCard } from '../components/LeaveCard';
import { RestNotes } from '../components/RestNotes';
import { useRestFormat } from '../components/use-rest-format';
import { useActor } from '../hooks';
import { useRest } from '../store';

function LeaveForm() {
  const f = useRestFormat();
  const actor = useActor();
  const lang = useCurrentMember()?.language ?? 'en';
  const addLeave = useRest((s) => s.addLeave);
  const [type, setType] = useState<LeaveType>('annual');
  const [from, setFrom] = useState(todayKey());
  const [to, setTo] = useState(todayKey());
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string>();
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  const pickPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };

  const submit = () => {
    const r = addLeave({ type, from: from.trim(), to: to.trim(), note: { text: note, lang }, ...(photoUri ? { photoUri } : {}) }, actor);
    if (r.ok) {
      setMessage({ ok: true, text: f.t('leave.saved') });
      setNote('');
      setPhotoUri(undefined);
    } else {
      setMessage({ ok: false, text: f.t(`leave.errors.${r.error}`) });
    }
  };

  return (
    <Card>
      <AppText bold>{f.t('leave.add')}</AppText>
      <AppText variant="caption" muted>{f.t('leave.type')}</AppText>
      <Row wrap>
        {LEAVE_TYPES.map((lt) => (
          <Chip key={lt} testID={`leave-type-${lt}`} label={f.t(`leave.typeLabels.${lt}`)} selected={type === lt} onPress={() => setType(lt)} />
        ))}
      </Row>
      <TextField testID="leave-from" label={f.t('leave.from')} value={from} onChangeText={setFrom} />
      <TextField testID="leave-to" label={f.t('leave.to')} value={to} onChangeText={setTo} />
      <TextField testID="leave-note" label={f.t('leave.note')} value={note} onChangeText={setNote} multiline />
      {photoUri ? (
        <Row>
          <AppText style={{ flex: 1 }}>{`📎 ${f.t('leave.photoAttached')}`}</AppText>
          <Button compact kind="ghost" label={f.t('leave.removePhoto')} onPress={() => setPhotoUri(undefined)} />
        </Row>
      ) : (
        <Button testID="leave-photo" kind="secondary" icon="📷" label={f.t('leave.photo')} onPress={() => void pickPhoto()} />
      )}
      {message ? <AppText testID="leave-message" bold={!message.ok}>{message.text}</AppText> : null}
      <Button testID="leave-submit" label={f.t('leave.submit')} onPress={submit} />
    </Card>
  );
}

export function LeaveScreen() {
  const f = useRestFormat();
  const actor = useActor();
  const leave = useRest((s) => s.leave);
  const today = todayKey();
  const canAdd = can(actor.role, 'rest.propose') || can(actor.role, 'rest.approve');
  const upcoming = useMemo(() => upcomingLeave(leave, today), [leave, today]);
  const past = useMemo(
    () => leave.filter((l) => !upcoming.includes(l)).sort((a, b) => b.from.localeCompare(a.from)),
    [leave, upcoming],
  );
  const summary = useMemo(() => leaveSummary(leave, Number(today.slice(0, 4))), [leave, today]);

  return (
    <Screen title={f.t('leave.title')} testID="rest-leave">
      <Stack.Screen options={{ title: f.t('leave.title') }} />
      <Card>
        <AppText bold>{f.t('leave.summary')}</AppText>
        {LEAVE_TYPES.map((lt) => (
          <ListRow key={lt} testID={`leave-summary-${lt}`} title={f.t(`leave.typeLabels.${lt}`)}
            right={<AppText bold>{f.t('days', { count: summary[lt] })}</AppText>} />
        ))}
      </Card>

      {canAdd ? <LeaveForm /> : <AppText muted testID="leave-readonly">{f.t('leave.readOnly')}</AppText>}

      <SectionHeader title={f.t('leave.upcoming')} />
      {upcoming.length === 0 ? <EmptyState icon="🧳" message={f.t('leave.none')} /> : upcoming.map((l) => <LeaveCard key={l.id} record={l} />)}
      {past.length > 0 ? (
        <>
          <SectionHeader title={f.t('leave.past')} />
          {past.map((l) => <LeaveCard key={l.id} record={l} />)}
        </>
      ) : null}

      <RestNotes />
    </Screen>
  );
}
