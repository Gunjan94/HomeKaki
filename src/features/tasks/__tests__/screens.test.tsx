import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerTopUpRequester } from '@/core/contracts/petty-cash';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import * as registry from '@/core/today/registry';
import { useSession } from '@/core/session/session-store';
import { COMPLETE_DELAY_MS, ToastProvider } from '@/core/ui';
import { NewTaskScreen } from '../screens/NewTaskScreen';
import { RequestsScreen } from '../screens/RequestsScreen';
import { TaskDetailScreen } from '../screens/TaskDetailScreen';
import { TasksScreen } from '../screens/TasksScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { completionFor, useTasks } from '../store';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: false })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file://proof.jpg' }] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

const TODAY = '2026-11-19';
const params = useLocalSearchParams as jest.Mock;
const as = (id: string) => useSession.getState().switchMember(id);
const pressAlertButton = (style: AlertButton['style']) => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as AlertButton[];
  buttons.find((b) => b.style === style)?.onPress?.();
};

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 10, 0));
  resetAllStores();
  jest.clearAllMocks();
  params.mockReturnValue({});
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterAll(() => resetClock());

describe('TodayScreen', () => {
  afterEach(() => jest.restoreAllMocks());
  const tick = async (row: string) => {
    jest.useFakeTimers();
    await fireEvent.press(screen.getByTestId(`today-${row}-check`));
    await act(() => jest.advanceTimersByTime(COMPLETE_DELAY_MS + 10));
    jest.useRealTimers();
  };
  it('lets the helper complete a task in one tap', async () => {
    as(DEMO_IDS.helper);
    await render(<TodayScreen />);
    expect(screen.getByTestId('now-card')).toBeTruthy();
    expect(screen.getByText('Today')).toBeTruthy();
    await tick(`task:task_lunch@${TODAY}`);
    expect(completionFor(useTasks.getState().completions, 'task_lunch', TODAY)?.status).toBe('done');
  });
  it('opens the detail for proof-required tasks', async () => {
    as(DEMO_IDS.helper);
    await render(<TodayScreen />);
    await tick(`task:task_bathroom@${TODAY}`);
    expect(router.push).toHaveBeenCalledWith(`/tasks/task_bathroom?date=${TODAY}`);
  });
  it('groups by part of day and folds done items', async () => {
    as(DEMO_IDS.helper);
    await render(<TodayScreen />);
    expect(screen.getByTestId('today-part-afternoon')).toBeTruthy();
    expect(screen.queryByTestId(`today-task:task_sweep@${TODAY}`)).toBeNull();
    await fireEvent.press(screen.getByTestId('today-done-morning'));
    expect(screen.getByTestId(`today-task:task_sweep@${TODAY}`)).toBeTruthy();
    expect(screen.getByText('Hide done')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`today-task:task_walk@${TODAY}-open`));
    expect(router.push).toHaveBeenCalledWith(`/tasks/task_walk?date=${TODAY}`);
  });
  it('shows answered and urgent tasks with a status chip', async () => {
    as(DEMO_IDS.helper);
    useTasks.getState().respond('task_walk', TODAY, DEMO_IDS.helper, { status: 'cantDo', reason: 'Hujan' });
    await render(<TodayScreen />);
    expect(screen.getByTestId(`today-task:task_walk@${TODAY}`)).toHaveTextContent(/Can't do/);
    expect(screen.queryByTestId(`today-task:task_walk@${TODAY}-check`)).toBeNull();
    expect(screen.getByTestId(`today-task:task_medicine@${TODAY}`)).toHaveTextContent(/Urgent/);
  });
  it('shows only urgent tasks on the rest day', async () => {
    useSession.getState().updateHousehold({ restDayOfWeek: 4 });
    as(DEMO_IDS.helper);
    await render(<TodayScreen />);
    expect(screen.getByText(/Collect Ah Ma/)).toBeTruthy();
    expect(screen.queryByTestId(`today-task:task_lunch@${TODAY}`)).toBeNull();
  });
  it('answers the Now task from the more sheet and undoes a Done from the toast', async () => {
    as(DEMO_IDS.helper);
    const real = registry.useAllTodayItems;
    jest.spyOn(registry, 'useAllTodayItems').mockImplementation(() => real().filter((i) => i.source === 'tasks'));
    await render(<ToastProvider><TodayScreen /></ToastProvider>);
    const doneCount = () => useTasks.getState().completions.filter((c) => c.status === 'done').length;
    const before = doneCount();
    jest.useFakeTimers();
    await fireEvent.press(screen.getByTestId('now-card-action'));
    await act(() => jest.advanceTimersByTime(COMPLETE_DELAY_MS + 10));
    jest.useRealTimers();
    expect(doneCount()).toBe(before + 1);
    await fireEvent.press(screen.getByText('Undo'));
    expect(doneCount()).toBe(before);
    await fireEvent.press(screen.getByTestId('now-card-more'));
    await fireEvent.press(screen.getByTestId('more-cantDo'));
    await fireEvent.press(screen.getByTestId('reason-noTime'));
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(useTasks.getState().completions.some((c) => c.status === 'cantDo')).toBe(true);
    await fireEvent.press(screen.getByTestId('now-card-more'));
    await fireEvent.press(screen.getByTestId('more-open'));
    expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/tasks\//));
  });
  it('family sees no complete button', async () => {
    await render(<TodayScreen />);
    expect(screen.getByTestId(`today-task:task_lunch@${TODAY}`)).toBeTruthy();
    expect(screen.queryByTestId(`today-task:task_lunch@${TODAY}-check`)).toBeNull();
  });
});

describe('TaskDetailScreen', () => {
  it("helper says can't do with a reason, family is alerted", async () => {
    as(DEMO_IDS.helper);
    params.mockReturnValue({ id: 'task_walk', date: TODAY });
    await render(<TaskDetailScreen />);
    await fireEvent.press(screen.getByTestId('respond-cantDo'));
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(screen.getByTestId('respond-error')).toHaveTextContent('Please give a reason');
    await fireEvent.changeText(screen.getByTestId('respond-text'), 'Hujan');
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(useAlerts.getState().alerts[0]).toMatchObject({ icon: '✋', title: '遛 Lucky' });
    expect(screen.getByTestId('completion')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('respond-undo'));
    expect(screen.getByTestId('response-panel')).toBeTruthy();
  });
  it('requires a proof photo before done', async () => {
    as(DEMO_IDS.helper);
    params.mockReturnValue({ id: 'task_bathroom', date: TODAY });
    await render(<TaskDetailScreen />);
    expect(screen.getByTestId('respond-done')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('proof-photo-camera'));
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('respond-done'));
    expect(completionFor(useTasks.getState().completions, 'task_bathroom', TODAY)?.proofUri).toBe('file://proof.jpg');
  });
  it('checks steps and posts comments', async () => {
    as(DEMO_IDS.helper);
    params.mockReturnValue({ id: 'task_bathroom' });
    await render(<TaskDetailScreen />);
    await fireEvent.press(screen.getByTestId('step-s1'));
    expect(useTasks.getState().stepChecks[`task_bathroom@${TODAY}`]).toEqual(['s1']);
    await fireEvent.changeText(screen.getByTestId('comment-input'), 'Sudah bersih');
    await fireEvent.press(screen.getByTestId('comment-send'));
    expect(useTasks.getState().comments.at(-1)).toMatchObject({ text: 'Sudah bersih', lang: 'id' });
  });
  it('viewer is read-only; owner can edit and delete', async () => {
    as(DEMO_IDS.viewer);
    params.mockReturnValue({ id: 'task_lunch' });
    const v = await render(<TaskDetailScreen />);
    expect(screen.getByTestId('comment-tc_seed1')).toBeTruthy();
    expect(screen.queryByTestId('response-panel')).toBeNull();
    expect(screen.queryByTestId('comment-input')).toBeNull();
    expect(screen.queryByTestId('task-manage')).toBeNull();
    await v.unmount();
    as(DEMO_IDS.owner);
    await render(<TaskDetailScreen />);
    await fireEvent.press(screen.getByTestId('task-manage'));
    await fireEvent.press(screen.getByTestId('task-edit'));
    expect(router.push).toHaveBeenCalledWith('/tasks/new?id=task_lunch');
    await fireEvent.press(screen.getByTestId('task-manage'));
    await fireEvent.press(screen.getByTestId('task-delete'));
    expect(Alert.alert).toHaveBeenCalledWith('Delete this task?', expect.any(String), expect.any(Array));
    pressAlertButton('cancel');
    expect(useTasks.getState().tasks.some((t) => t.id === 'task_lunch')).toBe(true);
    await fireEvent.press(screen.getByTestId('task-manage'));
    await fireEvent.press(screen.getByTestId('task-delete'));
    pressAlertButton('destructive');
    expect(useTasks.getState().tasks.some((t) => t.id === 'task_lunch')).toBe(false);
    expect(router.back).toHaveBeenCalled();
  });
  it('shows the date a moved occurrence now falls on (#1)', async () => {
    const id = (useTasks.getState().addTask({ title: 'Iron', lang: 'en', icon: '👔', repeat: { kind: 'daily' }, startDateKey: '2026-11-01', time: '18:00', createdBy: DEMO_IDS.owner }) as { value: string }).value;
    useTasks.getState().reschedule(id, '2026-11-18', TODAY);
    params.mockReturnValue({ id, date: '2026-11-18' });
    await render(<TaskDetailScreen />);
    expect(screen.getByText(/^Today · 18:00/)).toBeTruthy();
    expect(screen.getByText('To do')).toBeTruthy();
    expect(screen.queryByText('Not started')).toBeNull();
  });
  it('does not offer answers for a date the task does not occur on (#2)', async () => {
    as(DEMO_IDS.helper);
    params.mockReturnValue({ id: 'task_bills', date: TODAY });
    await render(<TaskDetailScreen />);
    expect(screen.queryByTestId('response-panel')).toBeNull();
  });
  it('helper picks a reason chip, asks for help or an item from sheets', async () => {
    as(DEMO_IDS.helper);
    params.mockReturnValue({ id: 'task_lunch', date: TODAY });
    const v = await render(<TaskDetailScreen />);
    await fireEvent.press(screen.getByTestId('respond-cantDo'));
    await fireEvent.press(screen.getByTestId('reason-itemOut'));
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(completionFor(useTasks.getState().completions, 'task_lunch', TODAY)).toMatchObject({ status: 'cantDo', reason: 'Item ran out', reasonLang: 'id' });
    expect(screen.queryByTestId('respond-sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId('respond-undo'));
    await fireEvent.press(screen.getByTestId('respond-needItem'));
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(screen.getByTestId('respond-error')).toHaveTextContent('Please name the item');
    await fireEvent.changeText(screen.getByTestId('respond-text'), 'Ikan 300 g');
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(completionFor(useTasks.getState().completions, 'task_lunch', TODAY)).toMatchObject({ status: 'needItem', itemName: 'Ikan 300 g' });
    await fireEvent.press(screen.getByTestId('respond-undo'));
    await fireEvent.press(screen.getByTestId('respond-needHelp'));
    await fireEvent.press(screen.getByTestId('respond-sheet-close'));
    expect(screen.queryByTestId('respond-sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId('respond-needHelp'));
    await fireEvent.press(screen.getByTestId('respond-send'));
    expect(completionFor(useTasks.getState().completions, 'task_lunch', TODAY)?.status).toBe('needHelp');
    await v.unmount();
  });
  it('owner skips a day from the manage sheet; back goes to the right tab', async () => {
    params.mockReturnValue({ id: 'task_lunch', date: TODAY });
    await render(<TaskDetailScreen />);
    await fireEvent.press(screen.getByTestId('task-manage'));
    await fireEvent.press(screen.getByTestId('task-skip'));
    expect(useTasks.getState().exceptions).toEqual([{ taskId: 'task_lunch', originalDateKey: TODAY, kind: 'skip' }]);
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(router.replace).toHaveBeenCalledWith('/plan');
  });
  it('shows not found', async () => {
    params.mockReturnValue({ id: 'missing' });
    await render(<TaskDetailScreen />);
    expect(screen.getByText('This task no longer exists')).toBeTruthy();
  });
});

describe('NewTaskScreen', () => {
  it('creates a task from a template and warns about overlaps', async () => {
    await render(<NewTaskScreen />);
    await fireEvent.press(screen.getByTestId('category-pets'));
    await fireEvent.press(screen.getByTestId('template-walkDog'));
    expect(screen.getByTestId('task-title').props.value).toBe('Walk the dog');
    expect(screen.getByText('1. Leash and poop bags')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('task-time'), '18:10');
    expect(screen.getByTestId('conflict-hint')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('task-save'));
    const created = useTasks.getState().tasks.at(-1);
    expect(created).toMatchObject({ title: 'Walk the dog', time: '18:10', templateId: 'walkDog', createdBy: DEMO_IDS.owner, assigneeId: DEMO_IDS.helper });
    expect(router.replace).toHaveBeenCalledWith(`/tasks/${created?.id}`);
  });
  it('custom weekly task with validation', async () => {
    await render(<NewTaskScreen />);
    await fireEvent.press(screen.getByTestId('custom-task'));
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(screen.getByTestId('task-error')).toHaveTextContent('Please fill this in');
    await fireEvent.changeText(screen.getByTestId('task-title'), 'Water orchids');
    await fireEvent.press(screen.getByTestId('repeat-weekly'));
    await fireEvent.press(screen.getByTestId('day-4'));
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(screen.getByTestId('task-error')).toHaveTextContent('Pick at least one day');
    await fireEvent.press(screen.getByTestId('day-2'));
    await fireEvent.changeText(screen.getByTestId('task-new-step'), 'Mist leaves');
    await fireEvent.press(screen.getByTestId('task-add-step'));
    expect(screen.getByLabelText('Remove step 1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(useTasks.getState().tasks.at(-1)).toMatchObject({ title: 'Water orchids', repeat: { kind: 'weekly', daysOfWeek: [2] } });
  });
  it('searches templates and hides care templates when the area is off', async () => {
    useSession.getState().updateHousehold({ care: { elderly: false, children: false, pets: false } });
    await render(<NewTaskScreen />);
    expect(screen.queryByTestId('category-pets')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('template-search'), 'dog');
    expect(screen.queryByTestId('template-walkDog')).toBeNull();
  });
  it('edits an existing task', async () => {
    params.mockReturnValue({ id: 'task_uniform' });
    await render(<NewTaskScreen />);
    await fireEvent.changeText(screen.getByTestId('task-time'), '19:30');
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(useTasks.getState().tasks.find((t) => t.id === 'task_uniform')?.time).toBe('19:30');
  });
  it('picks an icon, goes back to the library, and cancels', async () => {
    await render(<NewTaskScreen />);
    await fireEvent.press(screen.getByTestId('custom-task'));
    await fireEvent.press(screen.getByTestId('icon-leaf'));
    await fireEvent.changeText(screen.getByTestId('task-title'), 'Water orchids');
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(useTasks.getState().tasks.at(-1)).toMatchObject({ title: 'Water orchids', icon: 'leaf' });
  });
  it('returns from the form to the library', async () => {
    await render(<NewTaskScreen />);
    await fireEvent.press(screen.getByTestId('custom-task'));
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(screen.getByTestId('template-search')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('template-search'), 'zzzz');
    expect(screen.getByText('No tasks match your search')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(router.back).toHaveBeenCalled();
  });
  it('blocks helpers', async () => {
    as(DEMO_IDS.helper);
    await render(<NewTaskScreen />);
    expect(screen.getByText('You can view tasks but not change them.')).toBeTruthy();
  });
});

describe('RequestsScreen', () => {
  it('helper sends a money request and sees its status', async () => {
    as(DEMO_IDS.helper);
    await render(<RequestsScreen />);
    await fireEvent.press(screen.getByTestId('kind-needMoney'));
    await fireEvent.changeText(screen.getByTestId('request-text'), 'Beli sayur');
    await fireEvent.press(screen.getByTestId('request-send'));
    expect(screen.getByTestId('request-error')).toHaveTextContent('Please enter an amount');
    await fireEvent.changeText(screen.getByTestId('request-amount'), '20');
    await fireEvent.press(screen.getByTestId('request-send'));
    const r = useTasks.getState().requests[0];
    expect(r).toMatchObject({ kind: 'needMoney', amountCents: 2000, status: 'new' });
    expect(screen.getByTestId(`request-${r.id}`)).toHaveTextContent(/Sent/);
    expect(screen.queryByTestId(`resolve-${r.id}-topUp`)).toBeNull();
  });
  it('helper sees tiles, the rest-day swap and an empty list', async () => {
    as(DEMO_IDS.helper);
    useTasks.setState({ requests: [] });
    await render(<RequestsScreen />);
    expect(screen.getByText('Ask the family for something. They see it right away.')).toBeTruthy();
    expect(screen.getByText('No requests')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kind-rest'));
    expect(router.push).toHaveBeenCalledWith('/rest/propose');
    await fireEvent.press(screen.getByTestId('kind-question'));
    expect(screen.queryByTestId('request-amount')).toBeNull();
    await fireEvent.press(screen.getByTestId('request-sheet-close'));
    expect(screen.queryByTestId('request-sheet')).toBeNull();
  });
  it('formats request amounts like the wallet (#14)', async () => {
    as(DEMO_IDS.helper);
    useTasks.getState().addRequest(DEMO_IDS.helper, { kind: 'needMoney', text: 'Aircon', lang: 'id', amountCents: 120000 });
    await render(<RequestsScreen />);
    expect(screen.getByText(/S\$1,200\.00/)).toBeTruthy();
  });
  it('shows an error when a conversion fails (#4)', async () => {
    useTasks.getState().addRequest(DEMO_IDS.helper, { kind: 'question', text: 'x'.repeat(150), lang: 'en' });
    const id = useTasks.getState().requests[0].id;
    await render(<RequestsScreen />);
    await fireEvent.press(screen.getByTestId(`resolve-${id}-task`));
    expect(screen.getByTestId(`request-error-${id}`)).toHaveTextContent("Couldn't convert this request");
  });
  it('family marks new requests seen and resolves in one tap', async () => {
    const topUp = jest.fn(() => 'tu1');
    registerTopUpRequester(topUp);
    useTasks.getState().addRequest(DEMO_IDS.helper, { kind: 'needMoney', text: 'Pasar', lang: 'id', amountCents: 1500 });
    const id = useTasks.getState().requests[0].id;
    await render(<RequestsScreen />);
    expect(useTasks.getState().requests.find((r) => r.id === id)?.status).toBe('seen');
    await fireEvent.press(screen.getByTestId(`resolve-${id}-topUp`));
    expect(topUp).toHaveBeenCalledWith({ amountCents: 1500, reason: 'Pasar', lang: 'id', requestedBy: DEMO_IDS.helper });
    await fireEvent.press(screen.getByTestId(`done-${id}`));
    expect(useTasks.getState().requests.find((r) => r.id === id)?.status).toBe('done');
    expect(screen.queryByTestId('new-request')).toBeNull();
    expect(screen.queryByTestId('kind-needMoney')).toBeNull();
  });
  it('family approves a request', async () => {
    useTasks.getState().addRequest(DEMO_IDS.helper, { kind: 'question', text: 'Boleh libur Rabu?', lang: 'id' });
    const id = useTasks.getState().requests[0].id;
    await render(<RequestsScreen />);
    await fireEvent.press(screen.getByTestId(`approve-${id}`));
    expect(useTasks.getState().requests.find((r) => r.id === id)?.status).toBe('approved');
  });
});

describe('TasksScreen', () => {
  it('shows empty states with a create action and goes back from the stack route', async () => {
    useTasks.setState({ tasks: [], requests: [] });
    await render(<TasksScreen back />);
    expect(screen.getByText('No tasks today')).toBeTruthy();
    expect(screen.getByTestId('tasks-requests')).not.toHaveTextContent(/new/);
    await fireEvent.press(screen.getByText('New task'));
    expect(router.push).toHaveBeenCalledWith('/tasks/new');
    await fireEvent.press(screen.getByTestId('tab-all'));
    expect(screen.getByText('No tasks yet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(router.back).toHaveBeenCalled();
  });
  it('shows live status and reschedules from the week view', async () => {
    await render(<TasksScreen />);
    expect(screen.getByTestId(`live-task_sweep@${TODAY}`)).toHaveTextContent(/Done/);
    await fireEvent.press(screen.getByTestId('tab-week'));
    await fireEvent.press(screen.getByTestId(`move-task_tuition@${TODAY}`));
    await fireEvent.press(screen.getByTestId(`moveto-task_tuition@${TODAY}-2026-11-21`));
    expect(useTasks.getState().exceptions).toEqual([{ taskId: 'task_tuition', originalDateKey: TODAY, kind: 'move', toDateKey: '2026-11-21' }]);
    expect(screen.getByTestId(`week-task_tuition@${TODAY}`)).toHaveTextContent(/moved from Today/);
    await fireEvent.press(screen.getByTestId('tab-all'));
    expect(screen.getByTestId('all-task_bills')).toHaveTextContent(/Monthly on day 5/);
    await fireEvent.press(screen.getByTestId('all-task_bills'));
    expect(router.push).toHaveBeenCalledWith('/tasks/task_bills?date=2026-12-05');
    await fireEvent.press(screen.getByTestId('tasks-new'));
    expect(router.push).toHaveBeenCalledWith('/tasks/new');
  });
  it('picks a day from the strip and links to requests and festivals', async () => {
    await render(<TasksScreen />);
    await fireEvent.press(screen.getByTestId('strip-2026-11-21'));
    expect(screen.getByTestId('tab-today')).toHaveTextContent('Sat 21/11');
    expect(screen.getByTestId('live-task_sheets@2026-11-21')).toBeTruthy();
    expect(screen.getByTestId('tasks-requests')).toHaveTextContent(/1 new/);
    await fireEvent.press(screen.getByTestId('tasks-requests'));
    expect(router.push).toHaveBeenCalledWith('/tasks/requests');
    await fireEvent.press(screen.getByTestId('plan-culture'));
    expect(router.push).toHaveBeenCalledWith('/culture');
  });
  it('viewer sees the plan without a new-task button or move controls', async () => {
    as(DEMO_IDS.viewer);
    await render(<TasksScreen back />);
    expect(screen.queryByTestId('tasks-new')).toBeNull();
    await fireEvent.press(screen.getByTestId('tab-week'));
    expect(screen.queryByTestId(`move-task_tuition@${TODAY}`)).toBeNull();
    expect(screen.getByTestId('screen-back')).toBeTruthy();
  });
});
