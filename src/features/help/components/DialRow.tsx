import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText, Pill } from '@/core/ui';
import { formatPhone } from '../domain/phone';
import { dial } from './dial';

export interface DialRowProps {
  name: string;
  phone: string;
  description?: string;
  icon?: string;
  badge?: string;
  testID?: string;
}

export function DialRow({ name, phone, description, icon, badge, testID }: DialRowProps) {
  const { t } = useT('help');
  const number = formatPhone(phone);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t('callA11y', { name, number })}
      onPress={() => void dial(phone, (n) => t('dialFailed', { number: n }))}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {icon ? <AppText style={styles.icon}>{icon}</AppText> : null}
      <View style={styles.text}>
        <AppText variant="bodyLarge" bold>{name}</AppText>
        {description ? <AppText muted>{description}</AppText> : null}
        <AppText variant="title" color={colors.primaryDark}>{number}</AppText>
        {badge ? <Pill label={badge} tone="info" /> : null}
      </View>
      <View style={styles.callBtn}>
        <AppText variant="title">📞</AppText>
      </View>
    </Pressable>
  );
}

export function EmergencyButton({ label, phone, testID }: { label: string; phone: string; testID?: string }) {
  const { t } = useT('help');
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t('callA11y', { name: label, number: phone })}
      onPress={() => void dial(phone, (n) => t('dialFailed', { number: n }))}
      style={({ pressed }) => [styles.sos, pressed && styles.pressed]}
    >
      <AppText variant="display" color={colors.onPrimary}>{phone}</AppText>
      <AppText variant="bodyLarge" bold color={colors.onPrimary} style={styles.center}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch * 1.5,
    paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  pressed: { opacity: 0.7 },
  icon: { fontSize: 28, width: 40, textAlign: 'center' },
  text: { flex: 1, gap: 2 },
  callBtn: {
    width: minTouch + 8, height: minTouch + 8, borderRadius: radius.pill, backgroundColor: '#EAF6EC',
    alignItems: 'center', justifyContent: 'center',
  },
  sos: {
    flex: 1, minHeight: 120, borderRadius: radius.lg, backgroundColor: colors.danger,
    alignItems: 'center', justifyContent: 'center', padding: spacing.md, gap: spacing.xs,
  },
  center: { textAlign: 'center' },
});
