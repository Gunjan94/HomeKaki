import { useMemo } from 'react';

import { useT } from '@/core/i18n';
import type { InboxAction, InboxItem } from '@/core/inbox/types';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import type { Role } from '@/core/session/types';
import { formatSGD } from '@/features/shopping/domain/petty-cash';
import { REQUEST_LOOK } from './components/icons';
import { availableResolutions } from './domain/requests';
import type { HelperRequest, RequestKind } from './domain/types';
import { useTasks } from './store';

const NONE: readonly InboxItem[] = [];
const HIGH: ReadonlySet<RequestKind> = new Set(['needMoney', 'applianceBroken']);

interface BuildArgs {
  readonly requests: readonly HelperRequest[];
  readonly role: Role;
  readonly memberId: string | undefined;
  readonly kindLabel: (kind: RequestKind) => string;
}

/** Open helper requests (C2) as "Needs you" cards: one-tap conversion first, "Mark done" second. */
export function buildRequestInbox({ requests, role, memberId, kindLabel }: BuildArgs): readonly InboxItem[] {
  if (!memberId || !can(role, 'requests.resolve')) return NONE;
  return requests
    .filter((r) => r.status !== 'done')
    .map((r): InboxItem => {
      const first = availableResolutions(r)[0];
      const actions: InboxAction[] = [];
      if (first) {
        actions.push({
          id: first,
          labelKey: `requests.to.${first}`,
          ns: 'tasks',
          kind: 'primary',
          onPress: () => void useTasks.getState().resolveRequest(r.id, first, memberId),
        });
      }
      actions.push({
        id: 'done',
        labelKey: 'requests.markDone',
        ns: 'tasks',
        kind: first ? 'ghost' : 'primary',
        icon: 'check',
        onPress: () => void useTasks.getState().setRequestStatus(r.id, 'done', memberId),
      });
      return {
        id: `tasks:request:${r.id}`,
        source: 'tasks',
        kind: 'request',
        urgency: HIGH.has(r.kind) ? 'high' : 'normal',
        title: r.text,
        body: [kindLabel(r.kind), r.amountCents !== undefined ? formatSGD(r.amountCents) : ''].filter(Boolean).join(' · '),
        authorLang: r.lang,
        createdAt: r.createdAt,
        persona: r.createdBy,
        actions,
        href: '/tasks/requests',
        icon: REQUEST_LOOK[r.kind].icon,
        tone: REQUEST_LOOK[r.kind].tone,
      };
    });
}

/** "Needs you" items from this feature for the family Home inbox. */
export function useInboxItems(): readonly InboxItem[] {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const requests = useTasks((s) => s.requests);
  const role = me?.role ?? 'viewer';
  const memberId = me?.id;
  return useMemo(
    () => buildRequestInbox({ requests, role, memberId, kindLabel: (k) => t(`requests.kinds.${k}`) }),
    [requests, role, memberId, t],
  );
}
