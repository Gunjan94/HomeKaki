import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { bootstrapApp } from '@/core/bootstrap';
import { initI18n } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';

void SplashScreen.preventAutoHideAsync();
initI18n();
bootstrapApp();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const language = useCurrentMember()?.language ?? 'en';

  useEffect(() => {
    initI18n(language);
  }, [language]);

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerTintColor: colors.primary,
            headerStyle: { backgroundColor: colors.background },
            contentStyle: { backgroundColor: colors.background },
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="demo" options={{ presentation: 'modal', title: 'Demo' }} />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
