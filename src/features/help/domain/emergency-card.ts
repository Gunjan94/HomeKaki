import type { Household, Member, Role } from '@/core/session/types';
import type { EmergencyContact } from './contacts';
import { formatPhone } from './phone';

export interface CardContact {
  readonly id: string;
  readonly name: string;
  readonly phone: string;
  readonly role?: Role;
}

export interface EmergencyCard {
  readonly householdName?: string;
  readonly address?: string;
  readonly contacts: readonly CardContact[];
}

const ROLE_ORDER: Readonly<Record<Role, number>> = { owner: 0, coEmployer: 1, family: 2, viewer: 3, helper: 4 };

export function buildEmergencyCard(
  household: Household | null,
  members: readonly Member[],
  extra: readonly EmergencyContact[],
): EmergencyCard {
  const people: CardContact[] = members
    .filter((m): m is Member & { phone: string } => !!m.phone)
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role])
    .map((m) => ({ id: m.id, name: m.displayName, phone: m.phone, role: m.role }));
  const others: CardContact[] = extra.map((c) => ({ id: c.id, name: c.label, phone: c.phone }));
  return { householdName: household?.name, address: household?.address, contacts: [...people, ...others] };
}

export function cardToText(card: EmergencyCard, labels: { address: string; contacts: string }): string {
  const lines: string[] = [];
  if (card.householdName) lines.push(card.householdName);
  if (card.address) lines.push(`${labels.address}: ${card.address}`);
  if (card.contacts.length > 0) {
    lines.push(`${labels.contacts}:`);
    for (const c of card.contacts) lines.push(`${c.name}: ${formatPhone(c.phone)}`);
  }
  return lines.join('\n');
}
