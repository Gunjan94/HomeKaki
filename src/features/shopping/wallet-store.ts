import { notifyFamily } from '@/core/alerts/store';
import type { TopUpRequest } from '@/core/contracts/petty-cash';
import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import type { LangText } from './domain/items';
import {
  formatSGD, spendInputSchema, topUpInputSchema, topUpRequestSchema,
  type Spend, type SpendInput, type TopUp,
} from './domain/petty-cash';
import { memberCan } from './member-can';

export interface WalletData {
  readonly topUps: readonly TopUp[];
  readonly spends: readonly Spend[];
}

export interface WalletActions {
  topUp: (amountCents: number, reason: LangText | undefined, by: string) => string | null;
  requestTopUp: (req: TopUpRequest) => string | null;
  fulfilRequest: (id: string, by: string) => boolean;
  declineRequest: (id: string, by: string) => boolean;
  recordSpend: (input: SpendInput, by: string) => string | null;
  reviewSpend: (id: string, decision: 'approved' | 'rejected', by: string) => boolean;
}

const ago = (ms: number) => new Date(now().getTime() - ms).toISOString();
const H = 3_600_000;
const D = 24 * H;

function seed(): WalletData {
  const owner = DEMO_IDS.owner;
  const helper = DEMO_IDS.helper;
  const id = (text: string) => ({ text, lang: 'id' });
  return {
    topUps: [
      { id: 'tu_demo_1', amountCents: 20000, status: 'completed', completedBy: owner, at: ago(36 * D) },
      { id: 'tu_demo_2', amountCents: 15000, status: 'completed', completedBy: DEMO_IDS.coEmployer, at: ago(6 * D) },
      {
        id: 'tu_demo_req', amountCents: 5000, status: 'requested', reason: id('Uang untuk pasar hari Sabtu'),
        requestedBy: helper, requestedAt: ago(2 * H), at: ago(2 * H),
      },
    ],
    spends: [
      { id: 'sp_demo_1', amountCents: 4550, note: id('Belanja pasar basah'), status: 'approved', spentBy: helper, at: ago(34 * D), reviewedBy: owner, reviewedAt: ago(33 * D) },
      { id: 'sp_demo_2', amountCents: 3280, note: id('FairPrice: susu, roti, telur'), status: 'approved', spentBy: helper, at: ago(20 * D), reviewedBy: owner, reviewedAt: ago(19 * D) },
      { id: 'sp_demo_3', amountCents: 2840, note: id('FairPrice mingguan'), status: 'approved', spentBy: helper, at: ago(5 * D), tripId: 'trip_demo_week', reviewedBy: owner, reviewedAt: ago(4 * D) },
      { id: 'sp_demo_4', amountCents: 1860, note: id('Ikan bawal, bayam, tahu'), status: 'pending', spentBy: helper, at: ago(D + 2 * H), tripId: 'trip_demo_last' },
      { id: 'sp_demo_5', amountCents: 650, note: id('Obat nyamuk'), status: 'pending', spentBy: helper, at: ago(3 * H) },
    ],
  };
}

const at = () => now().toISOString();

export const useWallet = createPersistedStore<WalletData, WalletActions>('pettyCash', seed, (set, get) => ({
  topUp: (amountCents, reason, by) => {
    if (!memberCan(by, 'pettyCash.topUp') || !topUpInputSchema.safeParse({ amountCents, reason }).success) return null;
    const t: TopUp = { id: newId('tu'), amountCents, status: 'completed', reason, completedBy: by, at: at() };
    set({ topUps: [...get().topUps, t] });
    return t.id;
  },
  requestTopUp: (req) => {
    const reason = { text: req.reason, lang: req.lang };
    if (!topUpRequestSchema.safeParse({ amountCents: req.amountCents, reason, requestedBy: req.requestedBy }).success) return null;
    const t: TopUp = { id: newId('tu'), amountCents: req.amountCents, status: 'requested', reason, requestedBy: req.requestedBy, requestedAt: at(), at: at() };
    set({ topUps: [...get().topUps, t] });
    notifyFamily({
      source: 'pettyCash', severity: 'info', icon: '💵', title: `${formatSGD(req.amountCents)} · ${reason.text}`,
      titleLang: reason.lang, href: '/shopping/money', fromMemberId: req.requestedBy,
    });
    return t.id;
  },
  fulfilRequest: (id, by) => {
    const t = get().topUps.find((x) => x.id === id);
    if (!t || t.status !== 'requested' || !memberCan(by, 'pettyCash.topUp')) return false;
    set({ topUps: get().topUps.map((x) => (x.id === id ? { ...x, status: 'completed', completedBy: by, at: at() } : x)) });
    return true;
  },
  declineRequest: (id, by) => {
    const t = get().topUps.find((x) => x.id === id);
    if (!t || t.status !== 'requested' || !memberCan(by, 'pettyCash.topUp')) return false;
    set({ topUps: get().topUps.map((x) => (x.id === id ? { ...x, status: 'declined', completedBy: by } : x)) });
    return true;
  },
  recordSpend: (input, by) => {
    const v = spendInputSchema.safeParse(input);
    if (!v.success || !memberCan(by, 'pettyCash.spend')) return null;
    const s: Spend = { id: newId('sp'), ...v.data, status: 'pending', spentBy: by, at: at() };
    set({ spends: [...get().spends, s] });
    notifyFamily({
      source: 'pettyCash', severity: 'info', icon: '🧾', title: `${formatSGD(s.amountCents)} · ${s.note.text}`,
      titleLang: s.note.lang, href: '/shopping/money', fromMemberId: by,
    });
    return s.id;
  },
  reviewSpend: (id, decision, by) => {
    const s = get().spends.find((x) => x.id === id);
    if (!s || s.status !== 'pending' || !memberCan(by, 'pettyCash.approve')) return false;
    set({ spends: get().spends.map((x) => (x.id === id ? { ...x, status: decision, reviewedBy: by, reviewedAt: at() } : x)) });
    return true;
  },
}));
