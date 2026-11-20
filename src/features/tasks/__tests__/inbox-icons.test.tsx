import { renderHook } from '@testing-library/react-native';

import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { iconFor, todayLook } from '../components/icons';
import { buildRequestInbox, useInboxItems } from '../inbox';
import { useTasks } from '../store';

const kindLabel = (k: string) => `kind:${k}`;

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 10, 0));
  resetAllStores();
});
afterAll(() => resetClock());

describe('buildRequestInbox', () => {
  it('lists open requests for members who can resolve them', () => {
    const { requests } = useTasks.getState();
    const items = buildRequestInbox({ requests, role: 'owner', memberId: DEMO_IDS.owner, kindLabel });
    expect(items).toHaveLength(requests.filter((r) => r.status !== 'done').length);
    expect(items.every((i) => i.id.startsWith('tasks:request:') && i.href === '/tasks/requests')).toBe(true);
    expect(buildRequestInbox({ requests, role: 'helper', memberId: DEMO_IDS.helper, kindLabel })).toHaveLength(0);
    expect(buildRequestInbox({ requests, role: 'owner', memberId: undefined, kindLabel })).toHaveLength(0);
  });

  it('marks money requests urgent and wires the actions to the store', () => {
    useTasks.setState({ requests: [] });
    useTasks.getState().addRequest(DEMO_IDS.helper, { kind: 'needMoney', text: 'Top up', lang: 'id', amountCents: 2000 });
    useTasks.getState().addRequest(DEMO_IDS.helper, { kind: 'question', text: 'Where?', lang: 'id' });
    const items = buildRequestInbox({ requests: useTasks.getState().requests, role: 'owner', memberId: DEMO_IDS.owner, kindLabel });
    const money = items.find((i) => i.title === 'Top up')!;
    const question = items.find((i) => i.title === 'Where?')!;
    expect(money).toMatchObject({ urgency: 'high', body: 'kind:needMoney · S$20.00', icon: 'coins' });
    expect(question).toMatchObject({ urgency: 'normal', body: 'kind:question' });
    expect(money.actions[0]).toMatchObject({ kind: 'primary', ns: 'tasks' });
    expect(money.actions.at(-1)).toMatchObject({ id: 'done', labelKey: 'requests.markDone' });

    const byId = (item: { id: string }) => useTasks.getState().requests.find((r) => `tasks:request:${r.id}` === item.id);
    money.actions.find((a) => a.id === 'done')!.onPress();
    expect(byId(money)?.status).toBe('done');
    question.actions[0].onPress();
    expect(byId(question)?.resolutions.length).toBeGreaterThan(0);
  });

  it('feeds the Home inbox through the hook for the current member', async () => {
    const { result } = await renderHook(() => useInboxItems());
    expect(result.current.length).toBeGreaterThan(0);
    useSession.getState().switchMember(DEMO_IDS.helper);
    const helper = await renderHook(() => useInboxItems());
    expect(helper.result.current).toHaveLength(0);
  });
});

describe('icons', () => {
  it('maps icon names, emoji with or without variation selectors, and falls back', () => {
    expect(iconFor('cart')).toBe('cart');
    expect(iconFor('🧹')).toBe('sparkle');
    expect(iconFor('🍽')).toBe('utensils');
    expect(iconFor('❄️')).toBe('sparkle');
    expect(iconFor('🦄')).toBe('list');
    expect(iconFor(undefined, 'paw')).toBe('paw');
  });

  it('uses the source look and turns urgent items red', () => {
    expect(todayLook({ source: 'carePet', icon: '', urgent: false })).toEqual({ icon: 'paw', tone: 'coral' });
    expect(todayLook({ source: 'tasks', icon: '💊', urgent: true })).toEqual({ icon: 'pill', tone: 'danger' });
  });
});
