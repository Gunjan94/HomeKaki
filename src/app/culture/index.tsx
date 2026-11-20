import { Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { CultureHomeScreen } from '@/features/culture/screens/CultureHomeScreen';

export default function CultureRoute() {
  const { t } = useT('culture');
  return (
    <>
      <Stack.Screen options={{ title: t('title'), headerShown: false }} />
      <CultureHomeScreen />
    </>
  );
}
