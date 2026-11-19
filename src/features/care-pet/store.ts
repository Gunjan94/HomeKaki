import type { z } from 'zod';

import { notifyFamily } from '@/core/alerts/store';
import { addToShopping } from '@/core/contracts/shopping';
import { now, toDateKey, todayKey } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { can, type Action } from '@/core/session/permissions';
import type { Role } from '@/core/session/types';
import type { CareDuty } from './domain/duties';
import { healthAlertSeverity, SYMPTOM_ICONS } from './domain/health';
import { completeMedication, remindersToSend, upcomingReminders, type Reminder } from './domain/schedule';
import {
  appointmentInputSchema, feedingInputSchema, groomingInputSchema, healthNoteInputSchema, invalidFields,
  medicationInputSchema, petInputSchema, supplyInputSchema,
} from './domain/schemas';
import type { Pet, PetData } from './domain/types';
import { seedPetData } from './seed';

/** Labels the store needs for alerts; screens pass already-localised strings. */
export interface HealthAlertText {
  readonly title: string;
  readonly titleLang: string;
  readonly body?: string;
}

export interface Actor {
  readonly id: string;
  readonly role: Role;
}

export type PetError = 'forbidden' | 'notFound' | 'invalid' | 'unavailable';
export type PetResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: PetError; readonly fields?: readonly string[] };

export interface PetActions {
  addPet: (input: unknown, actor: Actor) => PetResult;
  updatePet: (id: string, input: unknown, actor: Actor) => PetResult;
  removePet: (id: string, actor: Actor) => PetResult;
  addFeeding: (input: unknown, actor: Actor) => PetResult;
  setFeedingPhoto: (id: string, photoUri: string | undefined, actor: Actor) => PetResult;
  removeFeeding: (id: string, actor: Actor) => PetResult;
  logFed: (scheduleId: string, actor: Actor) => PetResult;
  logCare: (petId: string, duty: CareDuty, slot: string, actor: Actor) => PetResult;
  addGrooming: (input: unknown, actor: Actor) => PetResult;
  markGroomed: (id: string, actor: Actor) => PetResult;
  removeGrooming: (id: string, actor: Actor) => PetResult;
  addMedication: (input: unknown, actor: Actor) => PetResult;
  markMedicationDone: (id: string, actor: Actor) => PetResult;
  removeMedication: (id: string, actor: Actor) => PetResult;
  addAppointment: (input: unknown, actor: Actor) => PetResult;
  completeAppointment: (id: string, actor: Actor) => PetResult;
  removeAppointment: (id: string, actor: Actor) => PetResult;
  addHealthNote: (input: unknown, actor: Actor, alert: HealthAlertText) => PetResult;
  reportLowSupply: (input: unknown, actor: Actor) => PetResult;
  sendDueReminders: (label: (r: Reminder) => string, lang: string, actor: Actor) => number;
}

export type PetState = PetData & PetActions;

const stamp = () => now().toISOString();
const ok = (value: string): PetResult => ({ ok: true, value });
const FORBIDDEN: PetResult = { ok: false, error: 'forbidden' };
const NOT_FOUND: PetResult = { ok: false, error: 'notFound' };
const UNAVAILABLE: PetResult = { ok: false, error: 'unavailable' };

type Parsed<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly result: PetResult };

function parse<T>(schema: z.ZodType<T>, input: unknown): Parsed<T> {
  const r = schema.safeParse(input);
  return r.success
    ? { ok: true, data: r.data }
    : { ok: false, result: { ok: false, error: 'invalid', fields: [...invalidFields(r.error)] } };
}

export const usePetStore = createPersistedStore<PetData, PetActions>('carePet', seedPetData, (set, get) => {
  const denied = (actor: Actor, action: Action) => !can(actor.role, action);
  const hasPet = (petId: string) => get().pets.some((p) => p.id === petId);
  const has = (xs: readonly { id: string }[], id: string) => xs.some((x) => x.id === id);

  return {
    addPet: (input, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      const p = parse(petInputSchema, input);
      if (!p.ok) return p.result;
      const pet: Pet = { ...p.data, id: newId('pet') };
      set({ pets: [...get().pets, pet] });
      return ok(pet.id);
    },
    updatePet: (id, input, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!hasPet(id)) return NOT_FOUND;
      const p = parse(petInputSchema, input);
      if (!p.ok) return p.result;
      set({ pets: get().pets.map((x) => (x.id === id ? { ...p.data, id } : x)) });
      return ok(id);
    },
    removePet: (id, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!hasPet(id)) return NOT_FOUND;
      const s = get();
      const keep = <T extends { petId: string }>(xs: readonly T[]) => xs.filter((x) => x.petId !== id);
      set({
        pets: s.pets.filter((p) => p.id !== id),
        feedings: keep(s.feedings), feedLogs: keep(s.feedLogs), careLogs: keep(s.careLogs), grooming: keep(s.grooming),
        medications: keep(s.medications), appointments: keep(s.appointments), healthNotes: keep(s.healthNotes),
      });
      return ok(id);
    },

    addFeeding: (input, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      const p = parse(feedingInputSchema, input);
      if (!p.ok) return p.result;
      if (!hasPet(p.data.petId)) return NOT_FOUND;
      const id = newId('pf');
      set({ feedings: [...get().feedings, { ...p.data, id }] });
      return ok(id);
    },
    setFeedingPhoto: (id, photoUri, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!has(get().feedings, id)) return NOT_FOUND;
      set({ feedings: get().feedings.map((f) => (f.id === id ? { ...f, photoUri } : f)) });
      return ok(id);
    },
    removeFeeding: (id, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!has(get().feedings, id)) return NOT_FOUND;
      set({ feedings: get().feedings.filter((f) => f.id !== id) });
      return ok(id);
    },
    logFed: (scheduleId, actor) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      const s = get();
      const schedule = s.feedings.find((f) => f.id === scheduleId);
      if (!schedule) return NOT_FOUND;
      const date = todayKey();
      const existing = s.feedLogs.find((l) => l.scheduleId === scheduleId && l.date === date);
      if (existing) return ok(existing.id);
      const log = { id: newId('pfl'), scheduleId, petId: schedule.petId, date, at: stamp(), byMemberId: actor.id };
      set({ feedLogs: [...s.feedLogs, log] });
      return ok(log.id);
    },

    logCare: (petId, duty, slot, actor) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      if (!hasPet(petId)) return NOT_FOUND;
      const s = get();
      const date = todayKey();
      const existing = s.careLogs.find((l) => l.petId === petId && l.duty === duty && l.slot === slot && l.date === date);
      if (existing) return ok(existing.id);
      const log = { id: newId('pcl'), petId, duty, slot, date, at: stamp(), byMemberId: actor.id };
      set({ careLogs: [...s.careLogs, log] });
      return ok(log.id);
    },

    addGrooming: (input, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      const p = parse(groomingInputSchema, input);
      if (!p.ok) return p.result;
      if (!hasPet(p.data.petId)) return NOT_FOUND;
      const id = newId('pg');
      set({ grooming: [...get().grooming, { ...p.data, id, createdOn: todayKey() }] });
      return ok(id);
    },
    markGroomed: (id, actor) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      if (!has(get().grooming, id)) return NOT_FOUND;
      set({ grooming: get().grooming.map((g) => (g.id === id ? { ...g, lastDone: todayKey() } : g)) });
      return ok(id);
    },
    removeGrooming: (id, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!has(get().grooming, id)) return NOT_FOUND;
      set({ grooming: get().grooming.filter((g) => g.id !== id) });
      return ok(id);
    },

    addMedication: (input, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      const p = parse(medicationInputSchema, input);
      if (!p.ok) return p.result;
      if (!hasPet(p.data.petId)) return NOT_FOUND;
      const id = newId('pm');
      set({ medications: [...get().medications, { ...p.data, id, active: true }] });
      return ok(id);
    },
    markMedicationDone: (id, actor) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      if (!has(get().medications, id)) return NOT_FOUND;
      set({ medications: get().medications.map((m) => (m.id === id && m.active ? completeMedication(m, todayKey()) : m)) });
      return ok(id);
    },
    removeMedication: (id, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!has(get().medications, id)) return NOT_FOUND;
      set({ medications: get().medications.filter((m) => m.id !== id) });
      return ok(id);
    },

    addAppointment: (input, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      const p = parse(appointmentInputSchema, input);
      if (!p.ok) return p.result;
      if (!hasPet(p.data.petId)) return NOT_FOUND;
      const id = newId('pa');
      set({ appointments: [...get().appointments, { ...p.data, id, done: false }] });
      return ok(id);
    },
    completeAppointment: (id, actor) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      if (!has(get().appointments, id)) return NOT_FOUND;
      set({ appointments: get().appointments.map((a) => (a.id === id ? { ...a, done: true } : a)) });
      return ok(id);
    },
    removeAppointment: (id, actor) => {
      if (denied(actor, 'care.configure')) return FORBIDDEN;
      if (!has(get().appointments, id)) return NOT_FOUND;
      set({ appointments: get().appointments.filter((a) => a.id !== id) });
      return ok(id);
    },

    addHealthNote: (input, actor, alert) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      const p = parse(healthNoteInputSchema, input);
      if (!p.ok) return p.result;
      if (!hasPet(p.data.petId)) return NOT_FOUND;
      const id = newId('ph');
      const alertId = notifyFamily({
        source: 'carePet', severity: healthAlertSeverity(p.data.symptom), icon: SYMPTOM_ICONS[p.data.symptom],
        title: alert.title, titleLang: alert.titleLang, body: alert.body, href: '/care-pet/health', fromMemberId: actor.id,
      });
      set({ healthNotes: [{ ...p.data, id, at: stamp(), byMemberId: actor.id, alertId }, ...get().healthNotes] });
      return ok(id);
    },

    reportLowSupply: (input, actor) => {
      if (denied(actor, 'care.log')) return FORBIDDEN;
      const p = parse(supplyInputSchema, input);
      if (!p.ok) return p.result;
      const id = addToShopping({
        name: p.data.name, lang: p.data.lang, quantity: p.data.quantity, category: 'pet', requestedBy: actor.id, source: 'carePet',
      });
      return id ? ok(id) : UNAVAILABLE;
    },

    sendDueReminders: (label, lang, actor) => {
      if (denied(actor, 'care.log')) return 0;
      const s = get();
      const due = remindersToSend(upcomingReminders(s, toDateKey(now())), s.remindedKeys);
      for (const r of due) {
        notifyFamily({
          source: 'carePet', severity: r.state === 'overdue' ? 'warning' : 'info', icon: r.kind === 'licence' ? '📄' : '💊',
          title: label(r), titleLang: lang, href: `/care-pet/${r.petId}`,
        });
      }
      if (due.length > 0) set({ remindedKeys: [...s.remindedKeys, ...due.map((r) => r.key)] });
      return due.length;
    },
  };
});
