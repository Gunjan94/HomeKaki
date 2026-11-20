import { Stack } from 'expo-router';

/** Screens draw their own back link and large title (<Screen back>), so the native header is hidden. */
export function NavTitle({ title }: { title: string }) {
  return <Stack.Screen options={{ title, headerShown: false }} />;
}
