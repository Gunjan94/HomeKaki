import { Stack, useLocalSearchParams } from 'expo-router';

import { useT } from '@/core/i18n';
import { PackScreen } from '@/features/culture/screens/PackScreen';

export default function CulturePackRoute() {
  const { t } = useT('culture');
  const { packId } = useLocalSearchParams<{ packId: string }>();
  return (
    <>
      <Stack.Screen options={{ title: t('title'), headerShown: false }} />
      <PackScreen packId={String(packId ?? '')} />
    </>
  );
}
