import { toDateKey } from '@/core/data/clock';
import { DEFAULT_BRING, type Appointment, type ChecklistItem } from './types';

export function buildChecklist(extra: readonly string[]): ChecklistItem[] {
  const base = DEFAULT_BRING.map((key) => ({ id: `bring-${key}`, key, done: false }));
  const unique = [...new Set(extra.map((e) => e.trim()).filter(Boolean))];
  return [...base, ...unique.map((text, i) => ({ id: `extra-${i}`, text, done: false }))];
}

export function toggleItem(appt: Appointment, itemId: string): Appointment {
  return { ...appt, checklist: appt.checklist.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) };
}

export function checklistProgress(appt: Appointment): { done: number; total: number } {
  return { done: appt.checklist.filter((i) => i.done).length, total: appt.checklist.length };
}

export function upcomingAppointments(list: readonly Appointment[], elderlyId: string, at: Date): Appointment[] {
  const startOfDay = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  return list
    .filter((a) => a.elderlyId === elderlyId && !a.attended && new Date(a.at).getTime() >= startOfDay)
    .sort((a, b) => a.at.localeCompare(b.at));
}

export function appointmentsOn(list: readonly Appointment[], dateKey: string): Appointment[] {
  return list.filter((a) => toDateKey(new Date(a.at)) === dateKey);
}

/** "YYYY-MM-DD" + "HH:mm" (local) → ISO string, or undefined when either part is not a real date/time. */
export function localIso(dateKey: string, time: string): string | undefined {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  const tm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!dm || !tm) return undefined;
  const [y, m, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  const date = new Date(y, m - 1, d, Number(tm[1]), Number(tm[2]));
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return undefined;
  return date.toISOString();
}
