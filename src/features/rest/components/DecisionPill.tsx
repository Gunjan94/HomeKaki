import { useT } from '@/core/i18n';
import { StatusPill, type IconName } from '@/core/ui';
import type { DecisionStatus } from '../domain/types';

const LOOK = {
  pending: { tone: 'warning', icon: 'clock' },
  approved: { tone: 'success', icon: 'check' },
  declined: { tone: 'danger', icon: 'x' },
  cancelled: { tone: 'neutral', icon: 'undo' },
} as const satisfies Record<DecisionStatus, { tone: string; icon: IconName }>;

export function DecisionPill({ status }: { status: DecisionStatus }) {
  const { t } = useT('rest');
  return <StatusPill label={t(`decision.status.${status}`)} tone={LOOK[status].tone} icon={LOOK[status].icon} />;
}
