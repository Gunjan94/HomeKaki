import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { radius, spacing } from '@/core/theme/tokens';
import { Button, Chip, Sheet, TextField, useToast } from '@/core/ui';
import type { Child } from '../domain/profile';
import { useCareChild } from '../store';
import { Message, resultMessage } from './form';
import { useActor } from './use-actor';

export const NOTE_TOPICS = ['meals', 'homework', 'sleep', 'mood'] as const;
type Topic = (typeof NOTE_TOPICS)[number];

/** Appends "Homework: " on its own line so the helper can write short notes topic by topic. */
export function withTopic(text: string, label: string): string {
  const base = text.trimEnd();
  return `${base}${base ? '\n' : ''}${label}: `;
}

/** MC9 — the helper's short daily note (and optional photo) to the parents, in her own language. */
export function DailyNoteSheet({ child, lang, visible, onClose }: { child: Child; lang: string; visible: boolean; onClose: () => void }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const send = useCareChild((s) => s.sendDailyNote);
  const toast = useToast();
  const [text, setText] = useState('');
  const [topics, setTopics] = useState<readonly Topic[]>([]);
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };
  const addTopic = (topic: Topic) => {
    if (topics.includes(topic)) return;
    setTopics([...topics, topic]);
    setText(withTopic(text, t(`notes.topics.${topic}`)));
  };
  const reset = () => {
    setText('');
    setTopics([]);
    setPhotoUri(undefined);
    setError(null);
  };
  const submit = () => {
    const r = send(child.id, { text, lang, ...(photoUri ? { photoUri } : {}) }, actor);
    if (!r.ok) {
      setError(resultMessage(t, r));
      return;
    }
    toast.show({ message: t('notes.sent'), icon: 'send' });
    reset();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('notes.sheetTitle', { name: child.name })}
      subtitle={t('notes.forParents')}
      icon="note"
      tone="amber"
      testID="cc-note-sheet"
      footer={(
        <JourneyTarget id="child.note.send" radius={radius.md}>
          <Button size="lg" block icon="send" label={t('notes.send')} onPress={submit} testID="cc-note-send" />
        </JourneyTarget>
      )}
    >
      <TextField label={t('notes.title')} placeholder={t('notes.placeholder')} value={text} onChangeText={setText} multiline testID="cc-note-text" />
      <View style={styles.chips}>
        {NOTE_TOPICS.map((k) => (
          <Chip key={k} label={t(`notes.topics.${k}`)} selected={topics.includes(k)} onPress={() => addTopic(k)} testID={`cc-note-topic-${k}`} />
        ))}
      </View>
      {photoUri ? (
        <View style={styles.photoWrap}>
          <Image source={{ uri: photoUri }} style={styles.photo} accessibilityLabel={t('notes.photo')} />
          <Button size="sm" kind="ghost" icon="trash" label={t('notes.removePhoto')} onPress={() => setPhotoUri(undefined)} testID="cc-note-photo-remove" />
        </View>
      ) : (
        <Button kind="ghost" icon="camera" label={t('notes.addPhoto')} onPress={() => void pick()} testID="cc-note-photo" />
      )}
      <Message text={error} tone="error" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoWrap: { gap: spacing.sm, alignItems: 'flex-start' },
  photo: { width: '100%', height: 180, borderRadius: radius.md },
});
