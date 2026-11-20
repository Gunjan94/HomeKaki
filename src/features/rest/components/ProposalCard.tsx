import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { can } from '@/core/session/permissions';
import { memberName, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Card, IconTile, TranslatedText } from '@/core/ui';
import type { Decision, RestProposal } from '../domain/types';
import { useActor } from '../hooks';
import { useRest } from '../store';
import { DecisionButtons } from './DecisionButtons';
import { DecisionPill } from './DecisionPill';
import { useRestFormat } from './use-rest-format';

export function ProposalCard({ proposal: p }: { proposal: RestProposal }) {
  const f = useRestFormat();
  const actor = useActor();
  const members = useSession((s) => s.members);
  const decide = useRest((s) => s.decideProposal);
  const cancel = useRest((s) => s.cancelProposal);
  const [error, setError] = useState<string>();
  const onDecide = (d: Decision) => {
    const r = decide(p.id, d, actor);
    setError(r.ok ? undefined : f.t(`propose.errors.${r.error}`));
  };
  const pending = p.status === 'pending';
  const summary = p.swapTo
    ? f.t('propose.swapSummary', { from: f.date(p.date), to: f.date(p.swapTo) })
    : f.t('propose.planSummary', { date: f.date(p.date) });
  return (
    <Card testID={`proposal-${p.id}`} style={styles.card}>
      <View style={styles.top}>
        <IconTile name={p.swapTo ? 'swap' : 'rest'} tone="plum" />
        <View style={styles.text}>
          <AppText variant="headline">{summary}</AppText>
          <AppText variant="subhead" muted>{memberName(members, p.proposedBy)}</AppText>
          {p.note ? <TranslatedText text={p.note.text} lang={p.note.lang} variant="callout" style={styles.note} /> : null}
        </View>
        <DecisionPill status={p.status} />
      </View>
      <DecisionButtons
        testID={`proposal-${p.id}`}
        canDecide={pending && can(actor.role, 'rest.approve')}
        canWithdraw={pending && p.proposedBy === actor.id}
        onDecide={onDecide}
        onWithdraw={() => cancel(p.id, actor)}
        approveTarget="rest.approve"
      />
      {error ? (
        <AppText testID={`proposal-${p.id}-error`} variant="subhead" color={colors.danger} accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  text: { flex: 1, minWidth: 0, gap: 2 },
  note: { marginTop: spacing.xs },
  error: { marginLeft: 56 },
});
