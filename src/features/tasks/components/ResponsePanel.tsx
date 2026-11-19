import { useState } from 'react';
import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Row, TextField } from '@/core/ui';
import type { Completion, ResponseStatus, Task } from '../domain/types';
import { useTasks } from '../store';
import { PhotoField } from './PhotoField';

type Mode = Exclude<ResponseStatus, 'done'> | null;

/** B6/B7 — the helper's four responses; proof photo when the task asks for it. */
export function ResponsePanel({ task, dateKey, completion }: { readonly task: Task; readonly dateKey: string; readonly completion?: Completion }) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState('');
  const [proofUri, setProofUri] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;

  const send = (status: ResponseStatus) => {
    const detail = text.trim() || undefined;
    const res = useTasks.getState().respond(task.id, dateKey, me.id, {
      status,
      proofUri,
      reasonLang: me.language,
      ...(status === 'needItem' ? { itemName: detail } : { reason: detail }),
    });
    if (res.ok) {
      setMode(null);
      setText('');
      setError(null);
    } else setError(res.error);
  };

  if (completion) {
    return (
      <Button kind="ghost" label={t('respond.undo')} onPress={() => useTasks.getState().undoResponse(task.id, dateKey)} testID="respond-undo" />
    );
  }

  return (
    <Card testID="response-panel">
      {task.proofRequired ? <PhotoField label={t('respond.proof')} uri={proofUri} onChange={setProofUri} testID="proof-photo" cameraOnly /> : null}
      <Button kind="success" icon="✓" label={t('respond.done')} onPress={() => send('done')} disabled={task.proofRequired && !proofUri} testID="respond-done" />
      <Row wrap>
        {(['cantDo', 'needHelp', 'needItem'] as const).map((m) => (
          <Button key={m} compact kind={mode === m ? 'primary' : 'secondary'} label={t(`respond.${m}`)} onPress={() => setMode(mode === m ? null : m)} testID={`respond-${m}`} />
        ))}
      </Row>
      {mode ? (
        <View style={{ gap: spacing.sm }}>
          <TextField label={t(`respond.${mode}Prompt`)} value={text} onChangeText={setText} testID="respond-text" />
          <Button label={t('respond.send')} onPress={() => send(mode)} testID="respond-send" />
        </View>
      ) : null}
      {error ? <AppText color={colors.danger} testID="respond-error">{t(`errors.${error}`)}</AppText> : null}
    </Card>
  );
}
