import { router } from 'expo-router';

/** Back when there is history (deep links on web have none), else the given tab. */
export function goBack(fallback = '/'): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as never);
}

/** Today item ids are `task:<taskId>@<dateKey>`; other sources return null. */
export function parseTaskItemId(id: string): { taskId: string; dateKey: string } | null {
  const m = /^task:(.+)@(\d{4}-\d{2}-\d{2})$/.exec(id);
  return m ? { taskId: m[1], dateKey: m[2] } : null;
}
