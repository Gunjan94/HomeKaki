import type { LanguageCode } from '@/core/i18n/languages';

/** O = owner, C = co-employer, F = family member, H = helper, V = viewer (read-only, large font). */
export type Role = 'owner' | 'coEmployer' | 'family' | 'helper' | 'viewer';
export const ROLES: readonly Role[] = ['owner', 'coEmployer', 'family', 'helper', 'viewer'];

export type CultureId = 'chinese' | 'malayMuslim' | 'indianHindu' | 'christian';
export type HomeType = 'hdb' | 'condo' | 'landed';

export interface Member {
  readonly id: string;
  readonly householdId: string;
  readonly displayName: string;
  readonly role: Role;
  readonly language: LanguageCode;
  readonly largeText: boolean;
  readonly avatarEmoji: string;
  readonly phone?: string;
}

export interface Household {
  readonly id: string;
  readonly name: string;
  readonly homeType: HomeType;
  readonly cultures: readonly CultureId[];
  readonly address?: string;
  /** Helper's agreed weekly rest day, 0 = Sunday … 6 = Saturday. */
  readonly restDayOfWeek?: number;
  readonly quietHours: { readonly start: string; readonly end: string }; // "22:00" – "06:30"
  readonly createdAt: string;
}
