import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import {
  addFeedback, isDuplicateFeedback, resolveFeedback, validateFeedback,
  type FeedbackError, type FeedbackInput, type TranslationFeedback,
} from '../domain/feedback';

interface FeedbackData {
  readonly items: readonly TranslationFeedback[];
}
interface FeedbackActions {
  submit: (input: FeedbackInput) => { ok: true; id: string } | { ok: false; error: FeedbackError };
  resolve: (id: string, memberId: string) => void;
  wipeMember: (memberId: string) => void;
}

const hoursAgo = (h: number) => new Date(now().getTime() - h * 3_600_000).toISOString();

const seed = (): FeedbackData => ({
  items: [
    {
      id: 'fb_demo_porridge',
      originalText: '帮奶奶煮粥，少盐，不要太稠。',
      sourceLang: 'zh-Hans',
      readerLang: 'id',
      shownText: 'Bantu nenek memasak bubur, kurangi garam, jangan terlalu kental.',
      suggestion: 'Masak bubur untuk Nenek, sedikit garam saja, jangan terlalu kental.',
      context: 'tasks',
      reporterId: DEMO_IDS.helper,
      status: 'open',
      createdAt: hoursAgo(2),
    },
    {
      id: 'fb_demo_medicine',
      originalText: 'Nenek sudah minum obat jam 8.',
      sourceLang: 'id',
      readerLang: 'zh-Hans',
      shownText: '祖母已经在8点吃了药。',
      suggestion: '阿嬷8点已经吃药了。',
      context: 'careElderly',
      reporterId: DEMO_IDS.viewer,
      status: 'resolved',
      createdAt: hoursAgo(30),
      resolvedBy: DEMO_IDS.owner,
      resolvedAt: hoursAgo(26),
    },
  ],
});

export const useTranslationFeedback = createPersistedStore<FeedbackData, FeedbackActions>('contentFeedback', seed, (set, get) => ({
  submit: (input) => {
    const r = validateFeedback(input);
    if (!r.ok) return r;
    if (isDuplicateFeedback(get().items, r.value)) return { ok: false, error: 'duplicate' };
    const id = newId('fb');
    set({ items: addFeedback(get().items, { ...r.value, id, status: 'open', createdAt: now().toISOString() }) });
    return { ok: true, id };
  },
  resolve: (id, memberId) => set({ items: resolveFeedback(get().items, id, memberId, now()) }),
  wipeMember: (memberId) => set({ items: get().items.filter((f) => f.reporterId !== memberId) }),
}));
