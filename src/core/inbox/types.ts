import type { Namespace } from '@/core/i18n/resources';
import type { Tone } from '@/core/theme/tokens';
import type { IconName } from '@/core/ui/icons/paths';

/**
 * One item in the family Home "Needs you" list. Each feature contributes items from `features/<f>/inbox.ts`
 * (`useInboxItems()`), the same way `today.ts` feeds the helper's Today.
 */
export type InboxKind = 'approval' | 'request' | 'alert' | 'substitution' | 'restProposal';
export type InboxUrgency = 'urgent' | 'high' | 'normal' | 'low';
export type InboxSource = 'tasks' | 'shopping' | 'careElderly' | 'careChild' | 'carePet' | 'rest';

export interface InboxAction {
  readonly id: string;
  /** i18n key, resolved in `ns` (default 'common'). */
  readonly labelKey: string;
  readonly ns?: Namespace;
  /** primary = the one obvious action; ghost = secondary; danger = destructive. */
  readonly kind?: 'primary' | 'ghost' | 'danger';
  readonly icon?: IconName;
  readonly onPress: () => void;
}

export interface InboxItem {
  readonly id: string;
  readonly source: InboxSource;
  readonly kind: InboxKind;
  readonly urgency: InboxUrgency;
  /** Already-localised text, or user-written text in `authorLang`. */
  readonly title: string;
  readonly body?: string;
  /** Language of the user-written title/body; enables "Translated from … · See original". */
  readonly authorLang?: string;
  /** ISO timestamp. */
  readonly createdAt: string;
  /** Member id of the person who raised it (e.g. the helper). */
  readonly persona?: string;
  readonly actions: readonly InboxAction[];
  /** Route opened when the card itself is tapped. */
  readonly href?: string;
  readonly icon?: IconName;
  readonly tone?: Tone;
}

export const URGENCY_RANK: Readonly<Record<InboxUrgency, number>> = { urgent: 0, high: 1, normal: 2, low: 3 };

export const KIND_STYLE: Readonly<Record<InboxKind, { icon: IconName; tone: Tone }>> = {
  approval: { icon: 'wallet', tone: 'amber' },
  request: { icon: 'ask', tone: 'coral' },
  alert: { icon: 'bell', tone: 'danger' },
  substitution: { icon: 'cart', tone: 'coral' },
  restProposal: { icon: 'swap', tone: 'plum' },
};

/** Most urgent first; within the same urgency, newest first. */
export function sortInboxItems(items: readonly InboxItem[]): InboxItem[] {
  return [...items].sort((a, b) => {
    const r = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
    if (r !== 0) return r;
    return b.createdAt.localeCompare(a.createdAt);
  });
}
