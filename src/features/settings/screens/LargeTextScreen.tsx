import { useT } from '@/core/i18n';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { AppText, Card, ListGroup, Screen } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';
import { ToggleRow } from '../components/ToggleRow';

/** J6 — large-font mode (on by default for viewers such as grandparents). */
export function LargeTextScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const setLargeText = useSession((s) => s.setLargeText);
  return (
    <Screen back title={t('largeText.title')} testID="large-text-screen">
      <NavTitle title={t('largeText.title')} />
      <AppText muted>{t('largeText.hint')}</AppText>
      {me ? (
        <ListGroup>
          <ToggleRow testID="large-text-switch" icon="search" tone="plum" title={t('largeText.toggle')} value={me.largeText} onChange={(v) => setLargeText(me.id, v)} />
        </ListGroup>
      ) : null}
      <Card tone="muted">
        <AppText variant="title">Aa 字 Ab</AppText>
        <AppText variant="bodyLarge">{t('largeText.preview')}</AppText>
      </Card>
    </Screen>
  );
}
