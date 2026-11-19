import type { FestivalId, PackId, PackItemKind, PackItemTemplate, ShoppingCategory } from '../domain/types';

interface Spec {
  readonly kind: PackItemKind;
  readonly icon: string;
  readonly festivals?: readonly FestivalId[];
  readonly daysBefore?: number;
  readonly during?: boolean;
  readonly weekly?: readonly number[];
  readonly time?: string;
  readonly steps?: number;
  readonly category?: ShoppingCategory;
  readonly quantity?: boolean;
}

function item(pack: PackId, id: string, s: Spec): PackItemTemplate {
  const base = `items.${id}`;
  return {
    id,
    pack,
    kind: s.kind,
    icon: s.icon,
    titleKey: `${base}.title`,
    festivals: s.festivals ?? [],
    daysBefore: s.daysBefore ?? 0,
    ...(s.during ? { during: true } : {}),
    ...(s.weekly ? { repeat: { kind: 'weekly' as const, daysOfWeek: s.weekly } } : {}),
    ...(s.time ? { time: s.time } : {}),
    ...(s.steps ? { stepKeys: Array.from({ length: s.steps }, (_, i) => `${base}.steps.${i + 1}`) } : {}),
    ...(s.kind === 'shopping'
      ? { shopping: { category: s.category ?? 'other', ...(s.quantity ? { quantityKey: `${base}.quantity` } : {}) } }
      : {}),
  };
}

const LUNAR_DAYS: readonly FestivalId[] = ['lunarFirst', 'lunarFifteenth'];
const FRIDAY = [5];

const CHINESE: readonly PackItemTemplate[] = [
  item('chinese', 'cn-spring-clean', { kind: 'task', icon: '🧹', festivals: ['cnyEve'], daysBefore: 3, steps: 4 }),
  item('chinese', 'cn-goodies', { kind: 'shopping', icon: '🍪', festivals: ['cnyDay1'], daysBefore: 7, category: 'dryGoods' }),
  item('chinese', 'cn-mandarins', { kind: 'shopping', icon: '🍊', festivals: ['cnyDay1'], daysBefore: 4, category: 'vegetables', quantity: true }),
  item('chinese', 'cn-ang-pao', { kind: 'task', icon: '🧧', festivals: ['cnyDay1'], daysBefore: 7 }),
  item('chinese', 'cn-reunion-shopping', { kind: 'shopping', icon: '🥬', festivals: ['cnyEve'], daysBefore: 2, category: 'meatFish' }),
  item('chinese', 'cn-reunion-dinner', { kind: 'task', icon: '🍲', festivals: ['cnyEve'], time: '16:00', steps: 3 }),
  item('chinese', 'cn-brooms-away', { kind: 'task', icon: '🧺', festivals: ['cnyEve'], time: '21:00' }),
  item('chinese', 'cn-no-sweep', { kind: 'info', icon: '🚫', festivals: ['cnyDay1', 'cnyDay2'] }),
  item('chinese', 'cn-visitors', { kind: 'task', icon: '🫖', festivals: ['cnyDay1', 'cnyDay2'], time: '09:00', steps: 3 }),
  item('chinese', 'cn-chap-goh-mei', { kind: 'task', icon: '🏮', festivals: ['chapGohMei'], time: '17:00' }),
  item('chinese', 'cn-qing-ming', { kind: 'task', icon: '🌸', festivals: ['qingMing'], daysBefore: 2 }),
  item('chinese', 'cn-ghost-etiquette', { kind: 'info', icon: '👻', festivals: ['hungryGhost'], during: true, steps: 3 }),
  item('chinese', 'cn-dumpling-ingredients', { kind: 'shopping', icon: '🎋', festivals: ['duanwu'], daysBefore: 3, category: 'dryGoods' }),
  item('chinese', 'cn-dumplings', { kind: 'task', icon: '🍙', festivals: ['duanwu'], daysBefore: 1 }),
  item('chinese', 'cn-mooncakes', { kind: 'shopping', icon: '🥮', festivals: ['midAutumn'], daysBefore: 7, category: 'dryGoods' }),
  item('chinese', 'cn-lanterns', { kind: 'task', icon: '🏮', festivals: ['midAutumn'], time: '19:00' }),
  item('chinese', 'cn-tangyuan-ingredients', { kind: 'shopping', icon: '🛒', festivals: ['dongzhi'], daysBefore: 2, category: 'dryGoods' }),
  item('chinese', 'cn-tangyuan', { kind: 'task', icon: '🍡', festivals: ['dongzhi'], time: '15:00' }),
  item('chinese', 'cn-vegetarian', { kind: 'info', icon: '🥬', festivals: LUNAR_DAYS }),
  item('chinese', 'cn-altar', { kind: 'task', icon: '🕯️', festivals: LUNAR_DAYS, time: '08:00', steps: 4 }),
  item('chinese', 'cn-incense-safety', { kind: 'rule', icon: '🔥' }),
];

const MALAY_MUSLIM: readonly PackItemTemplate[] = [
  item('malayMuslim', 'mm-fasting', { kind: 'info', icon: '🤲', festivals: ['ramadan'], during: true }),
  item('malayMuslim', 'mm-sahur', { kind: 'task', icon: '🌙', festivals: ['ramadan'], during: true, time: '04:30' }),
  item('malayMuslim', 'mm-iftar', { kind: 'task', icon: '🍽️', festivals: ['ramadan'], during: true, time: '18:00' }),
  item('malayMuslim', 'mm-dates', { kind: 'shopping', icon: '🌴', festivals: ['ramadan'], daysBefore: 3, category: 'dryGoods', quantity: true }),
  item('malayMuslim', 'mm-raya-clean', { kind: 'task', icon: '🧹', festivals: ['hariRayaPuasa'], daysBefore: 5, steps: 3 }),
  item('malayMuslim', 'mm-raya-kuih', { kind: 'shopping', icon: '🍪', festivals: ['hariRayaPuasa'], daysBefore: 7, category: 'dryGoods' }),
  item('malayMuslim', 'mm-open-house', { kind: 'task', icon: '🏡', festivals: ['hariRayaPuasa'], time: '10:00', steps: 3 }),
  item('malayMuslim', 'mm-raya-haji', { kind: 'task', icon: '🍛', festivals: ['hariRayaHaji'], daysBefore: 1 }),
  item('malayMuslim', 'mm-halal-kitchen', { kind: 'rule', icon: '🍳', steps: 4 }),
  item('malayMuslim', 'mm-prayer-room', { kind: 'task', icon: '🕌', weekly: FRIDAY, steps: 3 }),
];

const INDIAN_HINDU: readonly PackItemTemplate[] = [
  item('indianHindu', 'ih-pongal-ingredients', { kind: 'shopping', icon: '🛒', festivals: ['pongal'], daysBefore: 2, category: 'dryGoods' }),
  item('indianHindu', 'ih-pongal', { kind: 'task', icon: '🍚', festivals: ['pongal'], time: '07:00' }),
  item('indianHindu', 'ih-thaipusam', { kind: 'info', icon: '🙏', festivals: ['thaipusam'] }),
  item('indianHindu', 'ih-navratri-prep', { kind: 'task', icon: '🌼', festivals: ['navratri'], daysBefore: 1 }),
  item('indianHindu', 'ih-navratri', { kind: 'info', icon: '💃', festivals: ['navratri'], during: true }),
  item('indianHindu', 'ih-deepavali-clean', { kind: 'task', icon: '🧹', festivals: ['deepavali'], daysBefore: 5, steps: 3 }),
  item('indianHindu', 'ih-oil-lamps', { kind: 'shopping', icon: '🪔', festivals: ['deepavali'], daysBefore: 5, category: 'household', quantity: true }),
  item('indianHindu', 'ih-sweets', { kind: 'shopping', icon: '🍬', festivals: ['deepavali'], daysBefore: 3, category: 'dryGoods' }),
  item('indianHindu', 'ih-kolam', { kind: 'task', icon: '🎨', festivals: ['deepavali'], daysBefore: 1, time: '17:00', steps: 3 }),
  item('indianHindu', 'ih-lamps-lit', { kind: 'task', icon: '🪔', festivals: ['deepavali'], time: '18:30' }),
  item('indianHindu', 'ih-vegetarian-days', { kind: 'rule', icon: '🥗' }),
  item('indianHindu', 'ih-no-beef', { kind: 'rule', icon: '🚫' }),
  item('indianHindu', 'ih-prayer-room', { kind: 'task', icon: '🛕', weekly: FRIDAY, steps: 3 }),
];

const CHRISTIAN: readonly PackItemTemplate[] = [
  item('christian', 'ch-good-friday', { kind: 'info', icon: '✝️', festivals: ['goodFriday'] }),
  item('christian', 'ch-easter-eggs', { kind: 'shopping', icon: '🥚', festivals: ['easter'], daysBefore: 3, category: 'dryGoods' }),
  item('christian', 'ch-easter-lunch', { kind: 'task', icon: '🍗', festivals: ['easter'], time: '10:00' }),
  item('christian', 'ch-tree', { kind: 'task', icon: '🎄', festivals: ['christmas'], daysBefore: 14 }),
  item('christian', 'ch-dinner-shopping', { kind: 'shopping', icon: '🛒', festivals: ['christmas'], daysBefore: 4, category: 'meatFish' }),
  item('christian', 'ch-christmas-eve', { kind: 'task', icon: '🍽️', festivals: ['christmas'], daysBefore: 1, time: '16:00', steps: 3 }),
];

export const PACK_ICON: Readonly<Record<PackId, string>> = {
  chinese: '🏮', malayMuslim: '🌙', indianHindu: '🪔', christian: '🎄',
};

export const PACK_ITEMS: Readonly<Record<PackId, readonly PackItemTemplate[]>> = {
  chinese: CHINESE,
  malayMuslim: MALAY_MUSLIM,
  indianHindu: INDIAN_HINDU,
  christian: CHRISTIAN,
};

export const ALL_ITEMS: readonly PackItemTemplate[] = [...CHINESE, ...MALAY_MUSLIM, ...INDIAN_HINDU, ...CHRISTIAN];
