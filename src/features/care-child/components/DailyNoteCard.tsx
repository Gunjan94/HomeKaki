import { Image, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { useSession } from '@/core/session/session-store';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Button, Card, EmptyState, SectionHeader, TranslatedText } from '@/core/ui';
import { canSendDailyNote } from '../domain/daily-notes';
import type { Child } from '../domain/profile';
import { hhmm } from '../domain/time';
import { REPORT_TO_PARENTS, useCareChild } from '../store';
import { useActor } from './use-actor';

/** MC9 — the latest daily notes (translated for the reader) and, for the helper, the way to write one. */
export function DailyNoteCard({ child, limit, onWrite }: { child: Child; limit: number; onWrite: () => void }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const members = useSession((s) => s.members);
  const notes = useCareChild(useShallow((s) => s.dailyNotes.filter((n) => n.childId === child.id).slice(0, limit)));
  const enabled = canSendDailyNote(child);
  const canWrite = enabled && can(actor.role, REPORT_TO_PARENTS);
  const today = todayKey();

  return (
    <View style={styles.section} testID="cc-notes">
      <SectionHeader title={t('notes.section')} icon="note" />
      {!enabled ? <AppText variant="subhead" muted testID="cc-notes-off">{t('notes.off', { name: child.name })}</AppText> : null}
      {notes.length === 0 && enabled ? (
        <Card padded={false}><EmptyState icon="note" tone="amber" message={t('notes.empty')} /></Card>
      ) : null}
      {notes.map((n) => {
        const author = members.find((m) => m.id === n.by);
        const time = hhmm(new Date(n.at));
        return (
          <Card key={n.id} style={styles.note} testID={`cc-note-${n.id}`}>
            <Avatar name={author?.displayName ?? '?'} role={author?.role} size={32} />
            <View style={styles.body}>
              {n.text ? <TranslatedText text={n.text} lang={n.lang} variant="body" /> : null}
              {n.photoUri ? <Image source={{ uri: n.photoUri }} style={styles.photo} accessibilityLabel={t('notes.photo')} /> : null}
              <AppText variant="caption" muted tabular>{n.dateKey === today ? time : `${n.dateKey} · ${time}`}</AppText>
            </View>
          </Card>
        );
      })}
      {canWrite ? (
        <JourneyTarget id="child.note.write" radius={radius.md}>
          <Button kind="secondary" block icon="pencil" label={t('notes.write')} onPress={onWrite} testID="cc-note-open" />
        </JourneyTarget>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  note: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  body: { flex: 1, gap: spacing.xs },
  photo: { width: '100%', height: 160, borderRadius: radius.sm },
});
