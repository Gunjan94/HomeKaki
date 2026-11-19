import { useState } from 'react';

import { useT } from '@/core/i18n';
import { isLanguageCode } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { AppText, Button, Card, EmptyState, Row, Screen, SpeakButton, TextField } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';
import { noteTextSchema, notesVisibleTo } from '../domain/notes';
import { useSettingsStore } from '../store';

/** O3 — a helper's private notes. Only notes she owns are ever read from the store. */
export function NotesScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const role = useCurrentRole();
  const all = useSettingsStore((s) => s.privateNotes);
  const addNote = useSettingsStore((s) => s.addNote);
  const updateNote = useSettingsStore((s) => s.updateNote);
  const deleteNote = useSettingsStore((s) => s.deleteNote);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  if (!me || !can(role, 'privateNotes.own')) {
    return (
      <Screen title={t('notes.title')} testID="notes-screen">
        <NavTitle title={t('notes.title')} />
        <EmptyState icon="🔒" message={t('notes.notAllowed')} />
      </Screen>
    );
  }

  const notes = notesVisibleTo(all, me.id);

  const save = () => {
    const parsed = noteTextSchema.safeParse(text);
    if (!parsed.success) {
      setError(t(`notes.${parsed.error.issues[0].message}`));
      return;
    }
    const saved = editing ? updateNote(me.id, editing, parsed.data) : addNote(me.id, parsed.data, me.language) !== null;
    if (!saved) {
      setError(t('notes.saveFailed'));
      return;
    }
    setText('');
    setEditing(null);
    setError(undefined);
  };

  const remove = (id: string) => {
    if (!deleteNote(me.id, id) || editing !== id) return;
    setEditing(null);
    setText('');
    setError(undefined);
  };

  return (
    <Screen title={t('notes.title')} testID="notes-screen">
      <NavTitle title={t('notes.title')} />
      <Card tone="success">
        <AppText variant="caption">{t('notes.privacy')}</AppText>
      </Card>
      <Card>
        <TextField testID="note-input" label={editing ? t('notes.edit') : t('notes.new')} value={text} onChangeText={setText}
          placeholder={t('notes.placeholder')} multiline error={error} />
        <Button testID="note-save" label={t('notes.save')} onPress={save} />
        {editing ? (
          <Button kind="ghost" label={t('notes.cancel')} onPress={() => { setEditing(null); setText(''); }} />
        ) : null}
      </Card>
      {notes.length === 0 ? <EmptyState icon="📝" message={t('notes.empty')} /> : null}
      {notes.map((n) => (
        <Card key={n.id} testID={`note-${n.id}`}>
          <Row>
            <AppText variant="bodyLarge" style={{ flex: 1 }}>{n.text}</AppText>
            <SpeakButton text={n.text} language={isLanguageCode(n.lang) ? n.lang : me.language} />
          </Row>
          <AppText variant="caption" muted>{n.updatedAt.slice(0, 10)}</AppText>
          <Row>
            <Button compact kind="secondary" label={t('notes.edit')} testID={`note-edit-${n.id}`}
              onPress={() => { setEditing(n.id); setText(n.text); }} />
            <Button compact kind="ghost" label={t('notes.delete')} testID={`note-delete-${n.id}`} onPress={() => remove(n.id)} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
