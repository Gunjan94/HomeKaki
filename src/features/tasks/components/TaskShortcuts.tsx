import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Button, Row } from '@/core/ui';
import { openRequestCount } from '../domain/requests';
import { useTasks } from '../store';

/** Today-screen shortcuts: helper → quick requests (C1); family → task hub and requests inbox. */
export function TaskShortcuts() {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const fresh = useTasks((s) => openRequestCount(s.requests));
  const requestsLabel = fresh && can(role, 'requests.resolve') ? t('requests.titleCount', { count: fresh }) : t('requests.title');
  return (
    <Row wrap>
      {role !== 'helper' ? <Button compact kind="secondary" icon="🗓️" label={t('title')} onPress={() => router.push('/tasks' as never)} testID="shortcut-tasks" /> : null}
      {can(role, 'requests.create') || can(role, 'requests.resolve') ? (
        <Button compact kind="secondary" icon="📨" label={can(role, 'requests.create') ? t('requests.ask') : requestsLabel}
          onPress={() => router.push('/tasks/requests' as never)} testID="shortcut-requests" />
      ) : null}
    </Row>
  );
}
