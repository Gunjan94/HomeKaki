import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { can } from '@/core/session/permissions';
import { memberName, useSession } from '@/core/session/session-store';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Card, IconTile, TranslatedText } from '@/core/ui';
import { daysInclusive } from '../domain/dates';
import type { LeaveRecord } from '../domain/types';
import { useActor } from '../hooks';
import { useRest } from '../store';
import { DecisionButtons } from './DecisionButtons';
import { DecisionPill } from './DecisionPill';
import { LEAVE_LOOK, useRestFormat } from './use-rest-format';

export function LeaveCard({ record: l }: { record: LeaveRecord }) {
  const f = useRestFormat();
  const actor = useActor();
  const members = useSession((s) => s.members);
  const decide = useRest((s) => s.decideLeave);
  const cancel = useRest((s) => s.cancelLeave);
  const pending = l.status === 'pending';
  const employer = can(actor.role, 'rest.approve');
  const look = LEAVE_LOOK[l.type];
  return (
    <Card testID={`leave-${l.id}`} style={styles.card}>
      <View style={styles.top}>
        <IconTile name={look.icon} tone={look.tone} />
        <View style={styles.text}>
          <AppText variant="headline">{f.t(`leave.typeLabels.${l.type}`)}</AppText>
          <AppText variant="subhead" muted tabular>{`${f.range(l.from, l.to)} · ${f.t('days', { count: daysInclusive(l.from, l.to) })}`}</AppText>
          <AppText variant="caption" muted>{memberName(members, l.createdBy)}</AppText>
          {l.note ? <TranslatedText text={l.note.text} lang={l.note.lang} variant="callout" style={styles.note} /> : null}
          {l.photoUri ? (
            <Image source={{ uri: l.photoUri }} style={styles.photo} contentFit="cover" accessibilityLabel={f.t('leave.photoAttached')} />
          ) : null}
        </View>
        <DecisionPill status={l.status} />
      </View>
      <DecisionButtons
        testID={`leave-${l.id}`}
        canDecide={pending && employer}
        canWithdraw={(pending && l.createdBy === actor.id) || (employer && l.status === 'approved')}
        onDecide={(d) => decide(l.id, d, actor)}
        onWithdraw={() => cancel(l.id, actor)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  text: { flex: 1, minWidth: 0, gap: 2 },
  note: { marginTop: spacing.xs },
  photo: { width: 120, height: 90, borderRadius: radius.sm, marginTop: spacing.sm },
});
