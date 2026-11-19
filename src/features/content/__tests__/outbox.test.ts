import {
  backoffMs, dueEntries, enqueueEntry, isGivenUp, markFailed, markSent, MAX_ATTEMPTS, nextDueInMs, pruneSent, retryEntries,
  summarizeOutbox, validateMutation, type OutboxEntry,
} from '../domain/outbox';

const t0 = new Date('2026-11-19T01:00:00.000Z');
const plus = (ms: number) => new Date(t0.getTime() + ms);
const queue = (n: number): OutboxEntry[] =>
  Array.from({ length: n }).reduce<OutboxEntry[]>((acc, _, i) => enqueueEntry(acc, { kind: 'tasks.complete', payload: { i } }, `o${i}`, plus(i)), []);

describe('outbox', () => {
  it('validates mutations', () => {
    expect(validateMutation({ kind: 'shopping.checkOff', payload: { id: 'x' } })).toBe(true);
    expect(validateMutation({ kind: '', payload: {} })).toBe(false);
    expect(validateMutation({ kind: 'has space', payload: {} })).toBe(false);
  });

  it('enqueues immutably as queued and due now', () => {
    const empty: OutboxEntry[] = [];
    const q = enqueueEntry(empty, { kind: 'tasks.complete', payload: { id: 't1' } }, 'o1', t0);
    expect(empty).toEqual([]);
    expect(q).toEqual([{ id: 'o1', kind: 'tasks.complete', payload: { id: 't1' }, status: 'queued', attempts: 0, createdAt: t0.toISOString(), nextAttemptAt: t0.toISOString() }]);
    expect(dueEntries(q, t0).map((e) => e.id)).toEqual(['o1']);
  });

  it('backs off exponentially with a cap', () => {
    expect([1, 2, 3, 4].map(backoffMs)).toEqual([2000, 4000, 8000, 16000]);
    expect(backoffMs(20)).toBe(5 * 60_000);
    expect(backoffMs(0)).toBe(2000);
  });

  it('retries failed entries after the backoff and gives up after MAX_ATTEMPTS', () => {
    let q = queue(1);
    q = markFailed(q, 'o0', 'boom', t0);
    expect(q[0]).toMatchObject({ status: 'failed', attempts: 1, lastError: 'boom', nextAttemptAt: plus(2000).toISOString() });
    expect(dueEntries(q, plus(1999))).toEqual([]);
    expect(dueEntries(q, plus(2000))).toHaveLength(1);
    for (let i = 1; i < MAX_ATTEMPTS; i++) q = markFailed(q, 'o0', 'boom', t0);
    expect(isGivenUp(q[0])).toBe(true);
    expect(dueEntries(q, plus(1e9))).toEqual([]);
    expect(nextDueInMs(q, t0)).toBeNull();
  });

  it('marks sent and summarizes pending / failed / sent', () => {
    let q = queue(3);
    q = markSent(q, 'o0', t0);
    for (let i = 0; i < MAX_ATTEMPTS; i++) q = markFailed(q, 'o1', 'x', t0);
    expect(q[0]).toMatchObject({ status: 'sent', sentAt: t0.toISOString() });
    expect(summarizeOutbox(q)).toEqual({ pending: 1, failed: 1, sent: 1 });
  });

  it('manual retry resets given-up entries', () => {
    let q = queue(2);
    for (let i = 0; i < MAX_ATTEMPTS; i++) q = markFailed(q, 'o0', 'x', t0);
    const later = plus(10);
    const all = retryEntries(q, later);
    expect(all[0]).toMatchObject({ status: 'queued', attempts: 0, nextAttemptAt: later.toISOString() });
    expect(retryEntries(q, later, 'o1')[0]).toBe(q[0]);
  });

  it('reports when the next retry is due', () => {
    expect(nextDueInMs(queue(1), t0)).toBe(0);
    const q = markFailed(queue(1), 'o0', 'x', t0);
    expect(nextDueInMs(q, plus(500))).toBe(1500);
    expect(nextDueInMs([], t0)).toBeNull();
  });

  it('keeps only the most recent sent entries', () => {
    let q = queue(4);
    q = ['o0', 'o1', 'o2'].reduce((acc, id, i) => markSent(acc, id, plus(i)), q);
    expect(pruneSent(q, 1).map((e) => e.id)).toEqual(['o2', 'o3']);
  });

  it('orders due entries oldest first', () => {
    const q = [...queue(3)].reverse();
    expect(dueEntries(q, plus(10)).map((e) => e.id)).toEqual(['o0', 'o1', 'o2']);
  });
});
