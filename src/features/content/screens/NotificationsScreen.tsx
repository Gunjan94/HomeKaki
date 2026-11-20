import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { isHelperOff } from '@/core/contracts/rest';
import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { isFamilyRole } from '@/core/session/permissions';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, ListGroup, ListRow, Row, Screen, SectionHeader } from '@/core/ui';
import { DIGEST_TIMES, prefsFor, REMINDER_LEADS, type NotificationPrefs } from '../domain/notification-plan';
import { hasPermission, requestPermission } from '../notifications/adapter';
import { useNotificationPrefs } from '../notifications/prefs-store';
import { useHelperPlan } from '../notifications/use-helper-plan';
import { SyncStatusIndicator } from '../sync/SyncStatusIndicator';

type Toggle = 'enabled' | 'dailyDigest' | 'taskReminders' | 'familyAlerts';

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** K1 — this member's notification settings and today's scheduled reminders. */
export function NotificationsScreen() {
  const { t } = useT('content');
  const me = useCurrentMember();
  const quiet = useSession((s) => s.household?.quietHours);
  const byMember = useNotificationPrefs((s) => s.byMember);
  const update = useNotificationPrefs((s) => s.update);
  const plan = useHelperPlan();
  const [granted, setGranted] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    hasPermission()
      .then((g) => alive && setGranted(g))
      .catch(() => alive && setGranted(false));
    return () => {
      alive = false;
    };
  }, []);

  if (!me) return null;
  const prefs = prefsFor(byMember, me.id);
  const isHelper = me.role === 'helper';
  const getsAlerts = isFamilyRole(me.role) || me.role === 'viewer';
  const set = (patch: Partial<NotificationPrefs>) => update(me.id, patch);
  const ask = () => {
    requestPermission()
      .then(setGranted)
      .catch(() => setGranted(false));
  };

  const toggle = (key: Toggle, label: string, disabled = false) => (
    <ListRow
      title={label}
      testID={`row-${key}`}
      right={
        <Switch
          value={prefs[key]}
          disabled={disabled}
          onValueChange={(v) => {
            set({ [key]: v });
          }}
          accessibilityLabel={label}
          testID={`toggle-${key}`}
          trackColor={{ true: colors.primary }}
        />
      }
    />
  );

  return (
    <Screen
      back
      title={t('notifications.title')}
      subtitle={quiet ? t('notifications.quietHours', { start: quiet.start, end: quiet.end }) : undefined}
      testID="notifications-screen"
    >
      <Stack.Screen options={{ title: t('notifications.title'), headerShown: false }} />
      <SyncStatusIndicator />
      {granted !== null ? (
        <Card tone={granted ? 'success' : 'warning'} testID="permission-card" style={styles.card}>
          <AppText variant="subhead">{granted ? t('notifications.permission.granted') : t('notifications.permission.denied')}</AppText>
          {granted ? null : <Button label={t('notifications.permission.allow')} icon="bell" block onPress={ask} testID="allow-notifications" />}
        </Card>
      ) : null}

      <ListGroup>
        {toggle('enabled', t('notifications.enabled'))}
        {isHelper ? (
          <>
            {toggle('dailyDigest', t('notifications.dailyDigest'), !prefs.enabled)}
            <View style={styles.inset}>
            <AppText variant="caption" muted>{t('notifications.digestTime')}</AppText>
            <Row wrap>
              {DIGEST_TIMES.map((time) => (
                <Chip key={time} label={time} selected={prefs.digestTime === time} onPress={() => set({ digestTime: time })} testID={`digest-${time}`} />
              ))}
            </Row>
            </View>
            {toggle('taskReminders', t('notifications.taskReminders'), !prefs.enabled)}
            <View style={styles.inset}>
            <AppText variant="caption" muted>{t('notifications.reminderLead')}</AppText>
            <Row wrap>
              {REMINDER_LEADS.map((lead) => (
                <Chip
                  key={lead}
                  label={t('notifications.minutes', { count: lead })}
                  selected={prefs.reminderLeadMin === lead}
                  onPress={() => set({ reminderLeadMin: lead })}
                  testID={`lead-${lead}`}
                />
              ))}
            </Row>
            </View>
          </>
        ) : null}
        {getsAlerts ? (
          <>
            {toggle('familyAlerts', t('notifications.familyAlerts'), !prefs.enabled)}
            <View style={styles.inset}>
              <AppText variant="caption" muted>{t('notifications.familyAlertsHint')}</AppText>
            </View>
          </>
        ) : null}
      </ListGroup>

      {isHelper ? (
        <>
          <SectionHeader title={t('notifications.upcoming')} />
          {isHelperOff(todayKey()) ? (
            <EmptyState icon="rest" tone="teal" message={t('notifications.restDay')} />
          ) : plan.length === 0 ? (
            <EmptyState icon="bell" tone="sand" message={t('notifications.noneUpcoming')} />
          ) : (
            <ListGroup testID="upcoming-list">
              {plan.map((n) => (
                <ListRow key={n.id} icon="clock" tone="amber" title={n.title} subtitle={`${hhmm(n.at)} · ${n.body}`} testID={`planned-${n.id}`} />
              ))}
            </ListGroup>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  inset: { gap: spacing.xs, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
