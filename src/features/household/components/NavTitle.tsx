import { Stack } from 'expo-router';

/** The big on-screen title comes from <Screen>; the native header only keeps the back button. */
export function NavTitle({ title }: { title: string }) {
  return <Stack.Screen options={{ title, headerTitle: '' }} />;
}
