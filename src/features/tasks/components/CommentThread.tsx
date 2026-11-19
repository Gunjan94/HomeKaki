import { useState } from 'react';
import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { useTasks } from '../store';

/** B8 — per-task thread; each comment keeps its language and is shown translated. */
export function CommentThread({ taskId }: { readonly taskId: string }) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const all = useTasks((s) => s.comments);
  const comments = all.filter((c) => c.taskId === taskId);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const canWrite = !!me && (can(me.role, 'tasks.complete') || can(me.role, 'tasks.create'));
  const send = () => {
    if (!me) return;
    const res = useTasks.getState().addComment(taskId, me.id, text, me.language);
    if (res.ok) {
      setText('');
      setError(null);
    } else setError(res.error);
  };
  return (
    <View style={{ gap: spacing.sm }} testID="comment-thread">
      <SectionHeader title={t('comments.title')} />
      {comments.map((c) => (
        <Card key={c.id} tone={c.by === me?.id ? 'muted' : 'default'} testID={`comment-${c.id}`}>
          <AppText variant="caption" muted>{memberName(members, c.by)}</AppText>
          <TranslatedText text={c.text} lang={c.lang} variant="body" />
        </Card>
      ))}
      {comments.length === 0 ? <AppText muted>{t('comments.empty')}</AppText> : null}
      {canWrite ? (
        <>
          <TextField label={t('comments.placeholder')} value={text} onChangeText={setText} multiline testID="comment-input" />
          {error ? <AppText variant="caption" color={colors.danger}>{t(`errors.${error}`)}</AppText> : null}
          <Button compact label={t('comments.send')} onPress={send} testID="comment-send" />
        </>
      ) : null}
    </View>
  );
}
