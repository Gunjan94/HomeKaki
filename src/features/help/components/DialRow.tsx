import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, helperMinTouch, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Icon, IconTile, type IconName } from '@/core/ui';
import type { Tone } from '@/core/theme/tokens';
import { formatPhone } from '../domain/phone';
import { dial } from './dial';

export interface DialRowProps {
  name: string;
  phone: string;
  description?: string;
  icon?: IconName;
  tone?: Tone;
  badge?: string;
  testID?: string;
}

/** One phone line: tap anywhere on the row to call. */
export function DialRow({ name, phone, description, icon, tone = 'teal', badge, testID }: DialRowProps) {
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
      {icon ? <IconTile name={icon} tone={tone} /> : null}
      <View style={styles.text}>
        <AppText variant="headline">{name}</AppText>
        {description ? <AppText variant="subhead" muted>{description}</AppText> : null}
        <AppText variant="subhead" muted tabular>
          <AppText variant="subhead" weight="semibold" tabular color={ramp.sand[900]}>{number}</AppText>
          {badge ? ` · ${badge}` : ''}
        </AppText>
      </View>
      <View style={styles.callBtn}>
        <Icon name="phone" size={22} color={colors.onPrimary} />
      </View>
    </Pressable>
  );
}

/** Big 999 / 995 card: number, name and what it is for. */
export function EmergencyButton({ label, phone, description, icon, testID }: {
  label: string; phone: string; description?: string; icon: IconName; testID?: string;
}) {
  const { t } = useT('help');
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t('callA11y', { name: label, number: phone })}
      onPress={() => void dial(phone, (n) => t('dialFailed', { number: n }))}
      style={({ pressed }) => [styles.sos, pressed && styles.pressed]}
    >
      <View style={styles.sosTop}>
        <Icon name={icon} size={26} color={colors.onPrimary} />
        <AppText variant="display" tabular color={colors.onPrimary}>{phone}</AppText>
      </View>
      <AppText variant="headline" color={colors.onPrimary}>{label}</AppText>
      {description ? <AppText variant="subhead" color={colors.onPrimary} style={styles.sosDesc}>{description}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: helperMinTouch + 16,
    paddingVertical: spacing.md, paddingHorizontal: spacing.lg,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1, gap: 2 },
  callBtn: {
    width: helperMinTouch, height: helperMinTouch, borderRadius: helperMinTouch / 2, backgroundColor: ramp.teal[600],
    alignItems: 'center', justifyContent: 'center',
  },
  sos: {
    flex: 1, minHeight: 148, borderRadius: 20, backgroundColor: colors.danger,
    justifyContent: 'space-between', padding: spacing.lg, gap: spacing.xs,
  },
  sosTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sosDesc: { opacity: 0.9 },
});
