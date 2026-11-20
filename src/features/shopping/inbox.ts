import { router } from 'expo-router';
import { useMemo } from 'react';

import { useT } from '@/core/i18n';
import type { InboxItem } from '@/core/inbox/types';
import { can, isFamilyRole } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { formatMoney } from '@/core/ui';
import { awaitingAnswer } from './domain/items';
import { pendingSpends } from './domain/petty-cash';
import { useShopping } from './store';
import { useWallet } from './wallet-store';

/** Family Home "Needs you": substitution questions, spends to approve and top-up requests. */
export function useInboxItems(): readonly InboxItem[] {
  const { t } = useT('shopping');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const items = useShopping((s) => s.items);
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const fulfil = useWallet((s) => s.fulfilRequest);
  const decline = useWallet((s) => s.declineRequest);
  const meId = me?.id ?? '';

  return useMemo(() => {
    const out: InboxItem[] = [];
    if (isFamilyRole(role)) {
      for (const i of awaitingAnswer(items)) {
        const sub = i.substitution!;
        const href = `/shopping/item?id=${i.id}`;
        out.push({
          id: `shopping.subst.${i.id}`, source: 'shopping', kind: 'substitution', urgency: 'high',
          // The question is the helper's own words; NeedsYouCard translates it with authorLang.
          title: sub.question.text, authorLang: sub.question.lang,
          createdAt: sub.askedAt, persona: sub.askedBy, href, icon: 'cart', tone: 'warning',
          actions: [{ id: 'answer', labelKey: 'inbox.answer', ns: 'shopping', kind: 'primary', onPress: () => router.push(href as never) }],
        });
      }
    }
    if (can(role, 'pettyCash.approve')) {
      const pending = [...pendingSpends(spends)].sort((a, b) => b.at.localeCompare(a.at));
      if (pending.length > 0) {
        const total = pending.reduce((sum, s) => sum + s.amountCents, 0);
        const open = () => router.push('/shopping/money' as never);
        out.push({
          id: 'shopping.spends', source: 'shopping', kind: 'approval', urgency: 'normal',
          title: t('inbox.spendsTitle', { count: pending.length, amount: formatMoney(total) }),
          body: t('inbox.spendsBody', { name: memberName(members, pending[0].spentBy) }),
          createdAt: pending[0].at, persona: pending[0].spentBy, href: '/shopping/money', icon: 'receipt', tone: 'teal',
          actions: [{ id: 'review', labelKey: 'inbox.review', ns: 'shopping', kind: 'primary', onPress: open }],
        });
      }
    }
    if (can(role, 'pettyCash.topUp')) {
      for (const r of topUps.filter((x) => x.status === 'requested')) {
        out.push({
          id: `shopping.topUp.${r.id}`, source: 'shopping', kind: 'request', urgency: 'normal',
          title: t('inbox.topUpTitle', { amount: formatMoney(r.amountCents) }),
          body: r.reason ? `“${r.reason.text}”` : t('inbox.spendsBody', { name: memberName(members, r.requestedBy) }),
          createdAt: r.requestedAt ?? r.at, persona: r.requestedBy, href: '/shopping/money', icon: 'wallet', tone: 'coral',
          actions: [
            { id: 'decline', labelKey: 'money.decline', ns: 'shopping', kind: 'ghost', onPress: () => decline(r.id, meId) },
            { id: 'give', labelKey: 'money.fulfil', ns: 'shopping', kind: 'primary', icon: 'plus', onPress: () => fulfil(r.id, meId) },
          ],
        });
      }
    }
    return out;
  }, [role, items, spends, topUps, members, meId, t, fulfil, decline]);
}
