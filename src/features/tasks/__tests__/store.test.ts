import { useAlerts } from '@/core/alerts/store';
import { registerTopUpRequester } from '@/core/contracts/petty-cash';
import { registerShoppingAdder } from '@/core/contracts/shopping';
import { createTask } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { useSession } from '@/core/session/session-store';
import { occurrencesOnDate } from '../domain/recurrence';
import type { Task } from '../domain/types';
import { register } from '../register';
import { completionFor, useTasks } from '../store';

const TODAY = '2026-11-19'; // Thursday
const at = (h: number, m = 0, day = 19) => () => new Date(2026, 10, day, h, m);
const shopping = jest.fn((_req: unknown) => 'shop_1');
const topUp = jest.fn((_req: unknown) => 'topup_1');
const s = () => useTasks.getState();
const base = { title: 'Sweep', lang: 'en', icon: '🧹', repeat: { kind: 'daily' as const }, startDateKey: TODAY, createdBy: DEMO_IDS.owner };

beforeAll(() => {
  registerShoppingAdder(shopping);
  registerTopUpRequester(topUp);
});
beforeEach(() => {
  setClock(at(10));
  resetAllStores();
  shopping.mockClear();
  topUp.mockClear();
});
afterAll(() => resetClock());

describe('demo seed', () => {
  it('has today content relative to the clock, owned by demo members', () => {
    const today = occurrencesOnDate(s().tasks, TODAY, s().exceptions);
    expect(today.length).toBeGreaterThanOrEqual(6);
    const ids = Object.values(DEMO_IDS) as string[];
    expect(s().tasks.every((t) => ids.includes(t.createdBy))).toBe(true);
    expect(completionFor(s().completions, 'task_sweep', TODAY)?.status).toBe('done');
    setClock(at(10, 0, 24));
    resetAllStores();
    expect(occurrencesOnDate(s().tasks, '2026-11-24', s().exceptions).some((o) => o.taskId === 'task_medicine')).toBe(true);
  });
});

describe('tasks CRUD', () => {
  it('adds a validated task and rejects invalid ones', () => {
    const before = s().tasks;
    const res = s().addTask({ ...base, steps: ['Living room', 'Kitchen'], time: '08:00' });
    expect(res.ok).toBe(true);
    expect(s().tasks).not.toBe(before);
    const task = s().tasks.find((t) => res.ok && t.id === res.value) as Task;
    expect(task).toMatchObject({ title: 'Sweep', time: '08:00', durationMin: 30, proofRequired: false });
    expect(task.steps.map((x) => x.text)).toEqual(['Living room', 'Kitchen']);
    expect(s().addTask({ ...base, title: '' })).toEqual({ ok: false, error: 'required' });
  });
  it('updates keeping creator and step ids; deletes with cascade', () => {
    const id = (s().addTask({ ...base, steps: ['A'] }) as { value: string }).value;
    const stepId = s().tasks.find((t) => t.id === id)!.steps[0].id;
    expect(s().updateTask(id, { ...base, title: 'Sweep well', steps: ['A', 'B'], createdBy: 'someone' }).ok).toBe(true);
    const t = s().tasks.find((x) => x.id === id)!;
    expect(t).toMatchObject({ title: 'Sweep well', createdBy: DEMO_IDS.owner });
    expect(t.steps[0].id).toBe(stepId);
    expect(s().updateTask('nope', base)).toEqual({ ok: false, error: 'notFound' });
    expect(s().updateTask(id, { ...base, time: 'x' })).toEqual({ ok: false, error: 'invalidTime' });
    s().addComment(id, DEMO_IDS.owner, 'hi', 'en');
    s().respond(id, TODAY, DEMO_IDS.helper, { status: 'done' });
    s().deleteTask(id);
    expect(s().tasks.some((x) => x.id === id)).toBe(false);
    expect(s().comments.some((c) => c.taskId === id)).toBe(false);
    expect(s().completions.some((c) => c.taskId === id)).toBe(false);
  });
  it('registers the cross-feature task creator', () => {
    register();
    const id = createTask({ title: 'Bus', lang: 'en', icon: '🚌', repeat: { kind: 'weekdays' }, time: '06:45', createdBy: DEMO_IDS.owner, source: 'careChild' });
    expect(s().tasks.find((t) => t.id === id)).toMatchObject({ source: 'careChild', startDateKey: TODAY });
    expect(createTask({ title: '', lang: 'en', icon: 'x', repeat: { kind: 'daily' }, createdBy: 'm' })).toBeNull();
    const once = createTask({ title: 'Visit', lang: 'en', icon: 'x', repeat: { kind: 'once', dateKey: '2026-12-01' }, createdBy: 'm', urgent: true });
    expect(s().tasks.find((t) => t.id === once)).toMatchObject({ startDateKey: '2026-12-01', urgent: true });
  });
});

describe('helper responses (B6/B7)', () => {
  it('done replaces earlier answers immutably; undo clears it', () => {
    s().respond('task_lunch', TODAY, DEMO_IDS.helper, { status: 'needHelp' });
    const before = s().completions;
    expect(s().respond('task_lunch', TODAY, DEMO_IDS.helper, { status: 'done' }).ok).toBe(true);
    expect(s().completions).not.toBe(before);
    expect(s().completions.filter((c) => c.taskId === 'task_lunch')).toHaveLength(1);
    s().undoResponse('task_lunch', TODAY);
    expect(completionFor(s().completions, 'task_lunch', TODAY)).toBeUndefined();
  });
  it('requires a proof photo when the task asks for it', () => {
    expect(s().respond('task_bathroom', TODAY, DEMO_IDS.helper, { status: 'done' })).toEqual({ ok: false, error: 'proofRequired' });
    expect(s().respond('task_bathroom', TODAY, DEMO_IDS.helper, { status: 'done', proofUri: 'file://p.jpg' }).ok).toBe(true);
    expect(completionFor(s().completions, 'task_bathroom', TODAY)?.proofUri).toBe('file://p.jpg');
    expect(s().respond('nope', TODAY, DEMO_IDS.helper, { status: 'done' })).toEqual({ ok: false, error: 'notFound' });
  });
  it("can't do needs a reason and alerts the family", () => {
    expect(s().respond('task_walk', TODAY, DEMO_IDS.helper, { status: 'cantDo' })).toEqual({ ok: false, error: 'reasonRequired' });
    s().respond('task_walk', TODAY, DEMO_IDS.helper, { status: 'cantDo', reason: 'Hujan deras', reasonLang: 'id' });
    const alert = useAlerts.getState().alerts[0];
    expect(alert).toMatchObject({ source: 'tasks', severity: 'warning', icon: '✋', title: '遛 Lucky', titleLang: 'zh-Hans', fromMemberId: DEMO_IDS.helper });
    expect(alert.body).toContain('Hujan deras');
    expect(alert.href).toBe(`/tasks/task_walk?date=${TODAY}`);
    expect(completionFor(s().completions, 'task_walk', TODAY)).toMatchObject({ reason: 'Hujan deras', reasonLang: 'id' });
  });
  it('need help alerts; need item goes to the shopping list', () => {
    s().respond('task_lunch', TODAY, DEMO_IDS.helper, { status: 'needHelp' });
    expect(useAlerts.getState().alerts[0].icon).toBe('🙋');
    s().respond('task_lunch', TODAY, DEMO_IDS.helper, { status: 'needItem', itemName: 'Ikan', reasonLang: 'id' });
    expect(shopping).toHaveBeenCalledWith({ name: 'Ikan', lang: 'id', requestedBy: DEMO_IDS.helper, source: 'request' });
    expect(useAlerts.getState().alerts[0].icon).toBe('🛒');
  });
  it('done does not alert', () => {
    const n = useAlerts.getState().alerts.length;
    s().respond('task_lunch', TODAY, DEMO_IDS.helper, { status: 'done' });
    expect(useAlerts.getState().alerts).toHaveLength(n);
  });
});

describe('steps, comments, reschedule', () => {
  it('toggles steps per occurrence', () => {
    s().toggleStep('task_bathroom', TODAY, 's1');
    s().toggleStep('task_bathroom', TODAY, 's2');
    s().toggleStep('task_bathroom', TODAY, 's1');
    expect(s().stepChecks[`task_bathroom@${TODAY}`]).toEqual(['s2']);
  });
  it('stores comments with their language', () => {
    const r = s().addComment('task_lunch', DEMO_IDS.helper, ' Sudah ', 'id');
    expect(r.ok).toBe(true);
    expect(s().comments.at(-1)).toMatchObject({ text: 'Sudah', lang: 'id', by: DEMO_IDS.helper });
    expect(s().addComment('task_lunch', DEMO_IDS.helper, '  ', 'id')).toEqual({ ok: false, error: 'required' });
    expect(s().addComment('nope', DEMO_IDS.helper, 'x', 'id')).toEqual({ ok: false, error: 'notFound' });
  });
  it('moves and skips occurrences', () => {
    expect(s().reschedule('task_tuition', TODAY, '2026-11-21')).toBe(true);
    expect(occurrencesOnDate(s().tasks, TODAY, s().exceptions).some((o) => o.taskId === 'task_tuition')).toBe(false);
    expect(occurrencesOnDate(s().tasks, '2026-11-21', s().exceptions).find((o) => o.taskId === 'task_tuition')?.moved).toBe(true);
    expect(s().reschedule('task_tuition', '2026-11-20', '2026-11-21')).toBe(false);
    expect(s().reschedule('nope', TODAY, TODAY)).toBe(false);
    expect(s().skip('task_walk', TODAY)).toBe(true);
    expect(occurrencesOnDate(s().tasks, TODAY, s().exceptions).some((o) => o.taskId === 'task_walk')).toBe(false);
    expect(s().skip('task_walk', '2020-01-01')).toBe(false);
  });
});

describe('helper requests (C1-C3)', () => {
  it('groceries go straight to shopping and notify the family', () => {
    const r = s().addRequest(DEMO_IDS.helper, { kind: 'groceries', text: 'Telur', lang: 'id' });
    expect(r.ok).toBe(true);
    expect(shopping).toHaveBeenCalledWith({ name: 'Telur', lang: 'id', requestedBy: DEMO_IDS.helper, source: 'request' });
    expect(s().requests[0]).toMatchObject({ status: 'new', resolutions: [{ kind: 'shopping', refId: 'shop_1' }] });
    expect(useAlerts.getState().alerts[0]).toMatchObject({ source: 'requests', title: 'Telur', titleLang: 'id' });
  });
  it('validates input', () => {
    expect(s().addRequest(DEMO_IDS.helper, { kind: 'needMoney', text: 'Pasar', lang: 'id' })).toEqual({ ok: false, error: 'amountRequired' });
    expect(s().addRequest(DEMO_IDS.helper, { kind: 'question', text: '', lang: 'id' })).toEqual({ ok: false, error: 'required' });
  });
  it('family sees, approves and finishes; status never goes back', () => {
    const id = (s().addRequest(DEMO_IDS.helper, { kind: 'question', text: 'Boleh?', lang: 'id' }) as { value: string }).value;
    s().markSeen([id]);
    expect(s().requests.find((r) => r.id === id)?.status).toBe('seen');
    const before = s().requests;
    s().markSeen([id]);
    expect(s().requests).toBe(before);
    expect(s().setRequestStatus(id, 'done')).toBe(true);
    expect(s().setRequestStatus(id, 'seen')).toBe(false);
    expect(s().setRequestStatus('nope', 'done')).toBe(false);
    expect(s().resolveRequest(id, 'task', DEMO_IDS.owner)).toEqual({ ok: false, error: 'alreadyDone' });
  });
  it('turns a request into a task, a shopping item or a top-up in one tap (C2)', () => {
    const money = (s().addRequest(DEMO_IDS.helper, { kind: 'needMoney', text: 'Pasar', lang: 'id', amountCents: 3000 }) as { value: string }).value;
    expect(s().resolveRequest(money, 'topUp', DEMO_IDS.owner)).toEqual({ ok: true, value: 'topup_1' });
    expect(topUp).toHaveBeenCalledWith({ amountCents: 3000, reason: 'Pasar', lang: 'id', requestedBy: DEMO_IDS.helper });
    expect(s().requests.find((r) => r.id === money)?.status).toBe('approved');

    const broken = (s().addRequest(DEMO_IDS.helper, { kind: 'applianceBroken', text: 'Aircon bocor', lang: 'id' }) as { value: string }).value;
    const res = s().resolveRequest(broken, 'task', DEMO_IDS.owner);
    const task = s().tasks.find((t) => res.ok && t.id === res.value);
    expect(task).toMatchObject({ title: 'Aircon bocor', lang: 'id', icon: '🔧', repeat: { kind: 'once', dateKey: TODAY }, createdBy: DEMO_IDS.owner });
    expect(s().resolveRequest(broken, 'shopping', DEMO_IDS.owner)).toEqual({ ok: true, value: 'shop_1' });
    expect(s().requests.find((r) => r.id === broken)?.resolutions.map((x) => x.kind)).toEqual(['task', 'shopping']);
    expect(s().resolveRequest(broken, 'topUp', DEMO_IDS.owner)).toEqual({ ok: false, error: 'amountRequired' });
    expect(s().resolveRequest('nope', 'task', DEMO_IDS.owner)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('nudges (B9/B12)', () => {
  const only = (task: Partial<Task>) =>
    useTasks.setState({
      tasks: [{ ...s().tasks[0], id: 'n1', title: 'Hang laundry', repeat: { kind: 'daily' }, time: '09:00', urgent: false, ...task }],
      completions: [],
      exceptions: [],
      nudged: [],
    });
  const nudges = () => useAlerts.getState().alerts.filter((a) => a.icon === '⏰');

  it('nudges once after the due time', () => {
    only({});
    setClock(at(9, 5));
    expect(s().runNudges()).toBe(0);
    setClock(at(9, 20));
    expect(s().runNudges()).toBe(1);
    expect(s().runNudges()).toBe(0);
    expect(nudges()).toHaveLength(1);
    expect(nudges()[0]).toMatchObject({ title: 'Hang laundry', href: `/tasks/n1?date=${TODAY}` });
  });
  it('skips answered tasks and quiet hours', () => {
    only({ time: '21:50' });
    setClock(at(22, 30));
    expect(s().runNudges()).toBe(0);
    only({});
    s().respond('n1', TODAY, DEMO_IDS.helper, { status: 'done' });
    setClock(at(10));
    expect(s().runNudges()).toBe(0);
  });
  it('stays silent on the rest day unless urgent', () => {
    setClock(at(10, 0, 22)); // Sunday = demo rest day
    only({});
    expect(s().runNudges()).toBe(0);
    only({ urgent: true });
    expect(s().runNudges()).toBe(1);
    useSession.getState().updateHousehold({ restDayOfWeek: undefined });
    only({});
    expect(s().runNudges()).toBe(1);
  });
});
