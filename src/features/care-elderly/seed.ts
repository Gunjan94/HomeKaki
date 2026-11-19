import { now, toDateKey } from '@/core/data/clock';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { buildChecklist } from './domain/appointments';
import { scheduledDoses, timeOnDate } from './domain/doses';
import { DEFAULT_THRESHOLDS } from './domain/readings';
import type {
  Appointment, CareRoutine, DoseRecord, ElderlyProfile, HealthReading, MealLog, Medication, RoutineDone, WellbeingCheck,
} from './domain/types';

export const DEMO_ELDERLY_ID = 'el_ahma';

export interface CareElderlyData {
  readonly profiles: readonly ElderlyProfile[];
  readonly medications: readonly Medication[];
  readonly doses: readonly DoseRecord[];
  readonly meals: readonly MealLog[];
  readonly readings: readonly HealthReading[];
  readonly appointments: readonly Appointment[];
  readonly routines: readonly CareRoutine[];
  readonly routineDone: readonly RoutineDone[];
  readonly wellbeing: readonly WellbeingCheck[];
  /** Doses already reported to the family as missed (so each alerts once). */
  readonly alertedDoseKeys: readonly string[];
}

const day = (offset: number, base: Date) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
const at = (offset: number, hh: number, mm: number, base: Date) => {
  const d = day(offset, base);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm).toISOString();
};

/** Demo data for Ah Ma (the household's viewer member), generated relative to now(). */
export function seedCareElderly(): CareElderlyData {
  const base = now();
  const el = DEMO_ELDERLY_ID;
  const helper = DEMO_IDS.helper;
  const medications: Medication[] = [
    {
      id: 'med_metformin', elderlyId: el, name: 'Metformin 500 mg', lang: 'en', dose: '1 tablet', times: ['08:00', '20:00'],
      food: 'after', stock: 24, unitsPerDose: 1, lowAt: 6, active: true,
    },
    {
      id: 'med_amlodipine', elderlyId: el, name: 'Amlodipine 5 mg', lang: 'en', dose: '1 tablet', times: ['08:00'],
      food: 'any', stock: 8, unitsPerDose: 1, lowAt: 7, active: true,
    },
  ];
  const yesterday = toDateKey(day(-1, base));
  const today = toDateKey(base);
  const givenToday = scheduledDoses(medications, today).filter(
    (d) => d.medicationId === 'med_metformin' && timeOnDate(d.dateKey, d.time).getTime() <= base.getTime(),
  );
  const doses: DoseRecord[] = [...scheduledDoses(medications, yesterday), ...givenToday].map((d, i) => ({
    id: `dose_seed_${i}`, medicationId: d.medicationId, elderlyId: el, dateKey: d.dateKey, time: d.time,
    givenAt: timeOnDate(d.dateKey, d.time).toISOString(), givenBy: helper,
  }));
  const sys = [128, 135, 131, 146, 132, 129, 134];
  const dia = [78, 82, 80, 92, 81, 79, 83];
  const sugar = [6.1, 7.2, 6.8, 8.4, 6.5, 11.2, 7.0];
  const readings: HealthReading[] = sys.flatMap((s, i) => [
    { id: `rd_bp_${i}`, elderlyId: el, kind: 'bp' as const, value: s, value2: dia[i], at: at(i - 7, 8, 30, base), loggedBy: helper },
    { id: `rd_sugar_${i}`, elderlyId: el, kind: 'sugar' as const, value: sugar[i], at: at(i - 7, 7, 45, base), loggedBy: helper },
  ]);
  return {
    profiles: [
      {
        id: el, name: 'Ah Ma', lang: 'en', avatarEmoji: '👵', memberId: DEMO_IDS.viewer,
        conditions: ['Type 2 diabetes', 'High blood pressure', 'Knee arthritis'], allergies: ['Penicillin'],
        diets: ['diabetic', 'lowSalt', 'soft'], mobilityAids: ['Walking stick'],
        contacts: { doctorName: 'Dr Lim Hui Min', clinicName: 'Tampines Polyclinic', clinicPhone: '+65 6643 6969' },
        thresholds: DEFAULT_THRESHOLDS,
      },
    ],
    medications,
    doses,
    meals: [
      {
        id: 'meal_seed_1', elderlyId: el, kind: 'meal', text: 'Fish porridge', lang: 'en', tags: [], warnings: [],
        at: at(0, 7, 30, base), loggedBy: helper,
      },
      {
        id: 'meal_seed_2', elderlyId: el, kind: 'fluid', text: 'Warm water', lang: 'en', tags: [], warnings: [], amountMl: 250,
        at: at(0, 7, 35, base), loggedBy: helper,
      },
    ],
    readings,
    appointments: [
      {
        id: 'appt_seed_1', elderlyId: el, place: 'polyclinic', clinicName: 'Tampines Polyclinic', lang: 'en', at: at(3, 9, 30, base),
        transport: 'Taxi from void deck, wheelchair in boot', checklist: buildChecklist(['Blood sugar logbook']), attended: false,
      },
    ],
    routines: [
      { id: 'rt_seed_bath', elderlyId: el, kind: 'bathing', time: '10:00', lang: 'en', note: 'Use the shower chair' },
      { id: 'rt_seed_walk', elderlyId: el, kind: 'walk', time: '17:00', lang: 'en', note: 'Around the block, with stick' },
    ],
    routineDone: [],
    wellbeing: [
      { id: 'wb_seed_1', elderlyId: el, dateKey: yesterday, mood: 3, sleep: 2, appetite: 3, at: at(-1, 20, 0, base), by: helper },
    ],
    alertedDoseKeys: [],
  };
}
