import { useT } from '@/core/i18n';
import { StatusPill, type IconName, type PillTone } from '@/core/ui';
import type { LiveStatus } from '../domain/schedule';

const LOOK: Record<LiveStatus, { tone: PillTone; icon: IconName }> = {
  done: { tone: 'success', icon: 'check' },
  cantDo: { tone: 'danger', icon: 'x-circle' },
  needHelp: { tone: 'warning', icon: 'help' },
  needItem: { tone: 'info', icon: 'package' },
  notStarted: { tone: 'warning', icon: 'clock' },
  upcoming: { tone: 'neutral', icon: 'clock' },
};

export function TaskStatusPill({ status }: { readonly status: LiveStatus }) {
  const { t } = useT('tasks');
  return <StatusPill label={t(`status.${status}`)} tone={LOOK[status].tone} icon={LOOK[status].icon} />;
}
