import { z } from 'zod';

export type OutboxStatus = 'queued' | 'sent' | 'failed';

export interface OutboxEntry {
  readonly id: string;
  readonly kind: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly status: OutboxStatus;
  readonly attempts: number;
  readonly createdAt: string;
  readonly nextAttemptAt: string;
  readonly lastError?: string;
  readonly sentAt?: string;
}

export interface NewMutation {
  readonly kind: string;
  readonly payload: Readonly<Record<string, unknown>>;
}

export const MAX_ATTEMPTS = 6;
const BASE_DELAY_MS = 2_000;
const MAX_DELAY_MS = 5 * 60_000;

const mutationSchema = z.object({
  kind: z.string().regex(/^[a-zA-Z][\w.-]{0,59}$/),
  payload: z.record(z.string(), z.unknown()),
});

export function validateMutation(m: unknown): m is NewMutation {
  return mutationSchema.safeParse(m).success;
}

export function backoffMs(attempts: number): number {
  return Math.min(BASE_DELAY_MS * 2 ** (Math.max(attempts, 1) - 1), MAX_DELAY_MS);
}

export function enqueueEntry(entries: readonly OutboxEntry[], m: NewMutation, id: string, now: Date): OutboxEntry[] {
  const ts = now.toISOString();
  return [...entries, { id, kind: m.kind, payload: m.payload, status: 'queued', attempts: 0, createdAt: ts, nextAttemptAt: ts }];
}

export function isGivenUp(e: OutboxEntry): boolean {
  return e.status === 'failed' && e.attempts >= MAX_ATTEMPTS;
}

const isWaiting = (e: OutboxEntry) => e.status === 'queued' || (e.status === 'failed' && !isGivenUp(e));

export function dueEntries(entries: readonly OutboxEntry[], now: Date): OutboxEntry[] {
  return entries
    .filter((e) => isWaiting(e) && Date.parse(e.nextAttemptAt) <= now.getTime())
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Milliseconds until the next entry can be attempted, or null if nothing is waiting. */
export function nextDueInMs(entries: readonly OutboxEntry[], now: Date): number | null {
  const times = entries.filter(isWaiting).map((e) => Date.parse(e.nextAttemptAt) - now.getTime());
  return times.length ? Math.max(0, Math.min(...times)) : null;
}

const update = (entries: readonly OutboxEntry[], id: string, fn: (e: OutboxEntry) => OutboxEntry) =>
  entries.map((e) => (e.id === id ? fn(e) : e));

export function markSent(entries: readonly OutboxEntry[], id: string, now: Date): OutboxEntry[] {
  return update(entries, id, (e) => ({ ...e, status: 'sent', sentAt: now.toISOString() }));
}

export function markFailed(entries: readonly OutboxEntry[], id: string, error: string, now: Date): OutboxEntry[] {
  return update(entries, id, (e) => {
    const attempts = e.attempts + 1;
    return { ...e, status: 'failed', attempts, lastError: error, nextAttemptAt: new Date(now.getTime() + backoffMs(attempts)).toISOString() };
  });
}

/** Manual retry: every failed entry (or just `id`) goes back to queued and is due now. */
export function retryEntries(entries: readonly OutboxEntry[], now: Date, id?: string): OutboxEntry[] {
  return entries.map((e) =>
    e.status === 'failed' && (id === undefined || e.id === id) ? { ...e, status: 'queued', attempts: 0, nextAttemptAt: now.toISOString() } : e,
  );
}

export function pruneSent(entries: readonly OutboxEntry[], keep: number): OutboxEntry[] {
  const sent = entries.filter((e) => e.status === 'sent').sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''));
  const kept = new Set(sent.slice(0, keep).map((e) => e.id));
  return entries.filter((e) => e.status !== 'sent' || kept.has(e.id));
}

export function summarizeOutbox(entries: readonly OutboxEntry[]) {
  return {
    pending: entries.filter(isWaiting).length,
    failed: entries.filter(isGivenUp).length,
    sent: entries.filter((e) => e.status === 'sent').length,
  };
}
