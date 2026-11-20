import { Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { Screen } from '@/core/ui';
import { PantryList } from '../components/PantryList';

/** D5 — the pantry on its own route (also a segment of the Shopping tab). */
export function PantryScreen() {
  const { t } = useT('shopping');
  return (
    <Screen back title={t('pantry.title')} testID="pantry-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <PantryList />
    </Screen>
  );
}
