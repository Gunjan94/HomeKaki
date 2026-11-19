import { useT } from '@/core/i18n';
import { AppText, Card } from '@/core/ui';

export function Disclaimer() {
  const { t } = useT('careElderly');
  return (
    <Card tone="muted" testID="ce-disclaimer">
      <AppText variant="caption" muted>ℹ️ {t('disclaimer')}</AppText>
    </Card>
  );
}
