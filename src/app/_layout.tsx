import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { bootstrapApp } from '@/core/bootstrap';
import { initI18n } from '@/core/i18n';
import { JourneyProvider } from '@/core/journey/JourneyProvider';
import { useCurrentMember } from '@/core/session/session-store';
import { FONT_SOURCES, WEB_FONT_CSS } from '@/core/theme/fonts';
import { colors, fontWeight } from '@/core/theme/tokens';
import { ToastProvider } from '@/core/ui/Toast';

void SplashScreen.preventAutoHideAsync();
initI18n();
bootstrapApp();

function useWebFonts() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.querySelector('link[data-hk-fonts]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = WEB_FONT_CSS;
    link.setAttribute('data-hk-fonts', '');
    document.head.appendChild(link);
  }, []);
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const language = useCurrentMember()?.language ?? 'en';
  const [fontsLoaded, fontError] = useFonts(FONT_SOURCES);
  const ready = fontsLoaded || !!fontError;
  useWebFonts();

  useEffect(() => {
    initI18n(language);
  }, [language]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <JourneyProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerTintColor: colors.primary,
                headerStyle: { backgroundColor: colors.background },
                headerTitleStyle: { color: colors.text, fontWeight: fontWeight.semibold },
                headerShadowVisible: false,
                contentStyle: { backgroundColor: colors.background },
                headerBackButtonDisplayMode: 'minimal',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="demo" options={{ presentation: 'modal', headerShown: false }} />
            </Stack>
          </JourneyProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
