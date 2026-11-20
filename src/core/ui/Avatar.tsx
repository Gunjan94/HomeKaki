import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { roleColors } from '@/core/theme/tokens';
import type { Role } from '@/core/session/types';
import { fontStyle } from './AppText';

export interface AvatarProps {
  name: string;
  role?: Role;
  size?: number;
  /** Ring in the background colour, for overlapping avatar stacks. */
  ring?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** "Mei Ling (Mum)" → "ML", "Siti" → "S", "阿嫲" → "阿". */
export function initials(name: string): string {
  const clean = name.replace(/\(.*?\)/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = [...words[0]][0] ?? '?';
  const second = words.length > 1 ? ([...words[words.length - 1]][0] ?? '') : '';
  return (first + second).toUpperCase();
}

export function Avatar({ name, role = 'family', size = 36, ring, style, testID }: AvatarProps) {
  const c = roleColors[role];
  const label = initials(name);
  return (
    <View
      testID={testID}
      accessibilityLabel={name}
      style={[
        styles.av,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg },
        ring && styles.ring,
        style,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={{
          color: c.fg,
          fontSize: Math.round(size * (label.length > 1 ? 0.36 : 0.44)),
          ...fontStyle('bold'),
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function AvatarStack({ people, size = 36 }: { people: readonly { name: string; role?: Role }[]; size?: number }) {
  return (
    <View style={styles.stack}>
      {people.map((p, i) => (
        <Avatar key={`${p.name}-${i}`} name={p.name} role={p.role} size={size} ring style={i ? { marginLeft: -8 } : undefined} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  av: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2.5, borderColor: '#FFFFFF' },
  stack: { flexDirection: 'row' },
});
