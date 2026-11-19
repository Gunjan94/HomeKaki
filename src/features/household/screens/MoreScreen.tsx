import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { Card, ListRow, Screen } from '@/core/ui';

/** Placeholder hub — owned by the household feature. Links to other features' routes. */
export function MoreScreen() {
  const { t } = useT();
  const household = useSession((s) => s.household);
  return (
    <Screen title={household?.name ?? t('tabs.more')}>
      <Card>
        <ListRow icon="👨‍👩‍👧" title="Household" onPress={() => router.push('/household' as never)} />
        <ListRow icon="🌙" title="Rest days & leave" onPress={() => router.push('/rest' as never)} />
        <ListRow icon="🏮" title="Festivals & customs" onPress={() => router.push('/culture' as never)} />
        <ListRow icon="🆘" title="Help & emergency" onPress={() => router.push('/help' as never)} />
        <ListRow icon="⚙️" title="Settings" onPress={() => router.push('/settings' as never)} />
      </Card>
    </Screen>
  );
}
