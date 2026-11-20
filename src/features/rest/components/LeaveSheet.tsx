import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, Icon, Sheet, TextField } from '@/core/ui';
import { LEAVE_TYPES, type LeaveType } from '../domain/types';
import { useActor } from '../hooks';
import { useRest } from '../store';
import { LEAVE_LOOK, useRestFormat } from './use-rest-format';

export interface LeaveSheetProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function LeaveSheet({ visible, onClose, onSaved }: LeaveSheetProps) {
  const f = useRestFormat();
  const actor = useActor();
  const lang = useCurrentMember()?.language ?? 'en';
  const addLeave = useRest((s) => s.addLeave);
  const [type, setType] = useState<LeaveType>('annual');
  const [from, setFrom] = useState(todayKey());
  const [to, setTo] = useState(todayKey());
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string>();
  const [error, setError] = useState<string>();

  const pickPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };

  const submit = () => {
    const r = addLeave({ type, from: from.trim(), to: to.trim(), note: { text: note, lang }, ...(photoUri ? { photoUri } : {}) }, actor);
    if (!r.ok) {
      setError(f.t(`leave.errors.${r.error}`));
      return;
    }
    setError(undefined);
    setNote('');
    setPhotoUri(undefined);
    onSaved();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={f.t('leave.add')}
      icon="calendar"
      tone="amber"
      testID="leave-sheet"
      footer={<Button testID="leave-submit" size="lg" block icon="check" label={f.t('leave.submit')} onPress={submit} />}
    >
      <View style={styles.group}>
        <AppText variant="subhead" weight="semibold" color={ramp.sand[800]}>{f.t('leave.type')}</AppText>
        <View style={styles.chips}>
          {LEAVE_TYPES.map((lt) => (
            <Chip key={lt} testID={`leave-type-${lt}`} icon={LEAVE_LOOK[lt].icon} label={f.t(`leave.typeLabels.${lt}`)}
              selected={type === lt} onPress={() => setType(lt)} />
          ))}
        </View>
      </View>
      <View style={styles.dates}>
        <View style={styles.flex}><TextField testID="leave-from" label={f.t('leave.from')} value={from} onChangeText={setFrom} /></View>
        <View style={styles.flex}><TextField testID="leave-to" label={f.t('leave.to')} value={to} onChangeText={setTo} /></View>
      </View>
      <TextField testID="leave-note" label={f.t('leave.note')} value={note} onChangeText={setNote} multiline />
      {photoUri ? (
        <View style={styles.photo}>
          <Icon name="image" size={22} color={colors.primary} />
          <AppText variant="subhead" style={styles.flex}>{f.t('leave.photoAttached')}</AppText>
          <Button size="sm" kind="ghost" label={f.t('leave.removePhoto')} onPress={() => setPhotoUri(undefined)} testID="leave-photo-remove" />
        </View>
      ) : (
        <Button testID="leave-photo" kind="secondary" icon="camera" label={f.t('leave.photo')} onPress={() => void pickPhoto()} />
      )}
      {error ? (
        <AppText testID="leave-message" variant="subhead" color={colors.danger} accessibilityLiveRegion="polite">{error}</AppText>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dates: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  photo: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.md, backgroundColor: ramp.teal[50],
  },
});
