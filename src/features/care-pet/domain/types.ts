import type { CareDuty } from './duties';
import type { GroomKind, MedKind, PetType, Symptom } from './schemas';

export interface Pet {
  readonly id: string;
  readonly name: string;
  readonly type: PetType;
  readonly breed?: string;
  readonly diet?: string;
  readonly allergies: readonly string[];
  readonly vetClinic?: string;
  readonly vetPhone?: string;
  readonly microchip?: string;
  readonly lang: string;
}

export interface FeedingSchedule {
  readonly id: string;
  readonly petId: string;
  readonly time: string;
  readonly food: string;
  readonly portion: string;
  readonly photoUri?: string;
  readonly lang: string;
}

export interface FeedLog {
  readonly id: string;
  readonly scheduleId: string;
  readonly petId: string;
  readonly date: string;
  readonly at: string;
  readonly byMemberId: string;
}

export interface CareLog {
  readonly id: string;
  readonly petId: string;
  readonly duty: CareDuty;
  /** Slot time ("07:30") for multi-per-day duties such as walks, or "any". */
  readonly slot: string;
  readonly date: string;
  readonly at: string;
  readonly byMemberId: string;
}

export interface Grooming {
  readonly id: string;
  readonly petId: string;
  readonly kind: GroomKind;
  readonly everyWeeks: number;
  readonly lastDone?: string;
  readonly createdOn: string;
}

export interface Medication {
  readonly id: string;
  readonly petId: string;
  readonly kind: MedKind;
  readonly name: string;
  readonly dose?: string;
  readonly everyDays: number;
  readonly nextDue: string;
  readonly lastDone?: string;
  readonly active: boolean;
  readonly lang: string;
}

export interface Appointment {
  readonly id: string;
  readonly petId: string;
  readonly date: string;
  readonly time: string;
  readonly clinic: string;
  readonly reason: string;
  readonly lang: string;
  readonly done: boolean;
}

export interface HealthNote {
  readonly id: string;
  readonly petId: string;
  readonly symptom: Symptom;
  readonly text: string;
  readonly lang: string;
  readonly at: string;
  readonly byMemberId: string;
  readonly alertId?: string;
}

export interface PetData {
  readonly pets: readonly Pet[];
  readonly feedings: readonly FeedingSchedule[];
  readonly feedLogs: readonly FeedLog[];
  readonly careLogs: readonly CareLog[];
  readonly grooming: readonly Grooming[];
  readonly medications: readonly Medication[];
  readonly appointments: readonly Appointment[];
  readonly healthNotes: readonly HealthNote[];
  /** `${medicationId}:${nextDue}` keys already sent to family, so reminders fire once. */
  readonly remindedKeys: readonly string[];
}
