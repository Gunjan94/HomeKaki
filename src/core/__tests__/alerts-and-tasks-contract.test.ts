import { alertVisibleTo, notifyFamily, notifyHelper, openAlertsFor, registerAlertListener, useAlerts } from '@/core/alerts/store';
import { createTask, registerTaskCreator, registerTaskRemover, removeTask } from '@/core/contracts/tasks';
import { resetAllStores } from '@/core/data/persisted-store';
import { seedHousehold } from '@/core/demo/household-seed';
import { careEnabled } from '@/core/session/types';

describe('family alerts', () => {
  beforeEach(() => resetAllStores());

  it('notifies, lists open alerts per member and acknowledges immutably', () => {
    const heard: string[] = [];
    const off = registerAlertListener((a) => heard.push(a.title));
    const id = notifyFamily({ source: 'careElderly', severity: 'urgent', icon: '🚨', title: 'Needs help now' });
    const before = useAlerts.getState().alerts;
    expect(heard).toEqual(['Needs help now']);
    expect(openAlertsFor(before, 'm1').map((a) => a.id)).toEqual([id]);
    useAlerts.getState().acknowledge(id, 'm1');
    const after = useAlerts.getState().alerts;
    expect(after).not.toBe(before);
    expect(openAlertsFor(after, 'm1')).toEqual([]);
    expect(openAlertsFor(after, 'm2')).toHaveLength(1);
    useAlerts.getState().acknowledge(id, 'm1');
    expect(useAlerts.getState().alerts[0].acknowledgedBy).toEqual(['m1']);
    useAlerts.getState().clear(id);
    expect(useAlerts.getState().alerts).toEqual([]);
    off();
    notifyFamily({ source: 'tasks', severity: 'info', icon: 'i', title: 'x' });
    expect(heard).toHaveLength(1);
  });
});

describe('tasks contract', () => {
  it('returns null until the tasks feature registers', () => {
    const draft = { title: 'Sweep', lang: 'en', icon: '🧹', repeat: { kind: 'daily' } as const, createdBy: 'm' };
    expect(createTask(draft)).toBeNull();
    registerTaskCreator((d) => `task:${d.title}`);
    expect(createTask(draft)).toBe('task:Sweep');
  });
});

describe('care profile', () => {
  it('is on for the demo household, on for legacy households without a profile, and respects off', () => {
    expect(careEnabled(seedHousehold(), 'elderly')).toBe(true);
    expect(careEnabled({ ...seedHousehold(), care: undefined }, 'pets')).toBe(true);
    expect(careEnabled({ ...seedHousehold(), care: { elderly: false, children: true, pets: true } }, 'elderly')).toBe(false);
    expect(careEnabled(null, 'children')).toBe(false);
  });
});

describe('alert audience', () => {
  beforeEach(() => resetAllStores());
  it('routes helper alerts to helpers and family alerts to family roles', () => {
    notifyHelper({ source: 'rest', severity: 'info', icon: '🌙', title: 'Swap approved' });
    notifyFamily({ source: 'rest', severity: 'info', icon: '🌙', title: 'Swap proposed' });
    const all = useAlerts.getState().alerts;
    expect(openAlertsFor(all, 'h', 'helper').map((a) => a.title)).toEqual(['Swap approved']);
    expect(openAlertsFor(all, 'o', 'owner').map((a) => a.title)).toEqual(['Swap proposed']);
    expect(openAlertsFor(all, 'v', 'viewer').map((a) => a.title)).toEqual(['Swap proposed']);
    expect(alertVisibleTo({ ...all[0], audience: 'all' }, 'helper')).toBe(true);
  });
});

describe('task remover contract', () => {
  it('returns false until registered, then delegates', () => {
    expect(removeTask('t1')).toBe(false);
    registerTaskRemover((id) => id === 't1');
    expect(removeTask('t1')).toBe(true);
    expect(removeTask('t2')).toBe(false);
  });
});
