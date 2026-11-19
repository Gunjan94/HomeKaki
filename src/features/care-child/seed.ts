import { now, toDateKey } from '@/core/data/clock';
import { DEMO_IDS } from '@/core/demo/household-seed';
import type { Appointment } from './domain/appointments';
import type { BabyLog } from './domain/baby-log';
import type { DailyNote } from './domain/daily-notes';
import type { Meal } from './domain/meals';
import type { Child } from './domain/profile';
import type { Routine } from './domain/routines';
import type { SchoolItem } from './domain/school-items';
import { addDaysKey } from './domain/time';
import type { TimetableEntry } from './domain/timetable';

export const SEED_CHILD_IDS = { chloe: 'ch_chloe', lucas: 'ch_lucas' } as const;

const WEEKDAYS = [1, 2, 3, 4, 5];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

function monthsAgoKey(base: Date, months: number): string {
  return toDateKey(new Date(base.getFullYear(), base.getMonth() - months, Math.min(base.getDate(), 28)));
}

/** A time earlier today, never crossing into yesterday (so the demo "today" always has baby-log data). */
function earlierToday(base: Date, minutesAgo: number): string {
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, 1).getTime();
  return new Date(Math.max(start, base.getTime() - minutesAgo * 60_000)).toISOString();
}

function onDayAt(dateKey: string, h: number, m: number): string {
  const [y, mo, d] = dateKey.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m).toISOString();
}

export function seedChildren(): Child[] {
  const base = now();
  const parents = [
    { name: 'Mei Ling', relationship: 'Mum', phone: '+6591234567' },
    { name: 'Wei Jie', relationship: 'Dad', phone: '+6598765432' },
  ];
  return [
    {
      id: SEED_CHILD_IDS.chloe, name: 'Chloe', avatarEmoji: '👧', dateOfBirth: monthsAgoKey(base, 7 * 12 + 2),
      school: 'Tampines Primary School', className: 'P1 Kindness', allergies: ['Peanut'], diet: 'No beef, less sugar',
      emergencyContacts: parents,
      pickupAllowList: [...parents, { name: 'Siti', relationship: 'Helper', phone: '+6581112222' }, { name: 'Grace Tan', relationship: 'Aunt', phone: '+6590001111' }],
      dailyNotesEnabled: true,
    },
    {
      id: SEED_CHILD_IDS.lucas, name: 'Lucas', avatarEmoji: '👶', dateOfBirth: monthsAgoKey(base, 9),
      school: '', className: '', allergies: ['Egg'], diet: 'Formula + soft porridge',
      emergencyContacts: parents, pickupAllowList: parents, dailyNotesEnabled: false,
    },
  ];
}

export function seedTimetable(): TimetableEntry[] {
  const c = SEED_CHILD_IDS.chloe;
  const e = { childId: c, label: '', labelLang: 'en', place: '' };
  return [
    { ...e, id: 'tt_bus', kind: 'schoolBus', daysOfWeek: WEEKDAYS, time: '06:45', place: 'Blk 123 void deck' },
    { ...e, id: 'tt_pickup', kind: 'pickUp', daysOfWeek: WEEKDAYS, time: '13:30', place: 'School gate B' },
    { ...e, id: 'tt_pe', kind: 'pe', daysOfWeek: [2, 4], time: '08:00' },
    { ...e, id: 'tt_swim', kind: 'cca', label: 'Swimming CCA', daysOfWeek: [2], time: '14:30' },
    { ...e, id: 'tt_chinese', kind: 'tuition', label: 'Chinese tuition', daysOfWeek: [3], time: '16:00', place: 'Tampines Hub #03-12' },
    { ...e, id: 'tt_art', kind: 'enrichment', label: 'Art class', daysOfWeek: [6], time: '10:00' },
  ];
}

export function seedMeals(): Meal[] {
  const { chloe, lucas } = SEED_CHILD_IDS;
  return [
    { id: 'meal_bf', childId: chloe, slot: 'breakfast', daysOfWeek: WEEKDAYS, text: 'Wholemeal bread and Milo', lang: 'en' },
    { id: 'meal_lunch', childId: chloe, slot: 'lunchbox', daysOfWeek: WEEKDAYS, text: 'Chicken fried rice and apple slices', lang: 'en' },
    { id: 'meal_snack', childId: chloe, slot: 'snack', daysOfWeek: EVERY_DAY, text: 'Kueh lapis', lang: 'en' },
    { id: 'meal_lucas_bf', childId: lucas, slot: 'breakfast', daysOfWeek: EVERY_DAY, text: 'Formula milk 150 ml', lang: 'en' },
    { id: 'meal_lucas_snack', childId: lucas, slot: 'snack', daysOfWeek: EVERY_DAY, text: 'Steamed egg custard', lang: 'en' },
  ];
}

export function seedRoutines(): Routine[] {
  const { chloe, lucas } = SEED_CHILD_IDS;
  return [
    { id: 'rt_homework', childId: chloe, kind: 'homework', time: '15:30', daysOfWeek: WEEKDAYS, minutes: 60 },
    { id: 'rt_bath', childId: chloe, kind: 'bath', time: '18:30', daysOfWeek: EVERY_DAY },
    { id: 'rt_screen', childId: chloe, kind: 'screenTime', time: '19:30', daysOfWeek: EVERY_DAY, minutes: 30 },
    { id: 'rt_bed', childId: chloe, kind: 'bedtime', time: '21:00', daysOfWeek: EVERY_DAY },
    { id: 'rt_lucas_bath', childId: lucas, kind: 'bath', time: '18:00', daysOfWeek: EVERY_DAY },
    { id: 'rt_lucas_bed', childId: lucas, kind: 'bedtime', time: '19:30', daysOfWeek: EVERY_DAY },
  ];
}

export function seedBabyLogs(): BabyLog[] {
  const base = now();
  const b = { childId: SEED_CHILD_IDS.lucas, by: DEMO_IDS.helper };
  return [
    { ...b, id: 'bl_1', kind: 'feed', ml: 150, at: earlierToday(base, 300) },
    { ...b, id: 'bl_2', kind: 'diaper', wet: true, dirty: false, at: earlierToday(base, 240) },
    { ...b, id: 'bl_3', kind: 'nap', at: earlierToday(base, 180), endAt: earlierToday(base, 135) },
    { ...b, id: 'bl_4', kind: 'feed', ml: 120, at: earlierToday(base, 120) },
    { ...b, id: 'bl_5', kind: 'temperature', celsius: 37.1, at: earlierToday(base, 90) },
    { ...b, id: 'bl_6', kind: 'diaper', wet: true, dirty: true, at: earlierToday(base, 60) },
  ];
}

export function seedSchoolItems(): SchoolItem[] {
  const today = toDateKey(now());
  const c = SEED_CHILD_IDS.chloe;
  return [
    { id: 'si_book', childId: c, kind: 'libraryBook', text: 'Return library book "Diary of a Wimpy Kid"', lang: 'en', dueDateKey: today, needsParent: false, status: 'open' },
    { id: 'si_form', childId: c, kind: 'form', text: 'Sign learning journey consent form', lang: 'en', dueDateKey: addDaysKey(today, 2), needsParent: true, status: 'open' },
    { id: 'si_bottle', childId: c, kind: 'item', text: 'Water bottle', lang: 'en', needsParent: false, status: 'open' },
  ];
}

export function seedAppointments(): Appointment[] {
  const today = toDateKey(now());
  return [
    {
      id: 'ap_vax', childId: SEED_CHILD_IDS.lucas, kind: 'vaccination', text: '6-in-1 vaccine booster', lang: 'en',
      at: onDayAt(addDaysKey(today, 1), 9, 30), place: 'Tampines Polyclinic', remindDaysBefore: 3, done: false,
    },
    {
      id: 'ap_dental', childId: SEED_CHILD_IDS.chloe, kind: 'dental', text: 'School dental check-up', lang: 'en',
      at: onDayAt(addDaysKey(today, 5), 10, 0), place: 'Tampines Primary School', remindDaysBefore: 7, done: false,
    },
  ];
}

export function seedDailyNotes(): DailyNote[] {
  const yesterday = addDaysKey(toDateKey(now()), -1);
  return [
    {
      id: 'dn_1', childId: SEED_CHILD_IDS.chloe, dateKey: yesterday, by: DEMO_IDS.helper, at: onDayAt(yesterday, 19, 0),
      text: 'Chloe makan siang habis dan PR sudah selesai.', lang: 'id',
    },
  ];
}
