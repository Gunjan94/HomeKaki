import { useT } from '@/core/i18n';
import { EmptyState, Screen } from '@/core/ui';

/** Placeholder — owned by the shopping feature (D, E). */
export function ShoppingScreen() {
  const { t } = useT();
  return (
    <Screen title={t('tabs.shopping')}>
      <EmptyState icon="🛒" message={t('empty')} />
    </Screen>
  );
}
