import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useT } from '@/core/i18n';
import { useAllInboxItems } from '@/core/inbox/registry';
import { TabBar } from '@/core/navigation/TabBar';
import { showsTabBar, TAB_META, TAB_NAMES, tabsFor, type TabName } from '@/core/navigation/role-tabs';
import { useCurrentRole } from '@/core/session/session-store';
import { NotificationScheduler } from '@/features/content/notifications/NotificationScheduler';

type TabBarRenderProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export default function TabsLayout() {
  const { t } = useT();
  const role = useCurrentRole();
  const visible = tabsFor(role);
  const needs = useAllInboxItems().length;

  const renderTabBar = ({ state, emitter, navigateToTab }: TabBarRenderProps) => {
    if (!showsTabBar(role)) return null;
    const active = state.routes[state.index]?.name;
    return (
      <TabBar
        large={role === 'helper'}
        active={active}
        items={visible.map((name) => ({
          name,
          label: t(TAB_META[name].labelKey),
          icon: TAB_META[name].icon,
          badge: name === 'home' && needs ? needs : undefined,
        }))}
        onPress={(name) => {
          const route = state.routes.find((r) => r.name === name);
          if (!route) return;
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (name !== active && !event.defaultPrevented) navigateToTab(route.key);
        }}
      />
    );
  };

  return (
    <>
      <NotificationScheduler />
      <Tabs tabBar={renderTabBar} screenOptions={{ headerShown: false }}>
        {TAB_NAMES.map((name: TabName) => (
          <Tabs.Screen key={name} name={name} options={{ title: t(TAB_META[name].labelKey), href: visible.includes(name) ? undefined : null }} />
        ))}
      </Tabs>
    </>
  );
}
