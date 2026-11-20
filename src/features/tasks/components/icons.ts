import type { TodayItem } from '@/core/today/types';
import type { Tone } from '@/core/theme/tokens';
import { isIconName, type IconName } from '@/core/ui';
import type { TemplateCategory } from '../domain/templates';
import type { RequestKind } from '../domain/types';

// Stored task / Today icons are emoji (user content and other features' data); the UI draws vector icons.
const GROUPS: readonly (readonly [IconName, readonly string[]])[] = [
  ['sparkle', ['🧹', '🧽', '🌀', '🚽', '🧼', '🪣', '🧴', '🪟', '🪞', '🔲', '🌬️', '❄️', '🗑️', '♻️', '🚮', '🛋️', '🚪', '🪑', '🪶', '🗄️', '🗃️', '🚰', '🕳️', '🎐', '✨', '🫧', '🧻', '🔥', '♨️']],
  ['utensils', ['🍲', '🍳', '🍽️', '🍚', '🍛', '🍜', '🍝', '🍞', '🍙', '🍱', '🥣', '🥗', '🥪', '🥟', '🥡', '🍴', '🥄', '🫖', '☕', '🍵', '🧃', '🥤', '🍪', '🍬', '🍡', '🥮', '🥨', '🥖', '🍗', '🍖', '🥩', '🥚', '🍉', '🍊', '🍌', '🍎', '🥬', '🥦', '🌶️', '🧂', '🧊']],
  ['shirt', ['👔', '👕', '👗', '🧺', '🧦', '🧥', '🧣', '👞', '👟', '🪡', '🧷']],
  ['school', ['📘', '📚', '📖', '🎒', '🏫', '✏️', '🖍️', '🎨', '🎹', '⚽', '🎾', '🏊', '🤸', '🛝', '🧸', '👶', '🍼', '🧒', '👧', '🚸', '🚌']],
  ['pill', ['💊', '💉']],
  ['medical', ['🩺', '🏥', '🩹', '🦷']],
  ['drop', ['🩸', '💧']],
  ['pulse', ['🌡️']],
  ['walk', ['🦮', '🦽', '🦯', '🚶', '🏃']],
  ['bath', ['🛁', '🚿', '🚻']],
  ['paw', ['🐕', '🐈', '🐾', '🐇', '🐹', '🐦', '🦴']],
  ['fish', ['🐟', '🐠']],
  ['rest', ['🛏️', '🛌', '😴', '🌙']],
  ['cart', ['🛒', '🛍️']],
  ['store', ['🏪', '🏬']],
  ['receipt', ['🧾']],
  ['coins', ['💵', '💳']],
  ['note', ['📝', '📋', '📄', '📬', '✉️', '💌', '📰']],
  ['wrench', ['🔧', '🛢️', '🖨️']],
  ['leaf', ['🌸', '💐', '🌼', '🪴', '🌱', '🌾', '🌴']],
  ['gift', ['🎉', '🎄', '🏮', '🧧', '🪔', '🕯️', '🕌', '🛕', '✝️', '☪️', '🎋', '🍾']],
  ['calendar', ['📅', '🗓️']],
  ['clock', ['⏰']],
  ['phone', ['📱']],
  ['lock', ['🔑']],
  ['siren', ['🚨', '🆘']],
  ['ask', ['❓']],
  ['help', ['🙋']],
  ['x-circle', ['✋']],
  ['package', ['📦']],
  ['smile', ['😊', '🙂', '😐', '😟']],
  ['heart', ['👵']],
];

const BY_EMOJI: ReadonlyMap<string, IconName> = new Map(
  GROUPS.flatMap(([name, emoji]) => emoji.map((e) => [e, name] as const)),
);

const strip = (s: string) => s.replace(/\uFE0F/g, '');
const BY_BARE: ReadonlyMap<string, IconName> = new Map([...BY_EMOJI].map(([k, v]) => [strip(k), v]));

/** Vector icon for a stored icon value (an icon name, or an emoji from older data / other features). */
export function iconFor(icon: string | undefined, fallback: IconName = 'list'): IconName {
  if (!icon) return fallback;
  if (isIconName(icon)) return icon;
  return BY_EMOJI.get(icon) ?? BY_BARE.get(strip(icon)) ?? fallback;
}

const SOURCE: Readonly<Record<TodayItem['source'], { icon: IconName; tone: Tone }>> = {
  tasks: { icon: 'list', tone: 'teal' },
  careElderly: { icon: 'heart', tone: 'plum' },
  careChild: { icon: 'school', tone: 'amber' },
  carePet: { icon: 'paw', tone: 'coral' },
  culture: { icon: 'gift', tone: 'coral' },
  rest: { icon: 'rest', tone: 'plum' },
};

export function todayLook(item: Pick<TodayItem, 'icon' | 'source' | 'urgent'>): { icon: IconName; tone: Tone } {
  const base = SOURCE[item.source];
  return { icon: iconFor(item.icon, base.icon), tone: item.urgent ? 'danger' : base.tone };
}

export const CATEGORY_TONE: Readonly<Record<TemplateCategory, Tone>> = {
  cleaning: 'teal', cooking: 'amber', laundry: 'sky', kids: 'amber', elderly: 'plum', pets: 'coral', errands: 'coral',
};

export const REQUEST_LOOK: Readonly<Record<RequestKind, { icon: IconName; tone: Tone }>> = {
  groceries: { icon: 'cart', tone: 'teal' },
  itemLow: { icon: 'package', tone: 'amber' },
  needMoney: { icon: 'coins', tone: 'coral' },
  applianceBroken: { icon: 'wrench', tone: 'sky' },
  question: { icon: 'ask', tone: 'plum' },
};

/** Icons offered in the task form (stored as icon names on new tasks). */
export const TASK_ICON_CHOICES: readonly IconName[] = [
  'sparkle', 'utensils', 'shirt', 'bath', 'cart', 'leaf', 'paw', 'school', 'pill', 'heart', 'wrench', 'receipt', 'home', 'note',
];
