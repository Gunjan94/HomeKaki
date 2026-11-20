import type { Role } from '@/core/session/types';
import type { IconName } from '@/core/ui/icons/paths';

/** Every file in src/app/(tabs). Which ones a role sees is decided here, not in the screens. */
export const TAB_NAMES = ['index', 'shopping', 'ask', 'me', 'home', 'plan', 'care', 'household', 'viewer'] as const;
export type TabName = (typeof TAB_NAMES)[number];

export const TAB_META: Readonly<Record<TabName, { icon: IconName; labelKey: string }>> = {
  index: { icon: 'list', labelKey: 'tabs.today' },
  shopping: { icon: 'cart', labelKey: 'tabs.shopping' },
  ask: { icon: 'ask', labelKey: 'tabs.ask' },
  me: { icon: 'user', labelKey: 'tabs.me' },
  home: { icon: 'home', labelKey: 'tabs.home' },
  plan: { icon: 'calendar', labelKey: 'tabs.plan' },
  care: { icon: 'heart', labelKey: 'tabs.care' },
  household: { icon: 'users', labelKey: 'tabs.household' },
  viewer: { icon: 'home', labelKey: 'tabs.viewer' },
};

const HELPER: readonly TabName[] = ['index', 'shopping', 'ask', 'me'];
const FAMILY: readonly TabName[] = ['home', 'plan', 'care', 'household'];
const VIEWER: readonly TabName[] = ['viewer'];

export function tabsFor(role: Role): readonly TabName[] {
  if (role === 'helper') return HELPER;
  if (role === 'viewer') return VIEWER;
  return FAMILY;
}

export function tabRoute(tab: TabName): string {
  return tab === 'index' ? '/' : `/${tab}`;
}

/** Where a role lands when the app opens or the person changes. */
export function landingRoute(role: Role): string {
  return tabRoute(tabsFor(role)[0]);
}

/** Ah Ma's simple mode has a single screen and no tab bar. */
export function showsTabBar(role: Role): boolean {
  return tabsFor(role).length > 1;
}
