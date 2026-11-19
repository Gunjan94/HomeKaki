import { useT } from '@/core/i18n';
import { AppText, Card } from '@/core/ui';

/** F2 rest-day meter and F3 MOM deferral warning are v1.1 — placeholder only. */
export function RestNotes() {
  const { t } = useT('rest');
  return (
    <>
      <Card tone="muted" testID="rest-later">
        <AppText bold>{`🔜 ${t('later.title')}`}</AppText>
        <AppText variant="caption" muted>{t('later.body')}</AppText>
      </Card>
      <AppText variant="caption" muted testID="rest-disclaimer">{t('disclaimer')}</AppText>
    </>
  );
}
