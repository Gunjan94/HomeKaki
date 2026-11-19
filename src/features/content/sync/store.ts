import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import {
  dueEntries, enqueueEntry, markFailed, markSent, nextDueInMs, pruneSent, retryEntries, validateMutation,
  type NewMutation, type OutboxEntry,
} from '../domain/outbox';

/** Sends one mutation to the backend; throw to mark it failed (it is retried with backoff). */
export type OutboxTransport = (entry: OutboxEntry) => Promise<void>;

interface OutboxData {
  readonly entries: readonly OutboxEntry[];
  readonly online: boolean;
}
interface OutboxActions {
  enqueue: (m: NewMutation) => string | null;
  setOnline: (online: boolean) => void;
  retry: (id?: string) => void;
  flush: () => Promise<void>;
}

const KEEP_SENT = 20;
let transport: OutboxTransport | null = null;
let inFlight: Promise<void> | null = null;
let again = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** The sync adapter registers here. Until one does (demo mode), mutations simply wait in the outbox. */
export function registerOutboxTransport(fn: OutboxTransport | null): void {
  transport = fn;
  if (fn) {
    // Entries persisted by an earlier session would otherwise wait for the next enqueue.
    void useOutbox.getState().flush();
  } else if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

export const useOutbox = createPersistedStore<OutboxData, OutboxActions>('contentOutbox', () => ({ entries: [], online: true }), (set, get) => {
  const scheduleRetry = () => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    const delay = nextDueInMs(get().entries, now());
    if (delay !== null) retryTimer = setTimeout(() => void get().flush(), delay);
  };

  const run = async () => {
    const send = transport;
    if (!send || !get().online) return;
    for (const entry of dueEntries(get().entries, now())) {
      try {
        await send(entry);
        set({ entries: markSent(get().entries, entry.id, now()) });
      } catch (e) {
        set({ entries: markFailed(get().entries, entry.id, errorText(e), now()) });
      }
    }
    set({ entries: pruneSent(get().entries, KEEP_SENT) });
    scheduleRetry();
  };

  return {
    enqueue: (m) => {
      if (!validateMutation(m)) return null;
      const id = newId('ob');
      set({ entries: enqueueEntry(get().entries, m, id, now()) });
      void get().flush();
      return id;
    },
    setOnline: (online) => {
      set({ online });
      if (online) void get().flush();
    },
    retry: (id) => {
      set({ entries: retryEntries(get().entries, now(), id) });
      void get().flush();
    },
    flush: () => {
      if (inFlight) {
        // Something changed while a run was going (new entry, new transport): go round once more.
        again = true;
        return inFlight;
      }
      inFlight = (async () => {
        try {
          do {
            again = false;
            await run();
          } while (again);
        } finally {
          inFlight = null;
        }
      })();
      return inFlight;
    },
  };
});

/** For other features: queue a mutation (e.g. `tasks.complete`) to sync when online. Returns the outbox id. */
export function enqueueMutation(kind: string, payload: Record<string, unknown>): string | null {
  return useOutbox.getState().enqueue({ kind, payload });
}
