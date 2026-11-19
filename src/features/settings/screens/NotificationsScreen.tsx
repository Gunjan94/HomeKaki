import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Card, Screen } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';
import { ToggleRow } from '../components/ToggleRow';
import { prefsFor, useSettingsStore, type NotificationPrefs } from '../store';

const KEYS: readonly { key: keyof NotificationPrefs; icon: string }[] = [
  { key: 'taskReminders', icon: '⏰' },
  { key: 'familyAlerts', icon: '🚨' },
  { key: 'festivalTips', icon: '🏮' },
  { key: 'respectQuietHours', icon: '🌙' },
];

/** Preferences are stored now; K1 local notifications will read them. */
export function NotificationsScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const all = useSettingsStore((s) => s.notificationPrefs);
  const setPref = useSettingsStore((s) => s.setNotificationPref);
  const prefs = prefsFor(all, me?.id);
  return (
    <Screen title={t('notifications.title')} testID="notifications-screen">
      <NavTitle title={t('notifications.title')} />
      <Card tone="muted">
        <AppText variant="caption">{t('notifications.placeholder')}</AppText>
      </Card>
      {me ? (
        <Card>
          {KEYS.map(({ key, icon }) => (
            <ToggleRow key={key} testID={`pref-${key}`} icon={icon} title={t(`notifications.${key}`)} value={prefs[key]}
              onChange={(v) => setPref(me.id, key, v)} />
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
