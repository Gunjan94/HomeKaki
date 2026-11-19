import { z } from 'zod';

import { toDateKey } from '@/core/data/clock';
import { langTextSchema, type LangText } from './items';

/** All money is integer cents (SGD). Never use floats for amounts. */
export const MAX_AMOUNT_CENTS = 1_000_000; // S$10,000 sanity cap per entry

export type TopUpStatus = 'requested' | 'completed' | 'declined';
export type SpendStatus = 'pending' | 'approved' | 'rejected';

export interface TopUp {
  readonly id: string;
  readonly amountCents: number;
  readonly status: TopUpStatus;
  readonly reason?: LangText;
  readonly requestedBy?: string;
  readonly requestedAt?: string;
  readonly completedBy?: string;
  readonly at: string; // completion time for completed top-ups, request time otherwise
}

export interface Spend {
  readonly id: string;
  readonly amountCents: number;
  readonly note: LangText;
  readonly receiptUri?: string;
  readonly tripId?: string;
  readonly status: SpendStatus;
  readonly spentBy: string;
  readonly at: string;
  readonly reviewedBy?: string;
  readonly reviewedAt?: string;
}

const centsSchema = z.number().int().positive().max(MAX_AMOUNT_CENTS);

export const topUpInputSchema = z.object({
  amountCents: centsSchema,
  reason: langTextSchema.optional(),
});

export const topUpRequestSchema = z.object({
  amountCents: centsSchema,
  reason: langTextSchema,
  requestedBy: z.string().min(1),
});

export const spendInputSchema = z.object({
  amountCents: centsSchema,
  note: langTextSchema,
  receiptUri: z.string().min(1).max(2000).optional(),
  tripId: z.string().min(1).optional(),
});
export type SpendInput = z.input<typeof spendInputSchema>;

/** Parse "12", "12.5", "12.50", "S$12.50", "$1,200" into cents, or null. String math only — no floats. */
export function parseAmountToCents(input: string): number | null {
  const m = /^\s*(?:S?\$)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*$/i.exec(input);
  if (!m) return null;
  const dollars = Number.parseInt(m[1].replace(/,/g, ''), 10);
  const cents = Number.parseInt((m[2] ?? '0').padEnd(2, '0'), 10);
  const total = dollars * 100 + cents;
  return Number.isSafeInteger(total) ? total : null;
}

/** 123456 → "S$1,234.56"; negative amounts get a leading minus. */
export function formatSGD(cents: number): string {
  if (!Number.isInteger(cents)) throw new Error('amount must be integer cents');
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rem = String(abs % 100).padStart(2, '0');
  return `${sign}S$${dollars}.${rem}`;
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Cash in the wallet: completed top-ups minus every recorded spend (the cash is gone even if a spend is disputed). */
export function walletBalance(topUps: readonly TopUp[], spends: readonly Spend[]): number {
  return sum(topUps.filter((t) => t.status === 'completed').map((t) => t.amountCents)) - sum(spends.map((s) => s.amountCents));
}

export interface LedgerRow {
  readonly id: string;
  readonly kind: 'topUp' | 'spend';
  readonly at: string;
  readonly deltaCents: number;
  readonly balanceCents: number;
}

/** E1 — running balance, oldest first. Ties keep top-ups before spends so the balance never dips artificially. */
export function runningBalance(topUps: readonly TopUp[], spends: readonly Spend[]): LedgerRow[] {
  const entries = [
    ...topUps.filter((t) => t.status === 'completed').map((t) => ({ id: t.id, kind: 'topUp' as const, at: t.at, deltaCents: t.amountCents })),
    ...spends.map((s) => ({ id: s.id, kind: 'spend' as const, at: s.at, deltaCents: -s.amountCents })),
  ].sort((a, b) => a.at.localeCompare(b.at) || (a.kind === b.kind ? 0 : a.kind === 'topUp' ? -1 : 1));
  let balance = 0;
  return entries.map((e) => {
    balance += e.deltaCents;
    return { ...e, balanceCents: balance };
  });
}

export function monthKeyOf(iso: string): string {
  return toDateKey(new Date(iso)).slice(0, 7);
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map((x) => Number.parseInt(x, 10));
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export interface MonthlySummary {
  readonly month: string; // YYYY-MM
  readonly openingCents: number;
  readonly toppedUpCents: number;
  readonly spentCents: number;
  readonly approvedCents: number;
  readonly pendingCents: number;
  readonly rejectedCents: number;
  readonly closingCents: number;
  readonly spendCount: number;
}

/** E3 — monthly summary in local (Singapore) months. */
export function monthlySummary(topUps: readonly TopUp[], spends: readonly Spend[], month: string): MonthlySummary {
  const done = topUps.filter((t) => t.status === 'completed');
  const before = (iso: string) => monthKeyOf(iso) < month;
  const inMonth = (iso: string) => monthKeyOf(iso) === month;
  const openingCents = walletBalance(done.filter((t) => before(t.at)), spends.filter((s) => before(s.at)));
  const monthSpends = spends.filter((s) => inMonth(s.at));
  const byStatus = (st: SpendStatus) => sum(monthSpends.filter((s) => s.status === st).map((s) => s.amountCents));
  const toppedUpCents = sum(done.filter((t) => inMonth(t.at)).map((t) => t.amountCents));
  const spentCents = sum(monthSpends.map((s) => s.amountCents));
  return {
    month,
    openingCents,
    toppedUpCents,
    spentCents,
    approvedCents: byStatus('approved'),
    pendingCents: byStatus('pending'),
    rejectedCents: byStatus('rejected'),
    closingCents: openingCents + toppedUpCents - spentCents,
    spendCount: monthSpends.length,
  };
}

export function pendingSpends(spends: readonly Spend[]): Spend[] {
  return spends.filter((s) => s.status === 'pending');
}
