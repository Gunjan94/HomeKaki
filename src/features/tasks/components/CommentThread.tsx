import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Button, Card, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { useTasks } from '../store';
import { hhmm } from './format';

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
    <View style={styles.wrap} testID="comment-thread">
      <SectionHeader title={t('comments.title')} icon="ask" count={comments.length || undefined} />
      <Card style={styles.card}>
        {comments.length === 0 ? <AppText variant="subhead" muted>{t('comments.empty')}</AppText> : null}
        {comments.map((c) => {
          const author = members.find((m) => m.id === c.by);
          return (
            <View key={c.id} style={styles.comment} testID={`comment-${c.id}`}>
              <Avatar name={memberName(members, c.by)} role={author?.role} size={32} />
              <View style={styles.flex}>
                <AppText variant="caption" muted>
                  <AppText variant="caption" weight="semibold">{memberName(members, c.by)}</AppText>
                  {' · '}
                  <AppText variant="caption" muted tabular>{hhmm(new Date(c.at))}</AppText>
                </AppText>
                <TranslatedText text={c.text} lang={c.lang} variant="body" />
              </View>
            </View>
          );
        })}
        {canWrite ? (
          <View style={styles.compose}>
            <TextField label={t('comments.placeholder')} value={text} onChangeText={setText} multiline testID="comment-input" />
            {error ? <AppText variant="caption" color={colors.danger}>{t(`errors.${error}`)}</AppText> : null}
            <Button size="sm" kind="secondary" icon="send" label={t('comments.send')} onPress={send} testID="comment-send" style={styles.send} />
          </View>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  card: { gap: spacing.lg },
  comment: { flexDirection: 'row', gap: 10 },
  compose: { gap: spacing.sm },
  send: { alignSelf: 'flex-end' },
  flex: { flex: 1 },
});
