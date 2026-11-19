import type { Role } from './types';

/** Every permission-checked action in the app. Add new actions here (single source of truth). */
export type Action =
  | 'household.manage'
  | 'members.invite'
  | 'members.remove'
  | 'tasks.create'
  | 'tasks.complete'
  | 'tasks.review'
  | 'requests.create'
  | 'requests.resolve'
  | 'shopping.edit'
  | 'shopping.checkOff'
  | 'pettyCash.topUp'
  | 'pettyCash.spend'
  | 'pettyCash.approve'
  | 'rest.configure'
  | 'rest.propose'
  | 'rest.approve'
  | 'care.configure'
  | 'care.log'
  | 'culture.configure'
  | 'privateNotes.own';

const FAMILY_EDIT: readonly Action[] = [
  'tasks.create',
  'tasks.review',
  'requests.resolve',
  'shopping.edit',
  'shopping.checkOff',
];

const MATRIX: Readonly<Record<Role, readonly Action[]>> = {
  owner: [
    'household.manage', 'members.invite', 'members.remove', ...FAMILY_EDIT,
    'pettyCash.topUp', 'pettyCash.approve', 'rest.configure', 'rest.approve',
    'care.configure', 'care.log', 'culture.configure',
  ],
  coEmployer: [
    'members.invite', ...FAMILY_EDIT, 'pettyCash.topUp', 'pettyCash.approve',
    'rest.approve', 'care.configure', 'care.log', 'culture.configure',
  ],
  family: [...FAMILY_EDIT, 'care.log'],
  helper: [
    'tasks.complete', 'requests.create', 'shopping.edit', 'shopping.checkOff',
    'pettyCash.spend', 'rest.propose', 'care.log', 'privateNotes.own',
  ],
  viewer: [],
};

export function can(role: Role, action: Action): boolean {
  return MATRIX[role].includes(action);
}

export function isFamilyRole(role: Role): boolean {
  return role === 'owner' || role === 'coEmployer' || role === 'family';
}
