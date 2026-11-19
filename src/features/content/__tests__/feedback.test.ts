import {
  addFeedback, canReviewFeedback, isDuplicateFeedback, resolveFeedback, sortForReview, validateFeedback, visibleFeedback,
  type FeedbackInput, type TranslationFeedback,
} from '../domain/feedback';

const input = (over: Partial<FeedbackInput> = {}): FeedbackInput => ({
  originalText: '少盐', sourceLang: 'zh-Hans', readerLang: 'id', reporterId: 'helper', ...over,
});
const entry = (id: string, over: Partial<TranslationFeedback> = {}): TranslationFeedback => ({
  ...input(), id, status: 'open', createdAt: '2026-11-19T01:00:00.000Z', ...over,
});

describe('validateFeedback', () => {
  it('accepts valid input, trims and drops empty suggestions', () => {
    const r = validateFeedback(input({ originalText: '  少盐 ', suggestion: '   ', shownText: 'Kurang garam' }));
    expect(r).toEqual({ ok: true, value: { originalText: '少盐', sourceLang: 'zh-Hans', readerLang: 'id', reporterId: 'helper', shownText: 'Kurang garam' } });
  });

  it('keeps a real suggestion', () => {
    const r = validateFeedback(input({ suggestion: ' Sedikit garam ' }));
    expect(r.ok && r.value.suggestion).toBe('Sedikit garam');
  });

  it('rejects empty text, unknown languages, overly long text and same-language reports', () => {
    expect(validateFeedback(input({ originalText: ' ' }))).toEqual({ ok: false, error: 'required' });
    expect(validateFeedback(input({ suggestion: 'x'.repeat(2001) }))).toEqual({ ok: false, error: 'tooLong' });
    expect(validateFeedback(input({ sourceLang: 'xx' as never }))).toEqual({ ok: false, error: 'invalid' });
    expect(validateFeedback(input({ readerLang: 'zh-Hans' }))).toEqual({ ok: false, error: 'sameLanguage' });
  });
});

describe('feedback list', () => {
  it('detects open duplicates from the same reporter', () => {
    const list = [entry('f1')];
    expect(isDuplicateFeedback(list, input())).toBe(true);
    expect(isDuplicateFeedback(list, input({ reporterId: 'owner' }))).toBe(false);
    expect(isDuplicateFeedback([entry('f1', { status: 'resolved' })], input())).toBe(false);
  });

  it('adds and resolves immutably', () => {
    const list: TranslationFeedback[] = [];
    const added = addFeedback(list, entry('f1'));
    expect(list).toEqual([]);
    const resolved = resolveFeedback(added, 'f1', 'owner', new Date('2026-11-19T02:00:00.000Z'));
    expect(added[0].status).toBe('open');
    expect(resolved[0]).toMatchObject({ status: 'resolved', resolvedBy: 'owner', resolvedAt: '2026-11-19T02:00:00.000Z' });
    expect(resolveFeedback(resolved, 'f1', 'other', new Date())[0].resolvedBy).toBe('owner');
  });

  it('shows employers everything and others only their own (mirrors RLS)', () => {
    const list = [entry('f1'), entry('f2', { reporterId: 'family' })];
    expect(visibleFeedback(list, { id: 'owner', role: 'owner' })).toHaveLength(2);
    expect(visibleFeedback(list, { id: 'cj', role: 'coEmployer' })).toHaveLength(2);
    expect(visibleFeedback(list, { id: 'helper', role: 'helper' }).map((f) => f.id)).toEqual(['f1']);
    expect(visibleFeedback(list, { id: 'family', role: 'family' }).map((f) => f.id)).toEqual(['f2']);
    expect(visibleFeedback(list, { id: 'v', role: 'viewer' })).toEqual([]);
  });

  it('only employers review', () => {
    expect(canReviewFeedback('owner')).toBe(true);
    expect(canReviewFeedback('coEmployer')).toBe(true);
    expect(['family', 'helper', 'viewer'].map((r) => canReviewFeedback(r as never))).toEqual([false, false, false]);
  });

  it('sorts open first, newest first', () => {
    const list = [
      entry('old', { createdAt: '2026-11-18T00:00:00.000Z' }),
      entry('done', { status: 'resolved', createdAt: '2026-11-19T05:00:00.000Z' }),
      entry('new', { createdAt: '2026-11-19T03:00:00.000Z' }),
    ];
    expect(sortForReview(list).map((f) => f.id)).toEqual(['new', 'old', 'done']);
  });
});
