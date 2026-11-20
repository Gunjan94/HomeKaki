import { router } from 'expo-router';
import { useMemo } from 'react';

import { openAlertsFor, useAlerts, type FamilyAlert } from '@/core/alerts/store';
import type { InboxItem } from '@/core/inbox/types';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import type { IconName } from '@/core/ui/icons/paths';

const NONE: readonly InboxItem[] = [];

export function alertIcon(a: FamilyAlert): IconName {
  if (a.href?.endsWith('/medicines')) return 'pill';
  if (a.href?.endsWith('/readings')) return 'pulse';
  return a.severity === 'urgent' ? 'siren' : 'alert';
}

/** Open elderly-care alerts (missed dose, reading out of range, incident, needs help) for the family Home inbox. */
export function useInboxItems(): readonly InboxItem[] {
  const me = useCurrentMember();
  const role = useCurrentRole();
  const alerts = useAlerts((s) => s.alerts);
  const acknowledge = useAlerts((s) => s.acknowledge);

  return useMemo(() => {
    if (!me || role === 'helper' || role === 'viewer') return NONE;
    const open = openAlertsFor(alerts, me.id, role).filter((a) => a.source === 'careElderly');
    if (open.length === 0) return NONE;
    return open.map((a): InboxItem => {
      const done = () => acknowledge(a.id, me.id);
      return {
        id: `careElderly:alert:${a.id}`,
        source: 'careElderly',
        kind: 'alert',
        urgency: a.severity === 'urgent' ? 'urgent' : 'high',
        title: a.title,
        body: a.body,
        authorLang: a.titleLang,
        createdAt: a.createdAt,
        persona: a.fromMemberId,
        href: a.href,
        icon: alertIcon(a),
        tone: 'danger',
        actions: [
          ...(a.href
            ? [{
              id: 'open', labelKey: 'ui.open', kind: 'primary' as const, icon: 'arrow-r' as const,
              onPress: () => {
                done();
                router.push(a.href as never);
              },
            }]
            : []),
          { id: 'ack', labelKey: 'inbox.gotIt', ns: 'careElderly', kind: 'ghost', onPress: done },
        ],
      };
    });
  }, [me, role, alerts, acknowledge]);
}
