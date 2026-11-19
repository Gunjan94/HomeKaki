import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { AppText, Card, ListRow, Screen } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';
import { ToggleRow } from '../components/ToggleRow';

const go = (href: string) => () => router.push(href as never);

export function SettingsScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const role = useCurrentRole();
  const setLargeText = useSession((s) => s.setLargeText);
  const demo = useSession((s) => s.demoMode);
  const language = LANGUAGES.find((l) => l.code === me?.language)?.nativeName;
  return (
    <Screen title={t('title')} testID="settings-screen">
      <NavTitle title={t('title')} />
      <Card>
        <ListRow testID="settings-language" icon="🌏" title={t('language.title')} subtitle={language} onPress={go('/settings/language')} />
        {me ? (
          <ToggleRow testID="settings-large-text-switch" icon="🔠" title={t('largeText.title')} subtitle={t('largeText.hint')}
            value={me.largeText} onChange={(v) => setLargeText(me.id, v)} />
        ) : null}
        <ListRow testID="settings-large-text" icon="👓" title={t('largeText.toggle')} onPress={go('/settings/large-text')} />
        <ListRow testID="settings-notifications" icon="🔔" title={t('notifications.title')} onPress={go('/settings/notifications')} />
      </Card>
      <Card>
        {can(role, 'privateNotes.own') ? (
          <ListRow testID="settings-notes" icon="📝" title={t('notes.title')} onPress={go('/settings/notes')} />
        ) : null}
        <ListRow testID="settings-privacy" icon="🛡️" title={t('privacy.title')} onPress={go('/settings/privacy')} />
        <ListRow testID="settings-sign-in" icon="🔑" title={t('account.signIn')} onPress={go('/household/sign-in')} />
      </Card>
      {demo ? <AppText variant="caption" muted>{t('demoNote')}</AppText> : null}
    </Screen>
  );
}
