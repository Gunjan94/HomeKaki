import { addToShopping } from '@/core/contracts/shopping';
import { createTask, removeTask } from '@/core/contracts/tasks';
import { now, todayKey } from '@/core/data/clock';
import { createPersistedStore } from '@/core/data/persisted-store';
import { can } from '@/core/session/permissions';
import type { Role } from '@/core/session/types';

import { ALL_ITEMS } from './data/packs';
import { planFestival, planStanding, type AcceptRecord, type Plan, type PlannedTask } from './domain/accept';
import { findOccurrence } from './domain/calendar';
import {
  applyItemEdit, findTemplate, resetItem, resolveItem, resolveItems, setItemEnabled, togglePack, validateItemEdit,
  type ItemEditResult, type Overrides,
} from './domain/packs';
import type { PackId, Translate } from './domain/types';

export interface CultureData {
  /** null = follow household.cultures until an employer changes the selection. */
  readonly enabledPacks: readonly PackId[] | null;
  readonly overrides: Overrides;
  readonly accepted: Readonly<Record<string, AcceptRecord>>;
}

export interface Actor {
  readonly id: string;
  readonly role: Role;
}

export interface AcceptBy {
  readonly memberId: string;
  readonly role: Role;
  readonly lang: string;
  readonly t: Translate;
}

type Forbidden = 'forbidden';

export interface AcceptResult {
  readonly tasks: number;
  readonly shopping: number;
  readonly failed: number;
}

export interface CultureActions {
  setPackEnabled: (pack: PackId, on: boolean, householdCultures: readonly PackId[], actor: Actor) => boolean;
  setItemEnabled: (itemId: string, on: boolean, actor: Actor) => boolean;
  editItem: (itemId: string, input: { title: string; daysBefore: string }, lang: string, actor: Actor) => ItemEditResult | Forbidden;
  resetItem: (itemId: string, actor: Actor) => boolean;
  acceptFestival: (occurrenceId: string, by: AcceptBy) => AcceptResult | Forbidden;
  acceptStanding: (itemId: string, by: AcceptBy) => boolean;
}

const seed = (): CultureData => ({
  enabledPacks: null,
  overrides: {
    'cn-reunion-dinner': {
      title: { text: "Cook the reunion dinner — steamed fish and Ah Ma's black chicken soup", lang: 'en' },
    },
  },
  accepted: {},
});

function run(plan: Plan): { records: Record<string, AcceptRecord>; result: AcceptResult } {
  const ids: Record<string, string[]> = {};
  const failedKeys = new Set<string>();
  let tasks = 0;
  let shopping = 0;
  const track = (key: string, id: string | null) => {
    if (id) ids[key] = [...(ids[key] ?? []), id];
    else failedKeys.add(key);
  };
  for (const p of plan.tasks) {
    const id = createTask(p.draft);
    track(p.key, id);
    if (id) tasks += 1;
  }
  for (const p of plan.shopping) {
    const id = addToShopping(p.request);
    track(p.key, id);
    if (id) shopping += 1;
  }
  // A key is all-or-nothing: roll back what a half-created item made, so a retry doesn't duplicate it.
  for (const key of failedKeys) {
    for (const id of ids[key] ?? []) if (removeTask(id)) tasks -= 1;
  }
  const at = now().toISOString();
  const records: Record<string, AcceptRecord> = {};
  for (const [key, list] of Object.entries(ids)) if (!failedKeys.has(key)) records[key] = { ids: list, at };
  return { records, result: { tasks, shopping, failed: failedKeys.size } };
}

const mayConfigure = (role: Role) => can(role, 'culture.configure');

export const useCultureStore = createPersistedStore<CultureData, CultureActions>('culture', seed, (set, get) => ({
  setPackEnabled: (pack, on, householdCultures, actor) => {
    if (!mayConfigure(actor.role)) return false;
    set({ enabledPacks: togglePack(get().enabledPacks, householdCultures, pack, on) });
    return true;
  },
  setItemEnabled: (itemId, on, actor) => {
    if (!mayConfigure(actor.role) || !findTemplate(itemId)) return false;
    set({ overrides: setItemEnabled(get().overrides, itemId, on) });
    return true;
  },
  editItem: (itemId, input, lang, actor) => {
    if (!mayConfigure(actor.role)) return 'forbidden';
    const result = validateItemEdit(input, lang);
    if (result.ok && findTemplate(itemId)) set({ overrides: applyItemEdit(get().overrides, itemId, result.edit) });
    return result;
  },
  resetItem: (itemId, actor) => {
    if (!mayConfigure(actor.role)) return false;
    set({ overrides: resetItem(get().overrides, itemId) });
    return true;
  },
  acceptFestival: (occurrenceId, by) => {
    if (!mayConfigure(by.role)) return 'forbidden';
    const occ = findOccurrence(occurrenceId);
    if (!occ) return { tasks: 0, shopping: 0, failed: 0 };
    const items = resolveItems(ALL_ITEMS.filter((i) => i.pack === occ.pack), get().overrides);
    const plan = planFestival(occ, items, { ...by, today: todayKey(), accepted: get().accepted });
    const { records, result } = run(plan);
    set({ accepted: { ...get().accepted, ...records } });
    return result;
  },
  acceptStanding: (itemId, by) => {
    if (!mayConfigure(by.role)) return false;
    const tpl = findTemplate(itemId);
    const planned: PlannedTask | null = tpl
      ? planStanding(resolveItem(tpl, get().overrides[itemId]), { ...by, today: todayKey(), accepted: get().accepted })
      : null;
    if (!planned) return false;
    const { records, result } = run({ tasks: [planned], shopping: [] });
    set({ accepted: { ...get().accepted, ...records } });
    return result.tasks > 0;
  },
}));
