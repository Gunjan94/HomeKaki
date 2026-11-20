import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { AppText, ListGroup, ListRow, Screen } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';
import { ToggleRow } from '../components/ToggleRow';

const go = (href: string) => () => router.push(href as never);

export function SettingsScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const role = useCurrentRole();
  const household = useSession((s) => s.household);
  const setLargeText = useSession((s) => s.setLargeText);
  const demo = useSession((s) => s.demoMode);
  const language = LANGUAGES.find((l) => l.code === me?.language)?.nativeName;
  return (
    <Screen back title={t('title')} testID="settings-screen">
      <NavTitle title={t('title')} />
      <ListGroup>
        <ListRow testID="settings-language" icon="globe" tone="teal" title={t('language.title')} subtitle={language} chevron onPress={go('/settings/language')} />
        {me ? (
          <ToggleRow testID="settings-large-text-switch" icon="search" tone="plum" title={t('largeText.title')} subtitle={t('largeText.hint')}
            value={me.largeText} onChange={(v) => setLargeText(me.id, v)} />
        ) : null}
        <ListRow testID="settings-large-text" icon="sliders" tone="sand" title={t('largeText.toggle')} chevron onPress={go('/settings/large-text')} />
        <ListRow testID="settings-notifications" icon="bell" tone="amber" title={t('notifications.title')} chevron onPress={go('/settings/notifications')} />
      </ListGroup>
      <ListGroup>
        {can(role, 'privateNotes.own') ? (
          <ListRow testID="settings-notes" icon="note" tone="amber" title={t('notes.title')} chevron onPress={go('/settings/notes')} />
        ) : null}
        <ListRow testID="settings-privacy" icon="shield" tone="sky" title={t('privacy.title')} chevron onPress={go('/settings/privacy')} />
        <ListRow testID="more-feedback" icon="translate" tone="plum" title={t('household:more.feedback')} chevron onPress={go('/content/feedback')} />
      </ListGroup>
      <ListGroup>
        <ListRow testID="settings-sign-in" icon="user" tone="sand" title={t('account.signIn')} chevron onPress={go('/household/sign-in')} />
        {can(role, 'household.create') || !household ? (
          <ListRow testID="more-new-household" icon="plus" tone="coral" title={t('household:more.newHousehold')} chevron onPress={go('/household/onboarding')} />
        ) : null}
      </ListGroup>
      {demo ? <AppText variant="caption" muted>{t('demoNote')}</AppText> : null}
    </Screen>
  );
}
