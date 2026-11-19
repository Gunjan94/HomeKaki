import { now, todayKey } from '@/core/data/clock';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { addDays, dayOfWeek } from './domain/dates';
import { occurrenceKey, type Task } from './domain/types';
import type { TasksData } from './store';

/** Demo data relative to today so the Today screen always has content. */
export function seedTasksData(): TasksData {
  const today = todayKey();
  const start = addDays(today, -14);
  const dow = dayOfWeek(today);
  const at = (minutesAgo: number) => new Date(now().getTime() - minutesAgo * 60_000).toISOString();
  const base = { startDateKey: start, durationMin: 30, proofRequired: false, urgent: false, source: 'manual' as const, createdAt: at(20_000) };
  const tasks: Task[] = [
    {
      ...base, id: 'task_sweep', title: 'Sweep and mop the floor', lang: 'en', icon: '🧹', repeat: { kind: 'daily' }, time: '09:00',
      steps: [{ id: 's1', text: 'Sweep every room' }, { id: 's2', text: 'Mop with floor cleaner' }], createdBy: DEMO_IDS.owner,
      templateId: 'mopFloor', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_lunch', title: '给阿嫲煮午饭（软食，少盐）', lang: 'zh-Hans', icon: '🍲', repeat: { kind: 'daily' }, time: '11:30',
      durationMin: 60, steps: [], createdBy: DEMO_IDS.coEmployer, templateId: 'cookSoftFood', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_bathroom', title: 'Clean the bathroom', lang: 'en', icon: '🚽', repeat: { kind: 'weekly', daysOfWeek: [dow, (dow + 3) % 7] },
      time: '14:00', durationMin: 45, proofRequired: true, createdBy: DEMO_IDS.owner, templateId: 'cleanBathroom', assigneeId: DEMO_IDS.helper,
      steps: [{ id: 's1', text: 'Scrub the wall tiles' }, { id: 's2', text: 'Clean the toilet' }, { id: 's3', text: 'Wash the floor' }],
    },
    {
      ...base, id: 'task_walk', title: '遛 Lucky', lang: 'zh-Hans', icon: '🦮', repeat: { kind: 'daily' }, time: '18:00', steps: [],
      createdBy: DEMO_IDS.coEmployer, templateId: 'walkDog', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_tuition', title: 'Fetch Ethan from tuition', lang: 'en', icon: '📘', repeat: { kind: 'weekly', daysOfWeek: [dow] },
      time: '18:15', steps: [], createdBy: DEMO_IDS.owner, templateId: 'tuitionPickUp', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_uniform', title: 'Iron the school uniform', lang: 'en', icon: '👔', repeat: { kind: 'weekdays' }, time: '20:00',
      steps: [], createdBy: DEMO_IDS.owner, templateId: 'ironUniform', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_sheets', title: 'Change the bedsheets', lang: 'en', icon: '🛏️', repeat: { kind: 'weekly', daysOfWeek: [6] }, steps: [],
      createdBy: DEMO_IDS.owner, templateId: 'changeBedsheets', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_bills', title: 'Pay the conservancy bill at AXS', lang: 'en', icon: '🧾', repeat: { kind: 'monthly', dayOfMonth: 5 },
      steps: [], createdBy: DEMO_IDS.coEmployer, templateId: 'payBills', assigneeId: DEMO_IDS.helper,
    },
    {
      ...base, id: 'task_medicine', title: 'Collect Ah Ma’s medicine at the polyclinic pharmacy', lang: 'en', icon: '💊',
      repeat: { kind: 'once', dateKey: today }, startDateKey: today, time: '15:30', urgent: true, steps: [], createdBy: DEMO_IDS.owner,
      templateId: 'collectMedicine', assigneeId: DEMO_IDS.helper,
    },
  ];
  return {
    tasks,
    exceptions: [],
    completions: [
      { occurrenceKey: occurrenceKey('task_sweep', today), taskId: 'task_sweep', dateKey: today, status: 'done', by: DEMO_IDS.helper, at: at(30) },
      {
        occurrenceKey: occurrenceKey('task_sweep', addDays(today, -1)), taskId: 'task_sweep', dateKey: addDays(today, -1), status: 'done',
        by: DEMO_IDS.helper, at: at(1440),
      },
    ],
    stepChecks: { [occurrenceKey('task_sweep', today)]: ['s1', 's2'] },
    comments: [
      { id: 'tc_seed1', taskId: 'task_lunch', text: '阿嫲今天牙痛，菜要煮得更软一点。', lang: 'zh-Hans', by: DEMO_IDS.coEmployer, at: at(180) },
      { id: 'tc_seed2', taskId: 'task_lunch', text: 'Baik Pak, saya masak bubur ikan.', lang: 'id', by: DEMO_IDS.helper, at: at(170) },
    ],
    requests: [
      {
        id: 'rq_seed1', kind: 'itemLow', text: 'Sabun cuci piring hampir habis', lang: 'id', createdBy: DEMO_IDS.helper, createdAt: at(300),
        updatedAt: at(240), status: 'seen', resolutions: [],
      },
      {
        id: 'rq_seed2', kind: 'question', text: 'Boleh saya pakai mesin cuci malam ini?', lang: 'id', createdBy: DEMO_IDS.helper,
        createdAt: at(60), updatedAt: at(60), status: 'new', resolutions: [],
      },
      {
        id: 'rq_seed3', kind: 'needMoney', text: 'Uang belanja pasar minggu ini', lang: 'id', amountCents: 5000, createdBy: DEMO_IDS.helper,
        createdAt: at(2000), updatedAt: at(1900), status: 'approved', resolutions: [{ kind: 'topUp', refId: null }],
      },
    ],
    nudged: [],
  };
}
