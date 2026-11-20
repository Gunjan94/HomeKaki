import { Redirect } from 'expo-router';

import { landingRoute } from '@/core/navigation/role-tabs';
import { useCurrentRole } from '@/core/session/session-store';
import { TodayScreen } from '@/features/tasks/screens/TodayScreen';

/** "/" is the helper's Today; every other role lands on its own first tab. */
export default function IndexTab() {
  const role = useCurrentRole();
  if (role !== 'helper') return <Redirect href={landingRoute(role) as never} />;
  return <TodayScreen />;
}
