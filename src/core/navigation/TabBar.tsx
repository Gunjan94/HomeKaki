import { Pressable, StyleSheet, View } from 'react-native';

import { colors, ramp, spacing } from '@/core/theme/tokens';
import { AppText } from '@/core/ui/AppText';
import { useSafeInsets } from '@/core/ui/use-safe-insets';
import { Icon, type IconName } from '@/core/ui/icons';

export interface TabBarItem {
  name: string;
  label: string;
  icon: IconName;
  badge?: number;
}

export interface TabBarProps {
  items: readonly TabBarItem[];
  active: string;
  onPress: (name: string) => void;
  /** Helper tabs use a slightly larger label. */
  large?: boolean;
}

/** Bottom tab bar: icon in a pill (teal-50 behind the selected one) above a short label. */
export function TabBar({ items, active, onPress, large }: TabBarProps) {
  const insets = useSafeInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]} accessibilityRole="tablist" testID="tab-bar">
      {items.map((it) => {
        const on = it.name === active;
        const color = on ? ramp.teal[700] : ramp.sand[600];
        return (
          <Pressable
            key={it.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.badge ? `${it.label}, ${it.badge}` : it.label}
            onPress={() => onPress(it.name)}
            style={styles.tab}
            testID={`tab-${it.name}`}
          >
            <View style={[styles.pill, on && styles.pillOn]}>
              <Icon name={it.icon} size={24} color={color} strokeWidth={on ? 2 : 1.75} />
              {it.badge ? (
                <View style={styles.badge}>
                  <AppText variant="caption" weight="bold" color="#FFFFFF" style={styles.badgeText}>{it.badge > 99 ? '99+' : it.badge}</AppText>
                </View>
              ) : null}
            </View>
            <AppText weight="semibold" color={color} numberOfLines={1} style={{ fontSize: large ? 12 : 11, lineHeight: 14 }}>
              {it.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', paddingTop: 6, paddingHorizontal: spacing.sm, backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ramp.sand[200],
  },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingTop: 2, minHeight: 52 },
  pill: { width: 58, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: ramp.teal[50] },
  badge: {
    position: 'absolute', top: -4, left: 34, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: colors.accent, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { fontSize: 11, lineHeight: 13 },
});
