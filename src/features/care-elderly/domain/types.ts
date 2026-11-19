export type Diet = 'soft' | 'lowSalt' | 'diabetic' | 'other';
export const DIETS: readonly Diet[] = ['soft', 'lowSalt', 'diabetic', 'other'];

export interface Range {
  readonly min?: number;
  readonly max?: number;
}

export type ReadingKind = 'bp' | 'sugar' | 'temperature' | 'weight';
export const READING_KINDS: readonly ReadingKind[] = ['bp', 'sugar', 'temperature', 'weight'];

/** Family-set out-of-range limits. Blood pressure has two ranges (systolic / diastolic). */
export interface Thresholds {
  readonly bpSys: Range;
  readonly bpDia: Range;
  readonly sugar: Range;
  readonly temperature: Range;
  readonly weight: Range;
}

export interface DoctorContact {
  readonly doctorName?: string;
  readonly doctorPhone?: string;
  readonly clinicName?: string;
  readonly clinicPhone?: string;
}

export interface ElderlyProfile {
  readonly id: string;
  readonly name: string;
  readonly lang: string;
  readonly avatarEmoji: string;
  readonly memberId?: string;
  readonly conditions: readonly string[];
  readonly allergies: readonly string[];
  readonly diets: readonly Diet[];
  readonly dietNote?: string;
  readonly mobilityAids: readonly string[];
  readonly contacts: DoctorContact;
  readonly thresholds: Thresholds;
}

export type FoodTiming = 'before' | 'after' | 'any';
export const FOOD_TIMINGS: readonly FoodTiming[] = ['before', 'after', 'any'];

export interface Medication {
  readonly id: string;
  readonly elderlyId: string;
  readonly name: string;
  readonly lang: string;
  readonly dose: string;
  readonly times: readonly string[]; // "HH:mm"
  readonly food: FoodTiming;
  readonly photoUri?: string;
  /** Units left (e.g. tablets). Undefined = not tracked. */
  readonly stock?: number;
  readonly unitsPerDose: number;
  readonly lowAt?: number;
  readonly restockRequestedAt?: string;
  readonly active: boolean;
  /** ISO time the medicine was added; doses scheduled before it never existed. Undefined on older medicines. */
  readonly startedAt?: string;
}

export interface DoseRecord {
  readonly id: string;
  readonly medicationId: string;
  readonly elderlyId: string;
  readonly dateKey: string;
  readonly time: string;
  readonly givenAt: string;
  readonly givenBy: string;
  /** Units actually taken off stock (the decrement is clamped at 0); undefined on older records. */
  readonly stockUsed?: number;
}

export type MealTag = 'sugary' | 'salty' | 'hard' | 'fried';
export const MEAL_TAGS: readonly MealTag[] = ['sugary', 'salty', 'hard', 'fried'];

export interface MealLog {
  readonly id: string;
  readonly elderlyId: string;
  readonly kind: 'meal' | 'fluid';
  readonly text: string;
  readonly lang: string;
  readonly tags: readonly MealTag[];
  readonly amountMl?: number;
  readonly warnings: readonly Diet[];
  readonly at: string;
  readonly loggedBy: string;
}

export interface HealthReading {
  readonly id: string;
  readonly elderlyId: string;
  readonly kind: ReadingKind;
  readonly value: number;
  /** Diastolic, for blood pressure only. */
  readonly value2?: number;
  readonly at: string;
  readonly loggedBy: string;
}

export type AppointmentPlace = 'polyclinic' | 'hospital' | 'gp';
export const APPOINTMENT_PLACES: readonly AppointmentPlace[] = ['polyclinic', 'hospital', 'gp'];

export type BringKey = 'nric' | 'apptCard' | 'medList';
export const DEFAULT_BRING: readonly BringKey[] = ['nric', 'apptCard', 'medList'];

export interface ChecklistItem {
  readonly id: string;
  readonly key?: BringKey;
  readonly text?: string;
  readonly done: boolean;
}

export interface Appointment {
  readonly id: string;
  readonly elderlyId: string;
  readonly place: AppointmentPlace;
  readonly clinicName: string;
  readonly lang: string;
  readonly at: string;
  readonly transport?: string;
  readonly checklist: readonly ChecklistItem[];
  readonly attended: boolean;
}

export type RoutineKind = 'bathing' | 'toileting' | 'walk' | 'physio';
export const ROUTINE_KINDS: readonly RoutineKind[] = ['bathing', 'toileting', 'walk', 'physio'];

export interface CareRoutine {
  readonly id: string;
  readonly elderlyId: string;
  readonly kind: RoutineKind;
  readonly time?: string;
  readonly note?: string;
  readonly lang: string;
  readonly photoUri?: string;
  /** Set when the tasks feature accepted the routine; Today then shows it via tasks. */
  readonly taskId?: string;
}

export interface RoutineDone {
  readonly routineId: string;
  readonly dateKey: string;
  readonly by: string;
}

/** 1 = poor, 2 = okay, 3 = good. */
export type Face = 1 | 2 | 3;
export type IncidentKind = 'fall' | 'dizziness' | 'other';
export const INCIDENT_KINDS: readonly IncidentKind[] = ['fall', 'dizziness', 'other'];

export interface Incident {
  readonly kind: IncidentKind;
  readonly note: string;
  readonly lang: string;
}

export interface WellbeingCheck {
  readonly id: string;
  readonly elderlyId: string;
  readonly dateKey: string;
  readonly mood?: Face;
  readonly sleep?: Face;
  readonly appetite?: Face;
  readonly incident?: Incident;
  readonly at: string;
  readonly by: string;
}
