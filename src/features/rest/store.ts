import { notifyFamily, notifyHelper } from '@/core/alerts/store';
import { now, todayKey } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { i18n } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useSession } from '@/core/session/session-store';
import type { Role } from '@/core/session/types';
import type { RestState } from './domain/schedule';
import type { Decision, LeaveRecord, RestPattern, RestProposal } from './domain/types';
import {
  parsePattern, validateLeave, validateProposal,
  type LeaveError, type LeaveInput, type ProposalError, type ProposalInput, type Result,
} from './domain/validation';
import { seedRest, type RestData } from './seed';

export interface Actor {
  readonly id: string;
  readonly role: Role;
}

type Forbidden = 'forbidden';

export interface RestActions {
  setPattern: (pattern: RestPattern, actor: Actor) => boolean;
  propose: (input: ProposalInput, actor: Actor) => Result<string, ProposalError | Forbidden>;
  decideProposal: (id: string, decision: Decision, actor: Actor) => boolean;
  cancelProposal: (id: string, actor: Actor) => boolean;
  addLeave: (input: LeaveInput, actor: Actor) => Result<string, LeaveError | Forbidden>;
  decideLeave: (id: string, decision: Decision, actor: Actor) => boolean;
  cancelLeave: (id: string, actor: Actor) => boolean;
}

export function toRestState(d: RestData, fallbackRestDayOfWeek?: number): RestState {
  return { pattern: d.settings.pattern, proposals: d.proposals, leave: d.leave, fallbackRestDayOfWeek };
}

const fallbackDay = () => useSession.getState().household?.restDayOfWeek;
const nameOf = (id: string) => useSession.getState().members.find((m) => m.id === id)?.displayName ?? '';
const tr = (key: string, opts?: Record<string, unknown>) => i18n.t(`rest:${key}`, opts ?? {});

function alert(titleKey: string, actor: Actor, opts?: Record<string, unknown>, href = '/rest', toHelper = false) {
  (toHelper ? notifyHelper : notifyFamily)({
    source: 'rest', severity: 'info', icon: '🌙', href, fromMemberId: actor.id,
    title: tr(titleKey, { name: nameOf(actor.id), ...opts }), titleLang: i18n.language,
  });
}

export const useRest = createPersistedStore<RestData, RestActions>('rest', seedRest, (set, get) => {
  const decided = (decision: Decision, actor: Actor) => ({ status: decision, decidedBy: actor.id, decidedAt: now().toISOString() });

  return {
    setPattern: (pattern, actor) => {
      const valid = parsePattern(pattern);
      if (!valid || !can(actor.role, 'rest.configure')) return false;
      set({ settings: { pattern: valid, updatedBy: actor.id, updatedAt: now().toISOString() } });
      useSession.getState().updateHousehold({ restDayOfWeek: valid.kind === 'full' ? valid.dayOfWeek : undefined });
      return true;
    },

    propose: (input, actor) => {
      if (!can(actor.role, 'rest.propose')) return { ok: false, error: 'forbidden' };
      const r = validateProposal(input, toRestState(get(), fallbackDay()), todayKey());
      if (!r.ok) return r;
      const p: RestProposal = { ...r.value, id: newId('rp'), status: 'pending', proposedBy: actor.id, createdAt: now().toISOString() };
      set({ proposals: [p, ...get().proposals] });
      alert('alerts.proposed', actor);
      return { ok: true, value: p.id };
    },

    decideProposal: (id, decision, actor) => {
      const target = get().proposals.find((p) => p.id === id);
      if (!target || target.status !== 'pending' || !can(actor.role, 'rest.approve')) return false;
      set({ proposals: get().proposals.map((p) => (p.id === id ? { ...p, ...decided(decision, actor) } : p)) });
      alert(decision === 'approved' ? 'alerts.proposalApproved' : 'alerts.proposalDeclined', actor, undefined, '/rest', true);
      return true;
    },

    cancelProposal: (id, actor) => {
      const target = get().proposals.find((p) => p.id === id);
      if (!target || target.status !== 'pending' || target.proposedBy !== actor.id) return false;
      set({ proposals: get().proposals.map((p) => (p.id === id ? { ...p, status: 'cancelled' } : p)) });
      return true;
    },

    addLeave: (input, actor) => {
      const employer = can(actor.role, 'rest.approve');
      if (!employer && !can(actor.role, 'rest.propose')) return { ok: false, error: 'forbidden' };
      const r = validateLeave(input, get().leave);
      if (!r.ok) return r;
      const at = now().toISOString();
      const rec: LeaveRecord = {
        ...r.value, id: newId('lv'), createdBy: actor.id, createdAt: at,
        ...(employer ? { status: 'approved', decidedBy: actor.id, decidedAt: at } : { status: 'pending' }),
      };
      set({ leave: [rec, ...get().leave] });
      if (!employer) alert('alerts.leaveAdded', actor, { type: tr(`leave.types.${rec.type}`) }, '/rest/leave');
      return { ok: true, value: rec.id };
    },

    decideLeave: (id, decision, actor) => {
      const target = get().leave.find((l) => l.id === id);
      if (!target || target.status !== 'pending' || !can(actor.role, 'rest.approve')) return false;
      set({ leave: get().leave.map((l) => (l.id === id ? { ...l, ...decided(decision, actor) } : l)) });
      alert(decision === 'approved' ? 'alerts.leaveApproved' : 'alerts.leaveDeclined', actor, undefined, '/rest/leave', true);
      return true;
    },

    cancelLeave: (id, actor) => {
      const target = get().leave.find((l) => l.id === id);
      if (!target || (target.status !== 'pending' && target.status !== 'approved')) return false;
      const ownPending = target.status === 'pending' && target.createdBy === actor.id;
      if (!ownPending && !can(actor.role, 'rest.approve')) return false;
      set({ leave: get().leave.map((l) => (l.id === id ? { ...l, status: 'cancelled' } : l)) });
      return true;
    },
  };
});
