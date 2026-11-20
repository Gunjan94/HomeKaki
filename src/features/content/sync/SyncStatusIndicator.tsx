import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Icon } from '@/core/ui';
import { summarizeOutbox } from '../domain/outbox';
import { useOutbox } from './store';

/** "Offline · N pending" banner. Renders nothing when online with nothing waiting. */
export function SyncStatusIndicator() {
  const { t } = useT('content');
  const entries = useOutbox((s) => s.entries);
  const online = useOutbox((s) => s.online);
  const retry = useOutbox((s) => s.retry);
  const { pending, failed } = summarizeOutbox(entries);
  if (online && pending === 0 && failed === 0) return null;
  const parts = [
    online ? null : t('sync.offline'),
    pending > 0 ? t('sync.pending', { count: pending }) : null,
    failed > 0 ? t('sync.failed', { count: failed }) : null,
  ].filter(Boolean);
  return (
    <Card tone={failed > 0 ? 'warning' : 'muted'} testID="sync-indicator" accessibilityLabel={t('sync.a11y')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name={online ? 'undo' : 'alert'} size={20} color={colors.textMuted} />
        <AppText style={{ flex: 1 }} accessibilityLiveRegion="polite">{parts.join(' · ')}</AppText>
        {failed > 0 && online ? <Button size="sm" kind="secondary" label={t('sync.retry')} onPress={() => retry()} testID="sync-retry" /> : null}
      </View>
    </Card>
  );
}
