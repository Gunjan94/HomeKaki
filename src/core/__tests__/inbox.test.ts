import { renderHook } from '@testing-library/react-native';

import { useAllInboxItems } from '@/core/inbox/registry';
import { KIND_STYLE, sortInboxItems, type InboxItem } from '@/core/inbox/types';

const item = (id: string, urgency: InboxItem['urgency'], createdAt: string): InboxItem => ({
  id, urgency, createdAt, source: 'tasks', kind: 'request', title: id, actions: [],
});

describe('inbox contract', () => {
  it('sorts by urgency, then newest first', () => {
    const sorted = sortInboxItems([
      item('low', 'low', '2026-11-20T10:00:00Z'),
      item('old-urgent', 'urgent', '2026-11-20T08:00:00Z'),
      item('normal', 'normal', '2026-11-20T09:00:00Z'),
      item('new-urgent', 'urgent', '2026-11-20T09:30:00Z'),
      item('high', 'high', '2026-11-20T07:00:00Z'),
    ]);
    expect(sorted.map((i) => i.id)).toEqual(['new-urgent', 'old-urgent', 'high', 'normal', 'low']);
  });

  it('has an icon + tone for every kind', () => {
    for (const k of ['approval', 'request', 'alert', 'substitution', 'restProposal'] as const) {
      expect(KIND_STYLE[k].icon).toBeTruthy();
    }
  });

  it('merges every feature source (stubs are empty in Phase 1)', async () => {
    const { result } = await renderHook(() => useAllInboxItems());
    expect(Array.isArray(result.current)).toBe(true);
  });
});
