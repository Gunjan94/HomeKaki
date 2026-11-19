import { CareSection as ChildSection } from '@/features/care-child/section';
import { CareSection as ElderlySection } from '@/features/care-elderly/section';
import { CareSection as PetSection } from '@/features/care-pet/section';
import { useT } from '@/core/i18n';
import { Screen } from '@/core/ui';

/** Care tab: elderly, child and pet sections, each owned by its feature (M). */
export function CareScreen() {
  const { t } = useT();
  return (
    <Screen title={t('tabs.care')} testID="care-screen">
      <ElderlySection />
      <ChildSection />
      <PetSection />
    </Screen>
  );
}
