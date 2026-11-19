import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { useTranslationFeedback } from '../feedback/store';
import { useNotificationPrefs } from '../notifications/prefs-store';
import { enqueueMutation, registerOutboxTransport, useOutbox } from '../sync/store';
import { MAX_ATTEMPTS } from '../domain/outbox';

const T0 = new Date(2026, 10, 19, 9, 0);

describe('translation feedback store', () => {
  beforeEach(() => {
    setClock(() => T0);
    resetAllStores();
  });
  afterAll(resetClock);

  it('seeds demo reports relative to now from demo members', () => {
    const items = useTranslationFeedback.getState().items;
    expect(items.map((f) => f.reporterId)).toEqual([DEMO_IDS.helper, DEMO_IDS.viewer]);
    expect(Date.parse(items[0].createdAt)).toBe(T0.getTime() - 2 * 3_600_000);
  });

  it('submits valid feedback, rejects duplicates and invalid input', () => {
    const input = { originalText: 'Lap meja', sourceLang: 'id', readerLang: 'en', reporterId: DEMO_IDS.owner } as const;
    const r = useTranslationFeedback.getState().submit(input);
    expect(r.ok).toBe(true);
    expect(useTranslationFeedback.getState().items[0]).toMatchObject({ originalText: 'Lap meja', status: 'open', createdAt: T0.toISOString() });
    expect(useTranslationFeedback.getState().submit(input)).toEqual({ ok: false, error: 'duplicate' });
    expect(useTranslationFeedback.getState().submit({ ...input, originalText: '' })).toEqual({ ok: false, error: 'required' });
  });

  it('resolves immutably', () => {
    const before = useTranslationFeedback.getState().items;
    useTranslationFeedback.getState().resolve('fb_demo_porridge', DEMO_IDS.owner);
    const after = useTranslationFeedback.getState().items;
    expect(after).not.toBe(before);
    expect(after[0]).toMatchObject({ status: 'resolved', resolvedBy: DEMO_IDS.owner });
    expect(before[0].status).toBe('open');
  });
});

describe('notification prefs store', () => {
  beforeEach(() => resetAllStores());

  it('seeds the helper and grandma and updates only valid patches', () => {
    const s = useNotificationPrefs.getState();
    expect(s.byMember[DEMO_IDS.helper].reminderLeadMin).toBe(15);
    expect(s.update(DEMO_IDS.owner, { dailyDigest: false })).toBe(true);
    expect(useNotificationPrefs.getState().byMember[DEMO_IDS.owner]).toMatchObject({ dailyDigest: false, enabled: true });
    expect(s.update(DEMO_IDS.owner, { digestTime: 'late' })).toBe(false);
    expect(s.update('', { enabled: false })).toBe(false);
  });
});

describe('outbox store', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: T0 });
    resetClock();
    resetAllStores();
  });
  afterEach(() => {
    registerOutboxTransport(null);
    jest.useRealTimers();
  });

  it('keeps mutations queued while there is no transport (demo mode)', async () => {
    expect(enqueueMutation('tasks.complete', { id: 't1' })).toMatch(/^ob_/);
    expect(enqueueMutation('bad kind', {})).toBeNull();
    await useOutbox.getState().flush();
    expect(useOutbox.getState().entries.map((e) => e.status)).toEqual(['queued']);
  });

  it('sends when a transport is registered and online', async () => {
    const send = jest.fn(async () => undefined);
    registerOutboxTransport(send);
    enqueueMutation('shopping.checkOff', { id: 's1' });
    await useOutbox.getState().flush();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ kind: 'shopping.checkOff', payload: { id: 's1' } }));
    expect(useOutbox.getState().entries[0].status).toBe('sent');
  });

  it('flushes entries left from an earlier session as soon as a transport registers', async () => {
    const t = new Date(T0).toISOString();
    useOutbox.setState({ entries: [{ id: 'ob_old', kind: 'tasks.complete', payload: { id: 't1' }, status: 'queued', attempts: 0, createdAt: t, nextAttemptAt: t }] });
    const send = jest.fn(async () => undefined);
    registerOutboxTransport(send);
    await jest.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ id: 'ob_old' }));
    expect(useOutbox.getState().entries[0].status).toBe('sent');
  });

  it('waits while offline and flushes when back online', async () => {
    const send = jest.fn(async () => undefined);
    registerOutboxTransport(send);
    useOutbox.getState().setOnline(false);
    enqueueMutation('tasks.complete', { id: 't1' });
    await useOutbox.getState().flush();
    expect(send).not.toHaveBeenCalled();
    useOutbox.getState().setOnline(true);
    await useOutbox.getState().flush();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('retries with backoff after a failure', async () => {
    const send = jest.fn().mockRejectedValueOnce(new Error('network down')).mockResolvedValue(undefined);
    registerOutboxTransport(send);
    enqueueMutation('tasks.complete', { id: 't1' });
    await useOutbox.getState().flush();
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'failed', attempts: 1, lastError: 'network down' });
    await jest.advanceTimersByTimeAsync(2_000);
    await useOutbox.getState().flush();
    expect(send).toHaveBeenCalledTimes(2);
    expect(useOutbox.getState().entries[0].status).toBe('sent');
  });

  it('gives up after MAX_ATTEMPTS and can be retried manually', async () => {
    const send = jest.fn(async (): Promise<void> => {
      throw 'nope';
    });
    registerOutboxTransport(send);
    enqueueMutation('tasks.complete', { id: 't1' });
    await useOutbox.getState().flush();
    for (let i = 1; i < MAX_ATTEMPTS; i++) await jest.advanceTimersByTimeAsync(5 * 60_000);
    await useOutbox.getState().flush();
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'failed', attempts: MAX_ATTEMPTS, lastError: 'nope' });
    send.mockImplementation(async () => undefined);
    useOutbox.getState().retry();
    await useOutbox.getState().flush();
    expect(useOutbox.getState().entries[0].status).toBe('sent');
  });
});
