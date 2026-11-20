import { useMemo } from 'react';

import type { InboxItem } from '@/core/inbox/types';
import { can } from '@/core/session/permissions';
import { daysInclusive } from './domain/dates';
import { useRestFormat } from './components/use-rest-format';
import { useActor } from './hooks';
import { useRest } from './store';

const NONE: readonly InboxItem[] = [];
const quote = (text?: string) => (text?.trim() ? `“${text.trim()}”` : undefined);

/** Pending rest-day proposals and leave requests, for the people who can approve them. */
export function useInboxItems(): readonly InboxItem[] {
  const f = useRestFormat();
  const actor = useActor();
  const proposals = useRest((s) => s.proposals);
  const leave = useRest((s) => s.leave);
  const decideProposal = useRest((s) => s.decideProposal);
  const decideLeave = useRest((s) => s.decideLeave);
  const approver = can(actor.role, 'rest.approve');

  return useMemo(() => {
    if (!approver) return NONE;
    const fromProposals = proposals.filter((p) => p.status === 'pending').map<InboxItem>((p) => ({
      id: `rest-${p.id}`,
      source: 'rest',
      kind: 'restProposal',
      urgency: 'normal',
      title: p.swapTo
        ? f.t('inbox.swap', { from: f.date(p.date), to: f.date(p.swapTo) })
        : f.t('inbox.extra', { date: f.date(p.date) }),
      body: quote(p.note?.text),
      createdAt: p.createdAt,
      persona: p.proposedBy,
      href: '/rest',
      actions: [
        { id: 'approve', labelKey: 'decision.approve', ns: 'rest', kind: 'primary', icon: 'check', onPress: () => decideProposal(p.id, 'approved', actor) },
        { id: 'decline', labelKey: 'decision.decline', ns: 'rest', kind: 'ghost', onPress: () => decideProposal(p.id, 'declined', actor) },
      ],
    }));
    const fromLeave = leave.filter((l) => l.status === 'pending').map<InboxItem>((l) => ({
      id: `rest-${l.id}`,
      source: 'rest',
      kind: 'restProposal',
      urgency: 'normal',
      icon: 'calendar',
      tone: 'amber',
      title: f.t('inbox.leave', {
        type: f.t(`leave.typeLabels.${l.type}`), range: f.range(l.from, l.to), days: f.t('days', { count: daysInclusive(l.from, l.to) }),
      }),
      body: quote(l.note?.text),
      createdAt: l.createdAt,
      persona: l.createdBy,
      href: '/rest/leave',
      actions: [
        { id: 'approve', labelKey: 'decision.approve', ns: 'rest', kind: 'primary', icon: 'check', onPress: () => decideLeave(l.id, 'approved', actor) },
        { id: 'decline', labelKey: 'decision.decline', ns: 'rest', kind: 'ghost', onPress: () => decideLeave(l.id, 'declined', actor) },
      ],
    }));
    return [...fromProposals, ...fromLeave];
  }, [approver, proposals, leave, f, actor, decideProposal, decideLeave]);
}
