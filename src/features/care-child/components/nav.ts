import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';

/** Back to where the person came from; deep links fall back to their Care entry point. */
export function useCareBack(): { label: string; onBack: () => void } {
  const { t } = useT();
  const helper = useCurrentMember()?.role === 'helper';
  return {
    label: helper ? t('actions.back') : t('tabs.care'),
    onBack: () => {
      if (router.canGoBack?.()) router.back();
      else router.replace((helper ? '/' : '/care') as never);
    },
  };
}
