import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type Resettable = { reset: () => void };
const registry = new Map<string, Resettable>();

export type SetData<D> = (partial: Partial<D>) => void;

/**
 * Create a zustand store persisted to AsyncStorage under `homekaki:<key>`.
 * `initial` returns the data (seed); `actions` builds the action functions.
 * Every store registers a reset so demo mode can wipe and re-seed all data.
 * State is immutable: actions must always set new objects/arrays.
 */
export function createPersistedStore<D extends object, A extends object>(
  key: string,
  initial: () => D,
  actions: (set: SetData<D>, get: () => D & A) => A,
): UseBoundStore<StoreApi<D & A>> {
  const store = create<D & A>()(
    persist(
      (set, get) => ({ ...initial(), ...actions((p) => set(p as Partial<D & A>), get) }),
      {
        name: `homekaki:${key}`,
        storage: createJSONStorage(() => AsyncStorage),
        version: 1,
        partialize: (s) => {
          const data: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(s)) if (typeof v !== 'function') data[k] = v;
          return data as unknown as D & A;
        },
      },
    ),
  );
  registry.set(key, { reset: () => store.setState({ ...initial() } as Partial<D & A>) });
  return store;
}

/** Reset every registered store to its initial (seeded) state. */
export function resetAllStores(): void {
  registry.forEach((s) => s.reset());
}

export function registeredStoreKeys(): string[] {
  return [...registry.keys()];
}
