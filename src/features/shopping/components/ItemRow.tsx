import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { memberName, useSession } from '@/core/session/session-store';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Chip, Icon, StatusPill, TranslatedText } from '@/core/ui';
import { JourneyTarget } from '@/core/journey';
import type { ShoppingItem } from '../domain/items';
import { DietBadges } from './DietBadges';
import { GroceryName } from './GroceryName';

interface CheckBoxProps {
  checked: boolean;
  label: string;
  onPress?: () => void;
  testID?: string;
}

/** 48 pt touch area around a 32 pt rounded box, as in direction A. */
export function CheckBox({ checked, label, onPress, testID }: CheckBoxProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !onPress }}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={6}
      style={styles.hit}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked ? <Icon name="check" size={20} color="#FFFFFF" strokeWidth={2.8} /> : null}
      </View>
    </Pressable>
  );
}

interface Props {
  item: ShoppingItem;
  onToggle?: () => void;
  onPress?: () => void;
  /** Store mode: taller row, bigger name, fewer details. */
  large?: boolean;
  /** Shown under the row (store mode: "Not here? Ask family", answers). */
  footer?: ReactNode;
}

export function ItemRow({ item, onToggle, onPress, large, footer }: Props) {
  const { t } = useT('shopping');
  const members = useSession((s) => s.members);
  const name = item.name.text;
  const qty = [item.quantity, item.unit ? t(`units.${item.unit}`) : undefined].filter(Boolean).join(' ');
  const details = [qty, item.brandNote].filter(Boolean).join(' · ');
  const sub = item.substitution;
  const requester = item.requestedBy ? members.find((m) => m.id === item.requestedBy) : undefined;
  const press = onPress ?? onToggle;
  const box = (
    <CheckBox
      checked={item.checked}
      label={t(item.checked ? 'markNotBought' : 'markBought', { name })}
      onPress={onToggle}
      testID={`check-${item.id}`}
    />
  );
  return (
    <View style={item.checked && styles.done}>
      <View style={[styles.row, large && styles.large]}>
        {large ? <JourneyTarget id={`shopping.store.check.${item.id}`} radius={12}>{box}</JourneyTarget> : box}
        <Pressable
          style={styles.body}
          onPress={press}
          disabled={!press}
          accessibilityRole="button"
          accessibilityLabel={name}
          testID={`item-${item.id}`}
        >
          <GroceryName
            name={item.name}
            variant={large ? 'title' : 'headline'}
            style={item.checked ? styles.struck : undefined}
          />
          {details ? <AppText variant="subhead" muted>{details}</AppText> : null}
          {large ? null : (
            <View style={styles.meta}>
              {item.shop ? <Chip icon="store" label={t(`shops.${item.shop}`)} tone="sand" /> : null}
              {item.source === 'pantry' ? <Chip icon="package" label={t('sources.pantry')} tone="amber" /> : null}
              {item.source !== 'manual' && item.source !== 'pantry' ? <Chip label={t(`sources.${item.source}`)} tone="sky" /> : null}
              {requester ? (
                <View style={styles.by}>
                  <Avatar name={requester.displayName} role={requester.role} size={18} />
                  <AppText variant="caption" weight="semibold" color={ramp.sand[800]}>
                    {t('requestedBy', { name: memberName(members, item.requestedBy) })}
                  </AppText>
                </View>
              ) : null}
              <DietBadges diet={item.diet} />
              {sub && !sub.answer ? <StatusPill tone="warning" icon="clock" label={t('substitution.waiting')} /> : null}
            </View>
          )}
          {sub?.answer && !large ? (
            <View style={styles.answer}>
              <StatusPill tone="info" icon="ask" label={t('substitution.answer')} />
              <TranslatedText text={sub.answer.text} lang={sub.answer.lang} variant="subhead" />
            </View>
          ) : null}
        </Pressable>
        {item.photoUri ? <Image source={{ uri: item.photoUri }} style={styles.thumb} accessibilityLabel={t('photo.preview')} /> : null}
      </View>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 64, paddingVertical: spacing.md, paddingLeft: 6, paddingRight: 14 },
  large: { minHeight: 76, gap: spacing.md },
  done: { opacity: 0.6 },
  hit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  box: {
    width: 32, height: 32, borderRadius: 10, borderWidth: 2, borderColor: ramp.sand[300],
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  boxOn: { backgroundColor: ramp.teal[600], borderColor: ramp.teal[600] },
  body: { flex: 1, minWidth: 0, gap: 2 },
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  by: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24, paddingLeft: 3, paddingRight: 9,
    borderRadius: radius.pill, backgroundColor: ramp.sand[100],
  },
  answer: { gap: 4, marginTop: 6 },
  thumb: { width: 48, height: 48, borderRadius: radius.xs },
});
