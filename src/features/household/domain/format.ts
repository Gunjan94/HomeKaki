import type { TaskRepeat } from '@/core/contracts/tasks';

export interface RepeatLabels {
  readonly daily: string;
  readonly weekdays: string;
  readonly dayShort: (day: number) => string;
  readonly date: (dateKey: string) => string;
  readonly monthly: (day: number) => string;
}

export function repeatLabel(repeat: TaskRepeat, l: RepeatLabels): string {
  switch (repeat.kind) {
    case 'daily':
      return l.daily;
    case 'weekdays':
      return l.weekdays;
    case 'weekly':
      return repeat.daysOfWeek.length === 7 ? l.daily : repeat.daysOfWeek.map(l.dayShort).join(' · ');
    case 'monthly':
      return l.monthly(repeat.dayOfMonth);
    case 'once':
      return l.date(repeat.dateKey);
  }
}

/** SVG path for the dark modules of a QR matrix, with a quiet-zone `margin` (in modules). */
export function qrPath(modules: readonly (readonly boolean[])[], margin = 4): string {
  const parts: string[] = [];
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) parts.push(`M${x + margin} ${y + margin}h1v1h-1z`);
    }),
  );
  return parts.join('');
}
