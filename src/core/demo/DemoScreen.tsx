import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { resetAllStores } from '@/core/data/persisted-store';
import { useSession } from '@/core/session/session-store';
import { AppText, Button, Card, ListRow, Pill, Screen } from '@/core/ui';

/** Demo controls: switch who you are (owner / helper / grandma…) and reset sample data. */
export function DemoScreen() {
  const { t } = useT();
  const members = useSession((s) => s.members);
  const current = useSession((s) => s.currentMemberId);
  const switchMember = useSession((s) => s.switchMember);
  return (
    <Screen title={t('demo.viewAs')}>
      <Card>
        {members.map((m) => (
          <ListRow
            key={m.id}
            testID={`view-as-${m.id}`}
            icon={m.avatarEmoji}
            title={m.displayName}
            subtitle={`${t(`roles.${m.role}`)} · ${m.language}`}
            right={m.id === current ? <Pill label="✓" tone="success" /> : undefined}
            onPress={() => {
              switchMember(m.id);
              router.back();
            }}
          />
        ))}
      </Card>
      <AppText muted variant="caption">HomeKaki demo · data stays on this phone</AppText>
      <Button kind="ghost" label={t('demo.reset')} icon="↺" onPress={() => resetAllStores()} />
    </Screen>
  );
}
