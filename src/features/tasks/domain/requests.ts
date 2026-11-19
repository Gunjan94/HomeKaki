import type { HelperRequest, RequestKind, RequestResolutionKind, RequestStatus } from './types';

export const REQUEST_KINDS: readonly RequestKind[] = ['groceries', 'itemLow', 'needMoney', 'applianceBroken', 'question'];

export const REQUEST_ICONS: Readonly<Record<RequestKind, string>> = {
  groceries: '🛒',
  itemLow: '🧴',
  needMoney: '💵',
  applianceBroken: '🔧',
  question: '❓',
};

const ORDER: readonly RequestStatus[] = ['new', 'seen', 'approved', 'done'];

/** Status only moves forward (C3): new → seen → approved → done; skipping ahead is allowed. */
export function canAdvance(from: RequestStatus, to: RequestStatus): boolean {
  return ORDER.indexOf(to) > ORDER.indexOf(from);
}

/** Request kinds that go straight to the shopping list when the helper sends them. */
export function addsToShopping(kind: RequestKind): boolean {
  return kind === 'groceries' || kind === 'itemLow';
}

/** C2 — which one-tap conversions the family sees for a request. */
export function availableResolutions(r: HelperRequest): RequestResolutionKind[] {
  if (r.status === 'done') return [];
  const done = new Set(r.resolutions.map((x) => x.kind));
  const all: RequestResolutionKind[] = r.kind === 'needMoney' ? ['topUp', 'task'] : addsToShopping(r.kind) ? ['shopping', 'task'] : ['task', 'shopping'];
  return all.filter((k) => !done.has(k));
}

export function openRequestCount(requests: readonly HelperRequest[]): number {
  return requests.filter((r) => r.status === 'new').length;
}
