import { Image, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { memberName, useSession } from '@/core/session/session-store';
import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText, Pill, Row, TranslatedText } from '@/core/ui';
import { SHOP_ICONS } from '../domain/categories';
import type { ShoppingItem } from '../domain/items';
import { DietBadges } from './DietBadges';
import { GroceryName } from './GroceryName';

interface Props {
  item: ShoppingItem;
  onToggle?: () => void;
  onPress?: () => void;
  large?: boolean;
}

export function ItemRow({ item, onToggle, onPress, large }: Props) {
  const { t } = useT('shopping');
  const members = useSession((s) => s.members);
  const name = item.name.text;
  const qty = [item.quantity, item.unit ? t(`units.${item.unit}`) : undefined].filter(Boolean).join(' ');
  const details = [qty, item.brandNote, item.shop ? `${SHOP_ICONS[item.shop]} ${t(`shops.${item.shop}`)}` : undefined].filter(Boolean).join(' · ');
  const box = large ? 64 : minTouch;
  const sub = item.substitution;
  return (
    <View style={[styles.row, large && styles.large, item.checked && styles.done]}>
      <Pressable
        testID={`check-${item.id}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked, disabled: !onToggle }}
        accessibilityLabel={t(item.checked ? 'markNotBought' : 'markBought', { name })}
        disabled={!onToggle}
        onPress={onToggle}
        hitSlop={8}
        style={[styles.box, { width: box, height: box }, item.checked && styles.boxOn]}
      >
        <AppText variant={large ? 'display' : 'title'} color={item.checked ? colors.onPrimary : colors.textMuted}>
          {item.checked ? '✓' : ''}
        </AppText>
      </Pressable>
      <Pressable
        style={styles.body}
        onPress={onPress ?? onToggle}
        disabled={!onPress && !onToggle}
        accessibilityRole="button"
        accessibilityLabel={name}
        testID={`item-${item.id}`}
      >
        <GroceryName name={item.name} variant={large ? 'title' : 'bodyLarge'} bold={large} />
        {details ? <AppText variant={large ? 'bodyLarge' : 'caption'} muted>{details}</AppText> : null}
        <Row wrap gap={4}>
          <DietBadges diet={item.diet} />
          {item.source !== 'manual' ? <Pill label={t(`sources.${item.source}`)} /> : null}
          {sub && !sub.answer ? <Pill tone="warning" label={t('substitution.waiting')} /> : null}
          {sub?.answer ? <Pill tone="info" label={`💬 ${t('substitution.answer')}`} /> : null}
        </Row>
        {sub?.answer ? <TranslatedText text={sub.answer.text} lang={sub.answer.lang} variant="caption" /> : null}
        {item.requestedBy && !large ? (
          <AppText variant="caption" muted>{t('requestedBy', { name: memberName(members, item.requestedBy) })}</AppText>
        ) : null}
      </Pressable>
      {item.photoUri ? <Image source={{ uri: item.photoUri }} style={styles.thumb} accessibilityLabel={t('photo.preview')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch + 8, paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  large: { minHeight: 96, paddingVertical: spacing.md },
  done: { opacity: 0.55 },
  box: {
    borderRadius: radius.md, borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  boxOn: { backgroundColor: colors.success, borderColor: colors.success },
  body: { flex: 1, gap: 2 },
  thumb: { width: 48, height: 48, borderRadius: radius.sm },
});
