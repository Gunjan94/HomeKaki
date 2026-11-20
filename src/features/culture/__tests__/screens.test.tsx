import { fireEvent, renderHook, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { registerShoppingAdder } from '@/core/contracts/shopping';
import { registerTaskCreator, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';

import { CultureHomeScreen } from '../screens/CultureHomeScreen';
import { FestivalScreen } from '../screens/FestivalScreen';
import { PackScreen } from '../screens/PackScreen';
import { useCultureStore } from '../store';
import { useTodayItems } from '../today';
import { renderScreen } from './render-helpers';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const asRole = (id: string) => useSession.getState().switchMember(id);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  resetAllStores();
  jest.clearAllMocks();
  setClock(() => new Date(2026, 10, 19, 9, 0));
});
afterAll(() => {
  resetClock();
  registerTaskCreator(() => null);
  registerShoppingAdder(() => null);
});

describe('CultureHomeScreen', () => {
  it('explains that nothing is mandatory and lists upcoming festivals for enabled packs', async () => {
    await renderScreen(<CultureHomeScreen />);
    expect(screen.getByText('Every household is different')).toBeTruthy();
    expect(screen.getByTestId('festival-lunarFifteenth-2026-11-23')).toBeTruthy();
    expect(screen.getByTestId('festival-dongzhi-2026-12-22')).toBeTruthy();
    expect(screen.queryByTestId('festival-christmas-2026-12-25')).toBeNull();
  });

  it('lets an employer mix in another pack', async () => {
    await renderScreen(<CultureHomeScreen />);
    await fireEvent.press(screen.getByTestId('pack-toggle-christian'));
    expect(useCultureStore.getState().enabledPacks).toEqual(['chinese', 'christian']);
    expect(screen.getByTestId('festival-christmas-2026-12-25')).toBeTruthy();
  });

  it('exposes each pack toggle to screen readers as its own switch with its state', async () => {
    await renderScreen(<CultureHomeScreen />);
    expect(within(screen.getByTestId('pack-christian')).queryByTestId('pack-toggle-christian')).toBeNull();
    expect(screen.getByRole('switch', { name: 'Use the Christian pack' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Use the Chinese pack' })).toBeChecked();
    expect(screen.getByTestId('help-button')).toBeTruthy();
  });

  it('opens a pack', async () => {
    await renderScreen(<CultureHomeScreen />);
    await fireEvent.press(screen.getByTestId('pack-chinese'));
    expect(router.push).toHaveBeenCalledWith('/culture/chinese');
  });

  it('is read-only for the helper', async () => {
    asRole(DEMO_IDS.helper);
    await renderScreen(<CultureHomeScreen />);
    expect(screen.queryByTestId('pack-toggle-chinese')).toBeNull();
    expect(screen.getByText(/Only the owner or co-employer/)).toBeTruthy();
  });

  it('shows an empty state when every pack is off', async () => {
    useCultureStore.getState().setPackEnabled('chinese', false, ['chinese'], { id: DEMO_IDS.owner, role: 'owner' });
    await renderScreen(<CultureHomeScreen />);
    expect(screen.getByText('No packs are switched on yet.')).toBeTruthy();
  });
});

describe('PackScreen', () => {
  it('edits an item title and lead time', async () => {
    await renderScreen(<PackScreen packId="chinese" />);
    await fireEvent.press(screen.getByTestId('edit-cn-ang-pao'));
    await fireEvent.changeText(screen.getByTestId('title-cn-ang-pao'), 'Get new notes from the bank');
    await fireEvent.changeText(screen.getByTestId('days-cn-ang-pao'), '10');
    await fireEvent.press(screen.getByTestId('save-cn-ang-pao'));
    expect(useCultureStore.getState().overrides['cn-ang-pao']).toEqual({
      title: { text: 'Get new notes from the bank', lang: 'en' }, daysBefore: 10,
    });
    expect(screen.getByText('Get new notes from the bank')).toBeTruthy();
  });

  it('shows validation errors', async () => {
    await renderScreen(<PackScreen packId="chinese" />);
    await fireEvent.press(screen.getByTestId('edit-cn-ang-pao'));
    await fireEvent.changeText(screen.getByTestId('days-cn-ang-pao'), '100');
    await fireEvent.press(screen.getByTestId('save-cn-ang-pao'));
    expect(screen.getByText('Enter a whole number from 0 to 60.')).toBeTruthy();
    expect(useCultureStore.getState().overrides['cn-ang-pao']).toBeUndefined();
  });

  it('switches items off and the pack on', async () => {
    await renderScreen(<PackScreen packId="malayMuslim" />);
    await fireEvent.press(screen.getByTestId('toggle-mm-sahur'));
    expect(useCultureStore.getState().overrides['mm-sahur']).toEqual({ enabled: false });
    await fireEvent.press(screen.getByTestId('pack-switch'));
    expect(useCultureStore.getState().enabledPacks).toEqual(['chinese', 'malayMuslim']);
  });

  it('adds a standing task', async () => {
    const creator = jest.fn(() => 'task_1');
    registerTaskCreator(creator);
    await renderScreen(<PackScreen packId="malayMuslim" />);
    await fireEvent.press(screen.getByTestId('standing-mm-prayer-room'));
    expect(creator).toHaveBeenCalledWith(expect.objectContaining({ repeat: { kind: 'weekly', daysOfWeek: [5] } }));
    expect(screen.queryByTestId('standing-mm-prayer-room')).toBeNull();
  });

  it('hides editing controls from the viewer', async () => {
    asRole(DEMO_IDS.viewer);
    await renderScreen(<PackScreen packId="chinese" />);
    expect(screen.queryByTestId('edit-cn-ang-pao')).toBeNull();
    expect(screen.queryByTestId('pack-switch')).toBeNull();
  });

  it('handles an unknown pack', async () => {
    await renderScreen(<PackScreen packId="nope" />);
    expect(screen.getByText("This pack doesn't exist.")).toBeTruthy();
  });
});

describe('FestivalScreen', () => {
  it('accepts the prep checklist into tasks and shopping', async () => {
    const creator = jest.fn(() => 'task_x');
    const adder = jest.fn(() => 'shop_x');
    registerTaskCreator(creator);
    registerShoppingAdder(adder);
    await renderScreen(<FestivalScreen occurrenceId="dongzhi-2026-12-22" />);
    expect(screen.getByText(/Families gather to eat tang yuan/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('festival-accept'));
    await fireEvent.press(screen.getByTestId('festival-accept-confirm'));
    expect(creator).toHaveBeenCalledWith(expect.objectContaining({ repeat: { kind: 'once', dateKey: '2026-12-22' }, source: 'culture' }));
    expect(adder).toHaveBeenCalledWith(expect.objectContaining({ category: 'dryGoods', source: 'culture' }));
    expect(screen.getByTestId('festival-accept-result')).toHaveTextContent('Added 1 task(s) and 1 shopping item(s).');
    expect(screen.queryByTestId('festival-accept')).toBeNull();
  });

  it('reports when the other features are not available', async () => {
    registerTaskCreator(() => null);
    registerShoppingAdder(() => null);
    await renderScreen(<FestivalScreen occurrenceId="dongzhi-2026-12-22" />);
    await fireEvent.press(screen.getByTestId('festival-accept'));
    await fireEvent.press(screen.getByTestId('festival-accept-confirm'));
    expect(screen.getByTestId('festival-accept-result')).toHaveTextContent("Some items couldn't be added. Try again later.");
  });

  it('flags approximate dates and switched-off packs', async () => {
    await renderScreen(<FestivalScreen occurrenceId="deepavali-2027-10-28" />);
    expect(screen.getByText(/This date is approximate/)).toBeTruthy();
    expect(screen.getByText(/This pack is switched off/)).toBeTruthy();
    expect(screen.queryByTestId('festival-accept')).toBeNull();
  });

  it('does not let the helper accept', async () => {
    asRole(DEMO_IDS.helper);
    await renderScreen(<FestivalScreen occurrenceId="dongzhi-2026-12-22" />);
    expect(screen.queryByTestId('festival-accept')).toBeNull();
  });

  it('marks a festival that has passed', async () => {
    await renderScreen(<FestivalScreen occurrenceId="deepavali-2026-11-08" />);
    expect(screen.getByText('This festival has passed.')).toBeTruthy();
  });

  it('handles an unknown festival', async () => {
    await renderScreen(<FestivalScreen occurrenceId="nope" />);
    expect(screen.getByText('Festival not found.')).toBeTruthy();
  });
});

describe('useTodayItems', () => {
  it('shows "do not sweep" on CNY day 1 for the demo household', async () => {
    setClock(() => new Date(2027, 1, 6, 8, 0));
    const { result } = await renderHook(() => useTodayItems());
    const sweep = result.current.find((i) => i.id === 'culture-cn-no-sweep-cnyDay1-2027-02-06');
    expect(sweep).toMatchObject({ title: 'Do not sweep or take out the rubbish today', subtitle: 'Chinese New Year · Day 1' });
    expect(sweep?.onComplete).toBeUndefined();
  });

  it('always has something coming up in demo mode', async () => {
    const { result } = await renderHook(() => useTodayItems());
    expect(result.current.some((i) => i.id.startsWith('culture-upcoming-'))).toBe(true);
  });
});

describe('generated text language', () => {
  afterEach(() => initI18n('en'));

  it('tags tasks with the language the text is really in', async () => {
    const creator = jest.fn((_d: TaskDraft) => 'task_1');
    registerTaskCreator(creator);
    initI18n('zh-Hans');
    await renderScreen(<FestivalScreen occurrenceId="dongzhi-2026-12-22" />);
    await fireEvent.press(screen.getByTestId('festival-accept'));
    await fireEvent.press(screen.getByTestId('festival-accept-confirm'));
    expect(creator.mock.calls[0][0]).toMatchObject({ title: '冬至煮汤圆', lang: 'zh-Hans' });
  });

  it('writes generated tasks in the reader\'s language when the culture pack is translated (Tamil)', async () => {
    const creator = jest.fn((_d: TaskDraft) => 'task_1');
    registerTaskCreator(creator);
    initI18n('ta');
    await renderScreen(<FestivalScreen occurrenceId="dongzhi-2026-12-22" />);
    await fireEvent.press(screen.getByTestId('festival-accept'));
    await fireEvent.press(screen.getByTestId('festival-accept-confirm'));
    const draft = creator.mock.calls[0][0];
    expect(draft.lang).toBe('ta');
    expect(draft.title).not.toBe('Make tang yuan for Dongzhi');
  });
});
