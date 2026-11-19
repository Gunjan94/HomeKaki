import { useT } from '@/core/i18n';
import { Pill } from '@/core/ui';
import type { DecisionStatus } from '../domain/types';

const TONE = { pending: 'warning', approved: 'success', declined: 'danger', cancelled: 'neutral' } as const;

export function DecisionPill({ status }: { status: DecisionStatus }) {
  const { t } = useT('rest');
  return <Pill label={t(`decision.status.${status}`)} tone={TONE[status]} />;
}
