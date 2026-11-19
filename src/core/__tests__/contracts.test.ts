import { addToShopping, registerShoppingAdder } from '@/core/contracts/shopping';
import { registerRestChecker, weeklyRestStatus, isHelperOff, helperRestStatus } from '@/core/contracts/rest';
import { registerTopUpRequester, requestTopUp } from '@/core/contracts/petty-cash';

describe('contracts', () => {
  it('returns null until shopping registers an adder', () => {
    expect(addToShopping({ name: 'Rice', lang: 'en' })).toBeNull();
    registerShoppingAdder((r) => `item:${r.name}`);
    expect(addToShopping({ name: 'Rice', lang: 'en' })).toBe('item:Rice');
  });
  it('routes top-up requests to the registered requester', () => {
    registerTopUpRequester((r) => `topup:${r.amountCents}`);
    expect(requestTopUp({ amountCents: 2000, reason: 'Market', lang: 'en', requestedBy: 'm' })).toBe('topup:2000');
  });
  it('computes weekly rest day', () => {
    expect(weeklyRestStatus('2026-11-22', 0)).toBe('restFull'); // Sunday
    expect(weeklyRestStatus('2026-11-23', 0)).toBe('work');
    expect(weeklyRestStatus('2026-11-22', undefined)).toBe('work');
  });
  it('uses a registered rest checker', () => {
    registerRestChecker((d) => (d === '2026-11-25' ? 'leave' : 'work'));
    expect(helperRestStatus('2026-11-25')).toBe('leave');
    expect(isHelperOff('2026-11-25')).toBe(true);
    expect(isHelperOff('2026-11-26')).toBe(false);
  });
});
