import type { Tone } from '@/core/theme/tokens';
import type { IconName } from '@/core/ui';
import type { FestivalOccurrence, PackId, PackItemKind } from '../domain/types';

export interface Look {
  readonly icon: IconName;
  readonly tone: Tone;
}

// The pack data keeps its emoji for generated task content; the UI uses these vector icons instead.
export const PACK_LOOK: Readonly<Record<PackId, Look>> = {
  chinese: { icon: 'sparkle', tone: 'coral' },
  malayMuslim: { icon: 'moon', tone: 'success' },
  indianHindu: { icon: 'sun', tone: 'amber' },
  christian: { icon: 'gift', tone: 'sky' },
};

export const KIND_LOOK: Readonly<Record<PackItemKind, Look>> = {
  task: { icon: 'check-circle', tone: 'teal' },
  shopping: { icon: 'cart', tone: 'coral' },
  info: { icon: 'info', tone: 'sky' },
  rule: { icon: 'shield', tone: 'sand' },
};

export function festivalLook(occ: Pick<FestivalOccurrence, 'pack' | 'festivalId'>): Look {
  if (occ.festivalId === 'lunarFirst' || occ.festivalId === 'lunarFifteenth') return { icon: 'moon', tone: 'sand' };
  return PACK_LOOK[occ.pack];
}
