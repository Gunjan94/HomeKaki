import { useState } from 'react';

import { memberName, useSession } from '@/core/session/session-store';
import { can } from '@/core/session/permissions';
import { colors } from '@/core/theme/tokens';
import { AppText, Card, Row, TranslatedText } from '@/core/ui';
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
    <Card testID={`proposal-${p.id}`} tone={pending ? 'warning' : 'default'}>
      <Row>
        <AppText variant="bodyLarge" bold style={{ flex: 1 }}>{summary}</AppText>
        <DecisionPill status={p.status} />
      </Row>
      <AppText variant="caption" muted>{memberName(members, p.proposedBy)}</AppText>
      {p.note ? <TranslatedText text={p.note.text} lang={p.note.lang} variant="body" /> : null}
      <DecisionButtons
        testID={`proposal-${p.id}`}
        canDecide={pending && can(actor.role, 'rest.approve')}
        canWithdraw={pending && p.proposedBy === actor.id}
        onDecide={onDecide}
        onWithdraw={() => cancel(p.id, actor)}
      />
      {error ? <AppText testID={`proposal-${p.id}-error`} color={colors.danger} accessibilityLiveRegion="polite">{error}</AppText> : null}
    </Card>
  );
}
