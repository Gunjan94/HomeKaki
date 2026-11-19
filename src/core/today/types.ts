/** A unified item on the helper's "Today" screen. Every feature contributes items via its `today.ts`. */
export type TodayStatus = 'todo' | 'done' | 'cantDo' | 'needHelp' | 'skipped';

export interface TodayItem {
  readonly id: string;
  readonly source: 'tasks' | 'careElderly' | 'careChild' | 'carePet' | 'culture' | 'rest';
  readonly icon: string; // emoji
  readonly title: string; // already-localised or user text
  readonly titleLang?: string; // set when `title` is user-written text (enables translate)
  readonly subtitle?: string;
  readonly time?: string; // "HH:mm" or undefined = anytime today
  readonly status: TodayStatus;
  readonly requestedBy?: string; // member display name
  readonly urgent?: boolean;
  /** Route to open for details, e.g. "/tasks/abc". */
  readonly href?: string;
  /** One-tap complete; omit if the item can't be completed from Today. */
  readonly onComplete?: () => void;
}

/** Sort: urgent first, then timed items by time, then anytime items. Done items last. */
export function sortTodayItems(items: readonly TodayItem[]): TodayItem[] {
  const rank = (i: TodayItem) => (i.status === 'done' || i.status === 'skipped' ? 2 : i.urgent ? 0 : 1);
  return [...items].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return a.title.localeCompare(b.title);
  });
}
