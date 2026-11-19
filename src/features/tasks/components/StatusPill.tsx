import { useT } from '@/core/i18n';
import { Pill } from '@/core/ui';
import type { LiveStatus } from '../domain/schedule';

const TONE: Record<LiveStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'info'> = {
  done: 'success', cantDo: 'danger', needHelp: 'warning', needItem: 'warning', notStarted: 'warning', upcoming: 'neutral',
};

export function StatusPill({ status }: { readonly status: LiveStatus }) {
  const { t } = useT('tasks');
  return <Pill label={t(`status.${status}`)} tone={TONE[status]} />;
}
