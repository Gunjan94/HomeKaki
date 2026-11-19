import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { isFamilyRole } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, TranslatedText } from '@/core/ui';
import { openAlertsFor, useAlerts } from './store';

/** Open family alerts (newest first). Shown on Today for family roles only. */
export function AlertsBanner() {
  const { t } = useT();
  const me = useCurrentMember();
  const alerts = useAlerts((s) => s.alerts);
  const acknowledge = useAlerts((s) => s.acknowledge);
  if (!me || (!isFamilyRole(me.role) && me.role !== 'viewer')) return null;
  const open = openAlertsFor(alerts, me.id).slice(0, 5);
  if (open.length === 0) return null;
  return (
    <View style={{ gap: spacing.sm }} testID="alerts-banner">
      {open.map((a) => (
        <Card key={a.id} tone={a.severity === 'urgent' ? 'danger' : a.severity === 'warning' ? 'warning' : 'muted'} testID={`alert-${a.id}`}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <AppText style={{ fontSize: 28 }}>{a.icon}</AppText>
            <View style={{ flex: 1, gap: 2 }}>
              {a.titleLang ? <TranslatedText text={a.title} lang={a.titleLang} /> : <AppText variant="bodyLarge">{a.title}</AppText>}
              {a.body ? <AppText variant="caption" muted>{a.body}</AppText> : null}
            </View>
            <Button compact kind="secondary" label={t('alerts.ack')} onPress={() => acknowledge(a.id, me.id)} testID={`ack-${a.id}`} />
          </View>
        </Card>
      ))}
    </View>
  );
}
