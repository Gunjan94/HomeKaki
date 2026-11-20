import { Stack, useLocalSearchParams } from 'expo-router';

import { useT } from '@/core/i18n';
import { FestivalScreen } from '@/features/culture/screens/FestivalScreen';

export default function CultureFestivalRoute() {
  const { t } = useT('culture');
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: t('title'), headerShown: false }} />
      <FestivalScreen occurrenceId={String(id ?? '')} />
    </>
  );
}
