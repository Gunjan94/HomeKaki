import { can } from '@/core/session/permissions';
import type { TodayItem } from '@/core/today/types';
import { appointmentReminderDue, APPOINTMENT_ICON, daysUntil } from './domain/appointments';
import { checkinsForDay } from './domain/checkins';
import { mealsForDay, mealWarnings } from './domain/meals';
import { ROUTINE_ICON, routinesForDay } from './domain/routines';
import { dayOfWeek, hhmm } from './domain/time';
import { checkinKindFor, entriesForDay, TIMETABLE_ICON } from './domain/timetable';
import { completionKey, type Actor, type CareChildState } from './store';

type Translate = (key: string, vars?: Record<string, unknown>) => string;
type Data = Pick<
  CareChildState,
  'children' | 'timetable' | 'checkins' | 'meals' | 'routines' | 'appointments' | 'completions'
  | 'checkIn' | 'complete'
>;

/** Today's pick-ups/drop-offs, routines, lunchboxes and appointment reminders for every child. */
export function buildTodayItems(s: Data, dateKey: string, nowDate: Date, t: Translate, actor: Actor | null): TodayItem[] {
  const dow = dayOfWeek(dateKey);
  const done = (key: string) => s.completions.includes(completionKey(dateKey, key));
  const act = actor && can(actor.role, 'care.log') ? actor : null;
  const items: TodayItem[] = [];

  for (const child of s.children) {
    const href = `/care-child/${child.id}`;
    const todaysCheckins = checkinsForDay(s.checkins, child.id, dateKey);

    for (const e of entriesForDay(s.timetable, child.id, dow)) {
      const kind = checkinKindFor(e.kind);
      if (!kind) continue;
      const isDone = todaysCheckins.some((c) => c.entryId === e.id);
      items.push({
        id: `cc-tt-${e.id}`, source: 'careChild', icon: TIMETABLE_ICON[e.kind],
        title: t(`today.${kind}`, { name: child.name }),
        subtitle: [e.label || t(`timetable.kinds.${e.kind}`), e.place].filter(Boolean).join(' · '),
        time: e.time, status: isDone ? 'done' : 'todo', href,
        ...(act && !isDone ? { onComplete: () => s.checkIn(child.id, kind, act, { entryId: e.id }) } : {}),
      });
    }

    for (const r of routinesForDay(s.routines, child.id, dow)) {
      const key = `routine:${r.id}`;
      items.push({
        id: `cc-rt-${r.id}`, source: 'careChild', icon: ROUTINE_ICON[r.kind],
        title: t(`today.routine.${r.kind}`, { name: child.name }),
        ...(r.minutes ? { subtitle: t('routines.minutes', { count: r.minutes }) } : {}),
        time: r.time, status: done(key) ? 'done' : 'todo', href,
        ...(act ? { onComplete: () => s.complete(key, act) } : {}),
      });
    }

    const warnings = mealWarnings(s.meals, child);
    for (const m of mealsForDay(s.meals, child.id, dow).filter((x) => x.slot === 'lunchbox')) {
      const key = `lunchbox:${m.id}`;
      const allergens = warnings[m.id];
      items.push({
        id: `cc-lb-${m.id}`, source: 'careChild', icon: 'package',
        title: t('today.lunchbox', { name: child.name }),
        subtitle: allergens ? `${t('meals.warning', { allergens: allergens.join(', ') })} · ${m.text}` : m.text,
        status: done(key) ? 'done' : 'todo', urgent: !!allergens, href,
        ...(act ? { onComplete: () => s.complete(key, act) } : {}),
      });
    }

    for (const a of s.appointments.filter((x) => x.childId === child.id && appointmentReminderDue(x, nowDate))) {
      const days = daysUntil(a, nowDate);
      const key = `appt:${a.id}`;
      const isToday = days === 0;
      items.push({
        id: `cc-ap-${a.id}`, source: 'careChild', icon: APPOINTMENT_ICON[a.kind],
        title: `${child.name}: ${a.text}`, titleLang: a.lang,
        subtitle: [isToday ? t('appointments.today') : t('appointments.inDays', { count: days }), a.place].filter(Boolean).join(' · '),
        ...(isToday ? { time: hhmm(new Date(a.at)) } : {}),
        status: done(key) ? 'done' : 'todo', href,
        ...(act ? { onComplete: () => s.complete(key, act) } : {}),
      });
    }
  }
  return items;
}
