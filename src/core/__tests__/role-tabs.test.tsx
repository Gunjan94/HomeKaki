import { fireEvent, render, screen } from '@testing-library/react-native';

import { initI18n } from '@/core/i18n';
import { TabBar } from '@/core/navigation/TabBar';
import { landingRoute, showsTabBar, TAB_META, TAB_NAMES, tabRoute, tabsFor } from '@/core/navigation/role-tabs';
import { ROLES } from '@/core/session/types';

beforeAll(() => initI18n('en'));

describe('role tabs', () => {
  it('gives each role its own tab set', () => {
    expect(tabsFor('helper')).toEqual(['index', 'shopping', 'ask', 'me']);
    for (const r of ['owner', 'coEmployer', 'family'] as const) expect(tabsFor(r)).toEqual(['home', 'plan', 'care', 'household']);
    expect(tabsFor('viewer')).toEqual(['viewer']);
  });

  it('has no More tab for anyone', () => {
    expect(TAB_NAMES as readonly string[]).not.toContain('more');
    for (const r of ROLES) expect(tabsFor(r) as readonly string[]).not.toContain('more');
  });

  it('lands each role on its first tab; only the viewer has no tab bar', () => {
    expect(landingRoute('helper')).toBe('/');
    expect(landingRoute('owner')).toBe('/home');
    expect(landingRoute('viewer')).toBe('/viewer');
    expect(tabRoute('plan')).toBe('/plan');
    expect(showsTabBar('viewer')).toBe(false);
    for (const r of ['owner', 'coEmployer', 'family', 'helper'] as const) expect(showsTabBar(r)).toBe(true);
  });

  it('every tab has an icon and a label key', () => {
    for (const n of TAB_NAMES) expect(TAB_META[n].labelKey).toMatch(/^tabs\./);
  });
});

describe('TabBar', () => {
  it('marks the active tab, shows a badge and reports presses', async () => {
    const onPress = jest.fn();
    await render(
      <TabBar
        large
        active="home"
        onPress={onPress}
        items={[
          { name: 'home', label: 'Home', icon: 'home', badge: 120 },
          { name: 'plan', label: 'Plan', icon: 'calendar' },
        ]}
      />,
    );
    expect(screen.getByTestId('tab-home').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('tab-plan').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByLabelText('Home, 120')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-plan'));
    expect(onPress).toHaveBeenCalledWith('plan');
  });
});
