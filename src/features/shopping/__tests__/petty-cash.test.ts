import {
  formatSGD, monthKeyOf, monthlySummary, parseAmountToCents, pendingSpends, runningBalance, shiftMonth,
  spendInputSchema, topUpInputSchema, topUpRequestSchema, walletBalance, type Spend, type TopUp,
} from '../domain/petty-cash';

const top = (id: string, cents: number, at: string, status: TopUp['status'] = 'completed'): TopUp => ({ id, amountCents: cents, at, status });
const spend = (id: string, cents: number, at: string, status: Spend['status'] = 'pending'): Spend => ({
  id, amountCents: cents, at, status, spentBy: 'h', note: { text: 'Market', lang: 'id' },
});

describe('money parsing and formatting (integer cents)', () => {
  it.each([
    ['12', 1200], ['12.5', 1250], ['12.50', 1250], ['S$12.05', 1205], ['$1,200', 120000], [' 0.99 ', 99], ['0.1', 10],
  ])('parses %s', (s, c) => expect(parseAmountToCents(s)).toBe(c));

  it.each(['', 'abc', '12.345', '-5', '1,20', '12.'])('rejects %s', (s) => expect(parseAmountToCents(s)).toBeNull());

  it('avoids float drift', () => {
    expect(parseAmountToCents('0.29')).toBe(29);
    expect(parseAmountToCents('19.99')! + parseAmountToCents('0.01')!).toBe(2000);
  });

  it('formats SGD', () => {
    expect(formatSGD(0)).toBe('S$0.00');
    expect(formatSGD(5)).toBe('S$0.05');
    expect(formatSGD(123456)).toBe('S$1,234.56');
    expect(formatSGD(-300)).toBe('-S$3.00');
    expect(formatSGD(100000000)).toBe('S$1,000,000.00');
    expect(() => formatSGD(1.5)).toThrow();
  });
});

describe('validation', () => {
  it('requires positive integer cents within the cap', () => {
    expect(topUpInputSchema.safeParse({ amountCents: 5000 }).success).toBe(true);
    expect(topUpInputSchema.safeParse({ amountCents: 0 }).success).toBe(false);
    expect(topUpInputSchema.safeParse({ amountCents: 10.5 }).success).toBe(false);
    expect(topUpInputSchema.safeParse({ amountCents: 2_000_000 }).success).toBe(false);
    expect(spendInputSchema.safeParse({ amountCents: 100, note: { text: '', lang: 'id' } }).success).toBe(false);
    expect(spendInputSchema.safeParse({ amountCents: 100, note: { text: 'Veg', lang: 'id' }, tripId: 't1' }).success).toBe(true);
    expect(topUpRequestSchema.safeParse({ amountCents: 100, reason: { text: 'x', lang: 'id' }, requestedBy: '' }).success).toBe(false);
  });
});

describe('balances (E1)', () => {
  const tops = [top('t1', 20000, '2026-10-01T02:00:00.000Z'), top('t2', 10000, '2026-11-01T02:00:00.000Z'), top('t3', 5000, '2026-11-05T02:00:00.000Z', 'requested')];
  const spends = [
    spend('s1', 4550, '2026-10-12T04:00:00.000Z', 'approved'),
    spend('s2', 1200, '2026-11-01T02:00:00.000Z', 'pending'),
    spend('s3', 800, '2026-11-10T04:00:00.000Z', 'rejected'),
  ];

  it('wallet balance ignores requested top-ups and counts all spends', () => {
    expect(walletBalance(tops, spends)).toBe(20000 + 10000 - 4550 - 1200 - 800);
    expect(walletBalance([], [])).toBe(0);
  });

  it('running balance is chronological; top-ups before spends at the same instant', () => {
    const rows = runningBalance(tops, spends);
    expect(rows.map((r) => r.id)).toEqual(['t1', 's1', 't2', 's2', 's3']);
    expect(rows.map((r) => r.balanceCents)).toEqual([20000, 15450, 25450, 24250, 23450]);
    expect(rows.at(-1)!.balanceCents).toBe(walletBalance(tops, spends));
  });

  it('monthly summary (E3) with opening/closing balance and status split', () => {
    const nov = monthlySummary(tops, spends, '2026-11');
    expect(nov).toEqual({
      month: '2026-11', openingCents: 15450, toppedUpCents: 10000, spentCents: 2000,
      approvedCents: 0, pendingCents: 1200, rejectedCents: 800, closingCents: 23450, spendCount: 2,
    });
    const oct = monthlySummary(tops, spends, '2026-10');
    expect(oct).toMatchObject({ openingCents: 0, toppedUpCents: 20000, approvedCents: 4550, closingCents: 15450 });
  });

  it('month helpers', () => {
    expect(monthKeyOf('2026-11-19T02:00:00.000Z')).toBe('2026-11');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(pendingSpends(spends).map((s) => s.id)).toEqual(['s2']);
  });
});
