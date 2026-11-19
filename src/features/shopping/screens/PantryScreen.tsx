import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Pill, Row, Screen, TextField } from '@/core/ui';
import { CATEGORY_ICONS } from '../domain/categories';
import { sameItemName, STOCK_LEVELS, type PantryItem, type StockLevel } from '../domain/items';
import { GroceryName } from '../components/GroceryName';
import { useShopping } from '../store';

const LEVEL_COLOR: Record<StockLevel, string> = { full: colors.success, low: colors.warning, out: colors.danger };

/** D5 — pantry stock levels; Low/Out auto-adds to the shopping list. */
export function PantryScreen() {
  const { t } = useT('shopping');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const pantry = useShopping((s) => s.pantry);
  const items = useShopping((s) => s.items);
  const setStockLevel = useShopping((s) => s.setStockLevel);
  const addPantryItem = useShopping((s) => s.addPantryItem);
  const removePantryItem = useShopping((s) => s.removePantryItem);
  const [name, setName] = useState('');
  const canEdit = can(role, 'shopping.edit');
  const memberId = me?.id ?? '';

  const confirmRemove = (p: PantryItem) =>
    Alert.alert(t('pantry.removeTitle', { name: p.name.text }), undefined, [
      { text: t('common:actions.cancel'), style: 'cancel' },
      { text: t('common:actions.delete'), style: 'destructive', onPress: () => removePantryItem(p.id, memberId) },
    ]);

  const onList = (p: PantryItem) =>
    items.some((i) => !i.checked && (i.pantryItemId === p.id || sameItemName(i.name.text, p.name.text)));

  return (
    <Screen testID="pantry-screen" subtitle={t('pantry.subtitle')}>
      <Stack.Screen options={{ title: t('pantry.title') }} />
      {canEdit ? (
        <Card>
          <TextField label={t('pantry.addLabel')} value={name} onChangeText={setName} testID="pantry-name" />
          <Button compact icon="➕" label={t('pantry.add')} testID="pantry-add"
            onPress={() => {
              if (addPantryItem({ name: { text: name, lang: me?.language ?? 'en' } }, memberId)) setName('');
            }} />
        </Card>
      ) : null}
      {pantry.length === 0 ? <EmptyState icon="🥫" message={t('pantry.empty')} /> : null}
      {pantry.map((p) => (
        <Card key={p.id} testID={`pantry-${p.id}`} tone={p.level === 'full' ? 'default' : p.level === 'low' ? 'warning' : 'danger'}>
          <Row>
            <AppText variant="title">{CATEGORY_ICONS[p.category]}</AppText>
            <View style={{ flex: 1 }}>
              <GroceryName name={p.name} />
            </View>
            {onList(p) ? <Pill tone="info" label={`🛒 ${t('pantry.onList')}`} /> : null}
          </Row>
          <Row>
            {STOCK_LEVELS.map((lvl) => {
              const selected = p.level === lvl;
              const label = t(`pantry.levels.${lvl}`);
              return (
                <Pressable
                  key={lvl}
                  testID={`level-${p.id}-${lvl}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: !canEdit }}
                  accessibilityLabel={t('pantry.setLevel', { name: p.name.text, level: label })}
                  disabled={!canEdit}
                  onPress={() => setStockLevel(p.id, lvl, memberId)}
                  style={[styles.level, selected && { backgroundColor: LEVEL_COLOR[lvl], borderColor: LEVEL_COLOR[lvl] }]}
                >
                  <AppText bold color={selected ? colors.onPrimary : colors.text}>{label}</AppText>
                </Pressable>
              );
            })}
            {canEdit ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t('pantry.remove', { name: p.name.text })}
                onPress={() => confirmRemove(p)} style={styles.remove} testID={`pantry-remove-${p.id}`}>
                <AppText>🗑️</AppText>
              </Pressable>
            ) : null}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  level: {
    flex: 1, minHeight: minTouch, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, paddingHorizontal: spacing.sm,
  },
  remove: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
