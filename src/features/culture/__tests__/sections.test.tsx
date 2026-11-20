import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { registerShoppingAdder } from '@/core/contracts/shopping';
import { registerTaskCreator } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';

import { FestivalsSection } from '../components/FestivalsSection';
import { festivalLook } from '../components/look';
import { CultureHomeScreen } from '../screens/CultureHomeScreen';
import { FestivalScreen } from '../screens/FestivalScreen';
import { PackScreen } from '../screens/PackScreen';
import { useCultureStore } from '../store';
import { renderScreen } from './render-helpers';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

const owner = { id: DEMO_IDS.owner, role: 'owner' as const };

beforeAll(() => initI18n('en'));
beforeEach(() => {
  resetAllStores();
  jest.clearAllMocks();
  setClock(() => new Date(2026, 10, 19, 9, 0));
  registerTaskCreator(() => 'task_1');
  registerShoppingAdder(() => 'shop_1');
});
afterAll(() => {
  resetClock();
  registerTaskCreator(() => null);
  registerShoppingAdder(() => null);
});

describe('FestivalsSection (Plan tab)', () => {
  it('shows the next festival with what its prep adds, the following one and the link to all packs', async () => {
    await renderScreen(<FestivalsSection />);
    const hero = screen.getByTestId('festival-hero-dongzhi-2026-12-22');
    expect(hero).toHaveTextContent(/Dongzhi.*Tue 22 Dec 2026 · in 33 days/);
    expect(hero).toHaveTextContent(/Tasks: 1 · Shopping: 1/);
    expect(screen.getByTestId('festivals-all')).toHaveTextContent(/All festivals & packs.*Chinese/);
    await fireEvent.press(screen.getByTestId('festivals-all'));
    expect(router.push).toHaveBeenCalledWith('/culture');
    await fireEvent.press(screen.getByTestId('festival-hero-open-dongzhi-2026-12-22'));
    expect(router.push).toHaveBeenCalledWith('/culture/festival/dongzhi-2026-12-22');
  });

  it('adds the pack from the hero sheet, honouring switched-off items', async () => {
    const creator = jest.fn(() => 'task_1');
    const adder = jest.fn(() => 'shop_1');
    registerTaskCreator(creator);
    registerShoppingAdder(adder);
    await renderScreen(<FestivalsSection more={0} withLink={false} />);
    await fireEvent.press(screen.getByTestId('festival-hero-add-dongzhi-2026-12-22'));
    expect(screen.getByTestId('festival-accept-confirm')).toHaveTextContent('Add 2 items');
    await fireEvent.press(screen.getByTestId('accept-toggle-cn-tangyuan-ingredients'));
    expect(useCultureStore.getState().overrides['cn-tangyuan-ingredients']).toEqual({ enabled: false });
    expect(screen.getByTestId('festival-accept-confirm')).toHaveTextContent('Add 1 item');
    await fireEvent.press(screen.getByTestId('festival-accept-confirm'));
    expect(creator).toHaveBeenCalledTimes(1);
    expect(adder).not.toHaveBeenCalled();
    expect(screen.queryByTestId('festival-accept-sheet')).toBeNull();
    expect(screen.getByText('Added to Plan')).toBeTruthy();
    expect(screen.queryByTestId('festivals-all')).toBeNull();
  });

  it('hides the add button from the helper', async () => {
    useSession.getState().switchMember(DEMO_IDS.helper);
    await renderScreen(<FestivalsSection />);
    expect(screen.queryByTestId('festival-hero-add-dongzhi-2026-12-22')).toBeNull();
  });

  it('shows only the link when every pack is off', async () => {
    useCultureStore.getState().setPackEnabled('chinese', false, ['chinese'], owner);
    await renderScreen(<FestivalsSection />);
    expect(screen.queryByTestId('festival-hero-dongzhi-2026-12-22')).toBeNull();
    expect(screen.getByTestId('festivals-all')).toHaveTextContent(/No packs are switched on yet\./);
  });
});

describe('culture screens', () => {
  it('shows the festival hero on the culture home', async () => {
    await renderScreen(<CultureHomeScreen />);
    expect(screen.getByTestId('festival-hero-dongzhi-2026-12-22')).toBeTruthy();
  });

  it('closes the accept sheet without adding anything', async () => {
    const creator = jest.fn(() => 'task_1');
    registerTaskCreator(creator);
    await renderScreen(<FestivalScreen occurrenceId="dongzhi-2026-12-22" />);
    await fireEvent.press(screen.getByTestId('festival-accept'));
    await fireEvent.press(screen.getByTestId('festival-accept-sheet-close'));
    expect(screen.queryByTestId('festival-accept-sheet')).toBeNull();
    expect(creator).not.toHaveBeenCalled();
  });

  it('resets an edited item to the pack default', async () => {
    await renderScreen(<PackScreen packId="chinese" />);
    expect(screen.getByTestId('item-cn-reunion-dinner')).toHaveTextContent(/Edited/);
    await fireEvent.press(screen.getByTestId('edit-cn-reunion-dinner'));
    await fireEvent.press(screen.getByTestId('reset-cn-reunion-dinner'));
    expect(useCultureStore.getState().overrides['cn-reunion-dinner']).toBeUndefined();
  });

  it('reports a standing task that could not be added', async () => {
    registerTaskCreator(() => null);
    await renderScreen(<PackScreen packId="malayMuslim" />);
    await fireEvent.press(screen.getByTestId('standing-mm-prayer-room'));
    expect(screen.getByText("Couldn't add this task. Try again later.")).toBeTruthy();
  });

  it('switches the pack on from the pack screen switch', async () => {
    await renderScreen(<PackScreen packId="christian" />);
    expect(screen.getByRole('switch', { name: 'Switch pack on' })).not.toBeChecked();
    await fireEvent.press(screen.getByTestId('pack-switch'));
    expect(screen.getByRole('switch', { name: 'Switch pack off' })).toBeChecked();
  });
});

describe('festivalLook', () => {
  it('uses a moon for lunar days and the pack look otherwise', () => {
    expect(festivalLook({ pack: 'chinese', festivalId: 'lunarFirst' }).icon).toBe('moon');
    expect(festivalLook({ pack: 'christian', festivalId: 'christmas' })).toEqual({ icon: 'gift', tone: 'sky' });
  });
});
