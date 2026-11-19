import type { RestStatus } from '@/core/contracts/rest';

export type { RestStatus };

export type HalfPart = 'am' | 'pm';

export interface HalfDay {
  readonly dayOfWeek: number; // 0 = Sunday
  readonly part: HalfPart;
}

export type RestPattern =
  | { readonly kind: 'full'; readonly dayOfWeek: number }
  | { readonly kind: 'halfDays'; readonly halves: readonly [HalfDay, HalfDay] };

export interface RestSettings {
  readonly pattern: RestPattern | null;
  readonly updatedBy?: string;
  readonly updatedAt?: string;
}

export interface LocalText {
  readonly text: string;
  readonly lang: string;
}

export type DecisionStatus = 'pending' | 'approved' | 'declined' | 'cancelled';
export type Decision = 'approved' | 'declined';

/** F4 — `swapTo` set = move the rest day on `date` to `swapTo`; unset = a planned extra rest day on `date`. */
export interface RestProposal {
  readonly id: string;
  readonly date: string;
  readonly swapTo?: string;
  readonly note?: LocalText;
  readonly status: DecisionStatus;
  readonly proposedBy: string;
  readonly createdAt: string;
  readonly decidedBy?: string;
  readonly decidedAt?: string;
}

export const LEAVE_TYPES = ['annual', 'home', 'medical', 'unpaid'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export interface LeaveRecord {
  readonly id: string;
  readonly type: LeaveType;
  readonly from: string;
  readonly to: string;
  readonly note?: LocalText;
  readonly photoUri?: string;
  readonly status: DecisionStatus;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly decidedBy?: string;
  readonly decidedAt?: string;
}
