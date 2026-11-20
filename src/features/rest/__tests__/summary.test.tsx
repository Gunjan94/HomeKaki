import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { RestHouseholdRow, RestSummaryCard } from '../components/RestSummaryCard';
import { useInboxItems } from '../inbox';
import { useRest } from '../store';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn() } }));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 10, 0, 0));
  resetAllStores();
  mockPush.mockClear();
});
afterAll(() => resetClock());

const as = (id: string) => useSession.getState().switchMember(id);

describe('rest inbox source', () => {
  it('gives owners the pending swap with the helper note, and approving it decides the proposal', async () => {
    const { result } = await renderHook(() => useInboxItems());
    expect(result.current).toHaveLength(1);
    const item = result.current[0];
    expect(item).toMatchObject({
      id: 'rest-rp_demo_pending', kind: 'restProposal', source: 'rest', persona: DEMO_IDS.helper, href: '/rest',
      title: 'Rest-day swap: Sunday, 29 Nov → Wednesday, 2 Dec', body: '“Teman saya ulang tahun hari Rabu.”',
    });
    expect(item.actions.map((a) => a.id)).toEqual(['approve', 'decline']);
    await act(async () => item.actions[0].onPress());
    expect(useRest.getState().proposals.find((p) => p.id === 'rp_demo_pending')?.status).toBe('approved');
    expect(result.current).toHaveLength(0);
  });

  it('includes pending leave and can decline it', async () => {
    useRest.getState().addLeave({ type: 'annual', from: '2026-11-25', to: '2026-11-26' }, { id: DEMO_IDS.helper, role: 'helper' });
    const { result } = await renderHook(() => useInboxItems());
    const leave = result.current.find((i) => i.href === '/rest/leave');
    expect(leave?.title).toBe('Annual leave: Wednesday, 25 Nov – Thursday, 26 Nov · 2 days');
    expect(leave?.body).toBeUndefined();
    await act(async () => leave?.actions[1].onPress());
    expect(useRest.getState().leave[0].status).toBe('declined');
  });

  it('is empty for roles that cannot approve', async () => {
    as(DEMO_IDS.helper);
    const { result } = await renderHook(() => useInboxItems());
    expect(result.current).toEqual([]);
  });
});

describe('RestSummaryCard', () => {
  it('shows the next rest day, pending swap and next leave, and opens /rest', async () => {
    as(DEMO_IDS.helper);
    await render(<RestSummaryCard />);
    expect(screen.getByTestId('rest-next')).toHaveTextContent('Saturday, 21 Nov');
    expect(screen.getByTestId('rest-summary-rp_demo_pending')).toHaveTextContent(/Waiting/);
    expect(screen.getByTestId('rest-summary-lv_demo_home')).toHaveTextContent(/Home leave.*14 days/);
    await fireEvent.press(screen.getByTestId('rest-summary-open'));
    expect(mockPush).toHaveBeenCalledWith('/rest');
  });

  it('marks today when today is a rest day; static without rows', async () => {
    setClock(() => new Date(2026, 10, 21, 10, 0, 0));
    await render(<RestSummaryCard withRows={false} onPress={null} />);
    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.queryByTestId('rest-summary-open')).toBeNull();
    expect(screen.queryByTestId('rest-summary-rp_demo_pending')).toBeNull();
  });
});

describe('RestHouseholdRow', () => {
  it('counts what the owner has to review and opens /rest', async () => {
    await render(<RestHouseholdRow />);
    expect(screen.getByTestId('rest-household-row')).toHaveTextContent(/Full day every Sunday · 1 to review/);
    await fireEvent.press(screen.getByTestId('rest-household-row'));
    expect(mockPush).toHaveBeenCalledWith('/rest');
  });

  it('shows no review count to the helper', async () => {
    as(DEMO_IDS.helper);
    await render(<RestHouseholdRow />);
    expect(screen.getByTestId('rest-household-row')).not.toHaveTextContent(/review/);
  });
});
