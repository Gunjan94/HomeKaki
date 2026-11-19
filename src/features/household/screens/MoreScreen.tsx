import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { Card, ListRow, Screen } from '@/core/ui';

const go = (href: string) => () => router.push(href as never);

/** The "More" tab: hub for household, other features' screens and settings. */
export function MoreScreen() {
  const { t } = useT('household');
  const household = useSession((s) => s.household);
  const me = useCurrentMember();
  const role = useCurrentRole();
  return (
    <Screen
      title={household?.name ?? t('more.title')}
      subtitle={me ? t('more.you', { name: me.displayName, role: t(`roles.${me.role}`) }) : undefined}
      testID="more-screen"
    >
      <Card>
        <ListRow testID="more-household" icon="👨‍👩‍👧" title={t('more.household')} subtitle={t('more.householdSub')} onPress={go('/household')} />
        {can(role, 'members.invite') ? (
          <ListRow testID="more-invite" icon="✉️" title={t('more.invite')} subtitle={t('more.inviteSub')} onPress={go('/household/invite')} />
        ) : null}
        {role === 'helper' ? (
          <ListRow testID="more-tour" icon="🧭" title={t('more.tour')} subtitle={t('more.tourSub')} onPress={go('/household/tour')} />
        ) : null}
        {can(role, 'privateNotes.own') ? (
          <ListRow testID="more-notes" icon="📝" title={t('more.notes')} subtitle={t('more.notesSub')} onPress={go('/settings/notes')} />
        ) : null}
      </Card>
      <Card>
        <ListRow testID="more-tasks" icon="🗓️" title={t('more.tasks')} subtitle={t('more.tasksSub')} onPress={go('/tasks')} />
        <ListRow testID="more-requests" icon="🙋" title={t('more.requests')} onPress={go('/tasks/requests')} />
        <ListRow testID="more-money" icon="💵" title={t('more.money')} onPress={go('/shopping/money')} />
        <ListRow testID="more-pantry" icon="🥫" title={t('more.pantry')} onPress={go('/shopping/pantry')} />
      </Card>
      <Card>
        <ListRow testID="more-rest" icon="🌙" title={t('more.rest')} onPress={go('/rest')} />
        <ListRow testID="more-culture" icon="🏮" title={t('more.culture')} onPress={go('/culture')} />
        <ListRow testID="more-help" icon="🆘" title={t('more.help')} onPress={go('/help')} />
      </Card>
      <Card>
        <ListRow testID="more-settings" icon="⚙️" title={t('more.settings')} subtitle={t('more.settingsSub')} onPress={go('/settings')} />
        <ListRow testID="more-notifications" icon="🔔" title={t('more.notifications')} onPress={go('/content/notifications')} />
        <ListRow testID="more-feedback" icon="💬" title={t('more.feedback')} onPress={go('/content/feedback')} />
        <ListRow testID="more-sign-in" icon="🔑" title={t('more.signIn')} onPress={go('/household/sign-in')} />
        {can(role, 'household.create') || !household ? (
          <ListRow testID="more-new-household" icon="➕" title={t('more.newHousehold')} onPress={go('/household/onboarding')} />
        ) : null}
      </Card>
    </Screen>
  );
}
