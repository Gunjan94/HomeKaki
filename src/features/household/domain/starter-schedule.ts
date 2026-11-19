import type { TaskDraft, TaskRepeat } from '@/core/contracts/tasks';
import type { CareProfile, CultureId, HomeType } from '@/core/session/types';

/** A3 — the bits of the household profile that shape the starter weekly schedule. */
export interface StarterProfile {
  readonly homeType: HomeType;
  readonly cultures: readonly CultureId[];
  readonly care: CareProfile;
  readonly restDayOfWeek?: number;
}

type When = 'daily' | 'weekdays' | readonly number[];

interface Template {
  readonly key: string;
  readonly icon: string;
  readonly time?: string;
  readonly when: When;
  readonly applies: (p: StarterProfile) => boolean;
}

const always = () => true;

const TEMPLATES: readonly Template[] = [
  { key: 'petFeed', icon: '🐾', time: '07:00', when: 'daily', applies: (p) => p.care.pets },
  { key: 'childSchoolPrep', icon: '🎒', time: '06:30', when: 'weekdays', applies: (p) => p.care.children },
  { key: 'garden', icon: '🪴', time: '07:30', when: 'daily', applies: (p) => p.homeType === 'landed' },
  { key: 'elderlyMeds', icon: '💊', time: '08:00', when: 'daily', applies: (p) => p.care.elderly },
  { key: 'sweepMop', icon: '🧹', time: '09:00', when: 'daily', applies: always },
  { key: 'laundry', icon: '🧺', time: '10:00', when: [1, 4], applies: always },
  { key: 'bathrooms', icon: '🚿', time: '11:00', when: [6], applies: always },
  { key: 'corridor', icon: '🚪', time: '11:30', when: [3], applies: (p) => p.homeType === 'hdb' },
  { key: 'porch', icon: '🚗', time: '11:30', when: [3], applies: (p) => p.homeType === 'landed' },
  { key: 'childSnack', icon: '🍎', time: '15:30', when: 'weekdays', applies: (p) => p.care.children },
  { key: 'elderlyWalk', icon: '🚶', time: '16:30', when: 'daily', applies: (p) => p.care.elderly },
  { key: 'cookDinner', icon: '🍳', time: '18:00', when: 'daily', applies: always },
  { key: 'petWalk', icon: '🐕', time: '19:00', when: 'daily', applies: (p) => p.care.pets },
  { key: 'dishes', icon: '🍽️', time: '20:00', when: 'daily', applies: always },
  { key: 'rubbish', icon: '🗑️', time: '20:30', when: 'daily', applies: always },
];

export const STARTER_KEYS: readonly string[] = TEMPLATES.map((t) => t.key);

const EN_TITLES: Readonly<Record<string, string>> = {
  petFeed: 'Feed the pet',
  childSchoolPrep: 'Prepare school bag & uniform',
  garden: 'Water the garden',
  elderlyMeds: 'Morning medicine for grandparent',
  sweepMop: 'Sweep & mop the floors',
  laundry: 'Laundry & ironing',
  bathrooms: 'Clean the bathrooms',
  corridor: 'Wipe the gate & corridor shoe rack',
  porch: 'Wash the porch & car',
  childSnack: 'After-school snack',
  elderlyWalk: 'Afternoon walk with grandparent',
  cookDinner: 'Cook dinner',
  petWalk: 'Walk the dog',
  dishes: 'Wash dishes & wipe kitchen',
  rubbish: 'Take out the rubbish',
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const WEEKDAYS = [1, 2, 3, 4, 5] as const;

function repeatFor(when: When, restDay: number | undefined): TaskRepeat {
  if (restDay === undefined) {
    if (when === 'daily') return { kind: 'daily' };
    if (when === 'weekdays') return { kind: 'weekdays' };
    return { kind: 'weekly', daysOfWeek: [...when] };
  }
  const days = when === 'daily' ? ALL_DAYS : when === 'weekdays' ? WEEKDAYS : when;
  const working = days.filter((d) => d !== restDay);
  if (working.length > 0) return { kind: 'weekly', daysOfWeek: working };
  // a weekly chore that only fell on the rest day moves to the day before
  return { kind: 'weekly', daysOfWeek: [(restDay + 6) % 7] };
}

export interface StarterOptions {
  readonly createdBy: string;
  readonly lang?: string;
  /** Localised title for a template key; defaults to English. */
  readonly label?: (key: string) => string;
}

/** Pure: household profile → starter weekly task drafts (sorted by time). The owner can edit or untick them. */
export function profileToStarterTasks(profile: StarterProfile, options: StarterOptions): TaskDraft[] {
  const label = options.label ?? ((k: string) => EN_TITLES[k] ?? k);
  const lang = options.lang ?? 'en';
  return TEMPLATES.filter((t) => t.applies(profile))
    .map<TaskDraft>((t) => ({
      title: label(t.key),
      lang,
      icon: t.icon,
      repeat: repeatFor(t.when, profile.restDayOfWeek),
      time: t.time,
      templateId: `starter.${t.key}`,
      createdBy: options.createdBy,
      source: 'starter',
    }))
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'));
}
