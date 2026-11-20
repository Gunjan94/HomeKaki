import type { IconName } from '@/core/ui/icons/paths';
import { daysBetween } from './dates';
import { ANY_SLOT, dutiesForPetType, dutySlots, isDutyDue, type CareDuty } from './duties';
import { nextGroomingDue } from './schedule';
import type { GroomKind, MedKind } from './schemas';
import type { PetData } from './types';

interface Base {
  readonly id: string;
  readonly petId: string;
  readonly refId: string;
  readonly time?: string;
  readonly done: boolean;
}

export type PlanEntry =
  | (Base & { readonly kind: 'feed'; readonly food: string; readonly portion: string; readonly lang: string })
  | (Base & { readonly kind: 'duty'; readonly duty: CareDuty; readonly icon: IconName; readonly slot: string })
  | (Base & { readonly kind: 'grooming'; readonly groom: GroomKind; readonly overdue: boolean })
  | (Base & { readonly kind: 'medication'; readonly med: MedKind; readonly name: string; readonly lang: string; readonly overdue: boolean })
  | (Base & { readonly kind: 'appointment'; readonly reason: string; readonly clinic: string; readonly lang: string });

/** Everything the household should do for its pets on `today` — the source for Today items and the schedule screen. */
export function buildDayPlan(data: PetData, today: string): PlanEntry[] {
  const petIds = new Set(data.pets.map((p) => p.id));
  const out: PlanEntry[] = [];

  for (const f of data.feedings) {
    if (!petIds.has(f.petId)) continue;
    const done = data.feedLogs.some((l) => l.scheduleId === f.id && l.date === today);
    out.push({ kind: 'feed', id: `feed:${f.id}:${today}`, petId: f.petId, refId: f.id, time: f.time, done, food: f.food, portion: f.portion, lang: f.lang });
  }

  for (const pet of data.pets) {
    for (const plan of dutiesForPetType(pet.type)) {
      const logs = data.careLogs.filter((l) => l.petId === pet.id && l.duty === plan.duty);
      const lastBefore = logs.filter((l) => l.date < today).map((l) => l.date).sort().at(-1);
      const doneToday = logs.some((l) => l.date === today);
      if (!doneToday && !isDutyDue(plan, today, lastBefore)) continue;
      for (const slot of dutySlots(plan)) {
        const done = logs.some((l) => l.date === today && l.slot === slot);
        out.push({
          kind: 'duty', id: `duty:${pet.id}:${plan.duty}:${slot}:${today}`, petId: pet.id, refId: pet.id,
          time: slot === ANY_SLOT ? undefined : slot, done, duty: plan.duty, icon: plan.icon, slot,
        });
      }
    }
  }

  for (const g of data.grooming) {
    if (!petIds.has(g.petId)) continue;
    const doneToday = g.lastDone === today;
    const due = nextGroomingDue(g);
    if (!doneToday && daysBetween(today, due) > 0) continue;
    out.push({ kind: 'grooming', id: `groom:${g.id}:${today}`, petId: g.petId, refId: g.id, done: doneToday, groom: g.kind, overdue: !doneToday && due < today });
  }

  for (const m of data.medications) {
    if (!petIds.has(m.petId)) continue;
    const doneToday = m.lastDone === today;
    if (!doneToday && (!m.active || daysBetween(today, m.nextDue) > 0)) continue;
    out.push({ kind: 'medication', id: `med:${m.id}:${today}`, petId: m.petId, refId: m.id, done: doneToday, med: m.kind, name: m.name, lang: m.lang, overdue: !doneToday && m.nextDue < today });
  }

  for (const a of data.appointments) {
    if (!petIds.has(a.petId) || a.date !== today) continue;
    out.push({ kind: 'appointment', id: `appt:${a.id}`, petId: a.petId, refId: a.id, time: a.time, done: a.done, reason: a.reason, clinic: a.clinic, lang: a.lang });
  }

  return out.sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'));
}
