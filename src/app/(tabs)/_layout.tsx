import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { useT } from '@/core/i18n';
import { colors } from '@/core/theme/tokens';
import { useTextScale } from '@/core/ui';
import { NotificationScheduler } from '@/features/content/notifications/NotificationScheduler';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 24, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  const { t } = useT();
  const scale = useTextScale();
  return (
    <>
      <NotificationScheduler />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: { backgroundColor: colors.surface, minHeight: 64 },
          tabBarLabelStyle: { fontSize: 13 * scale, fontWeight: '600' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: icon('📋') }} />
        <Tabs.Screen
          name="shopping"
          options={{ title: t('tabs.shopping'), tabBarIcon: icon('🛒') }}
        />
        <Tabs.Screen name="care" options={{ title: t('tabs.care'), tabBarIcon: icon('💗') }} />
        <Tabs.Screen name="more" options={{ title: t('tabs.more'), tabBarIcon: icon('🏠') }} />
      </Tabs>
    </>
  );
}
