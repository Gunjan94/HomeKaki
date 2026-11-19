import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useSession } from '@/core/session/session-store';
import { radius } from '@/core/theme/tokens';
import { AppText, Button, Card, Row, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { canSendDailyNote } from '../domain/daily-notes';
import type { Child } from '../domain/profile';
import { hhmm } from '../domain/time';
import { REPORT_TO_PARENTS, useCareChild } from '../store';
import { Message, resultMessage } from './form';
import { useActor } from './use-actor';

const RECENT = 5;

/** MC9 — daily note / photo to parents; parents can switch it off per child. */
export function DailyNoteCard({ child, lang }: { child: Child; lang: string }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const members = useSession((s) => s.members);
  const { notes, send, setEnabled } = useCareChild(useShallow((s) => ({
    notes: s.dailyNotes, send: s.sendDailyNote, setEnabled: s.setDailyNotesEnabled,
  })));
  const [text, setText] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [msg, setMsg] = useState<{ text: string | null; tone: 'info' | 'error' }>({ text: null, tone: 'info' });
  const enabled = canSendDailyNote(child);
  const recent = notes.filter((n) => n.childId === child.id).slice(0, RECENT);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };

  const submit = () => {
    const r = send(child.id, { text, lang, ...(photoUri ? { photoUri } : {}) }, actor);
    setMsg(r.ok ? { text: t('notes.sent'), tone: 'info' } : { text: resultMessage(t, r), tone: 'error' });
    if (r.ok) { setText(''); setPhotoUri(undefined); }
  };

  return (
    <Card testID="cc-notes">
      <SectionHeader title={t('notes.title')}
        right={can(actor.role, 'care.configure') ? (
          <Button compact kind={enabled ? 'success' : 'secondary'} label={enabled ? t('notes.toggleOn') : t('notes.toggleOff')}
            onPress={() => setEnabled(child.id, !enabled, actor)} testID="cc-notes-toggle" />
        ) : undefined} />
      {!enabled ? <AppText muted testID="cc-notes-off">{t('notes.off', { name: child.name })}</AppText> : null}
      {enabled && can(actor.role, REPORT_TO_PARENTS) ? (
        <>
          <TextField label={t('notes.title')} placeholder={t('notes.placeholder')} value={text} onChangeText={setText} multiline testID="cc-note-text" />
          {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} accessibilityLabel={t('notes.photo')} /> : null}
          <Row wrap>
            {photoUri
              ? <Button compact kind="ghost" label={t('notes.removePhoto')} onPress={() => setPhotoUri(undefined)} />
              : <Button compact kind="ghost" icon="📷" label={t('notes.addPhoto')} onPress={() => void pick()} />}
            <Button label={t('notes.send')} onPress={submit} testID="cc-note-send" />
          </Row>
          <Message text={msg.text} tone={msg.tone} />
        </>
      ) : null}
      {recent.length ? <AppText variant="caption" muted>{t('notes.recent')}</AppText> : null}
      {recent.map((n) => (
        <Card key={n.id} tone="muted">
          <AppText variant="caption" muted>{n.dateKey} {hhmm(new Date(n.at))} · {memberName(members, n.by)}</AppText>
          {n.text ? <TranslatedText text={n.text} lang={n.lang} /> : null}
          {n.photoUri ? <Image source={{ uri: n.photoUri }} style={styles.photo} accessibilityLabel={t('notes.photo')} /> : null}
        </Card>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({ photo: { width: '100%', height: 180, borderRadius: radius.md } });
