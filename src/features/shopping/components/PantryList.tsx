import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { colors, ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, EmptyState, Icon, ListGroup, ListRow, Sheet, TextField } from '@/core/ui';
import { sameItemName, STOCK_LEVELS, type PantryItem } from '../domain/items';
import { useShopping } from '../store';
import { GroceryName } from './GroceryName';

/** D5 — pantry stock levels; Low/Out puts the item on the list. */
export function PantryList() {
  const { t } = useT('shopping');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const pantry = useShopping((s) => s.pantry);
  const items = useShopping((s) => s.items);
  const setStockLevel = useShopping((s) => s.setStockLevel);
  const addPantryItem = useShopping((s) => s.addPantryItem);
  const removePantryItem = useShopping((s) => s.removePantryItem);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<PantryItem | undefined>();
  const canEdit = can(role, 'shopping.edit');
  const memberId = me?.id ?? '';

  const onList = (p: PantryItem) =>
    items.some((i) => !i.checked && (i.pantryItemId === p.id || sameItemName(i.name.text, p.name.text)));

  const add = () => {
    if (addPantryItem({ name: { text: name, lang: me?.language ?? 'en' } }, memberId)) {
      setName('');
      setAdding(false);
    }
  };
  const confirmRemove = (p: PantryItem) =>
    Alert.alert(t('pantry.removeTitle', { name: p.name.text }), undefined, [
      { text: t('common:actions.cancel'), style: 'cancel' },
      {
        text: t('common:actions.delete'),
        style: 'destructive',
        onPress: () => {
          removePantryItem(p.id, memberId);
          setSelected(undefined);
        },
      },
    ]);

  return (
    <View style={styles.wrap} testID="pantry-list">
      <View style={styles.notice}>
        <Icon name="info" size={20} color={ramp.sand[700]} />
        <AppText variant="subhead" color={ramp.sand[800]} style={styles.flex}>{t('pantry.subtitle')}</AppText>
      </View>
      {pantry.length === 0 ? <EmptyState icon="package" tone="amber" message={t('pantry.empty')} /> : null}
      {pantry.length > 0 || canEdit ? (
        <ListGroup>
          {[
            ...pantry.map((p) => (
              <View key={p.id} style={styles.row} testID={`pantry-${p.id}`}>
                <Pressable
                  style={styles.flex}
                  disabled={!canEdit}
                  onPress={() => setSelected(p)}
                  accessibilityRole={canEdit ? 'button' : undefined}
                  accessibilityLabel={p.name.text}
                  testID={`pantry-open-${p.id}`}
                >
                  <GroceryName name={p.name} />
                  {onList(p) ? <View style={styles.meta}><Chip icon="check" tone="teal" label={t('pantry.onList')} /></View> : null}
                </Pressable>
                <View style={styles.seg} accessibilityRole="radiogroup">
                  {STOCK_LEVELS.map((lvl) => {
                    const on = p.level === lvl;
                    const label = t(`pantry.levels.${lvl}`);
                    return (
                      <JourneyTarget key={lvl} id={`shopping.pantry.${p.id}.${lvl}`} radius={9} style={styles.flex}>
                        <Pressable
                          testID={`level-${p.id}-${lvl}`}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on, disabled: !canEdit }}
                          accessibilityLabel={t('pantry.setLevel', { name: p.name.text, level: label })}
                          disabled={!canEdit}
                          onPress={() => setStockLevel(p.id, lvl, memberId)}
                          style={[styles.lvl, on && styles.lvlOn]}
                        >
                          <AppText
                            variant="subhead"
                            weight={on ? 'bold' : 'medium'}
                            numberOfLines={1}
                            color={on && lvl !== 'full' ? semantic.warning.text : on ? colors.text : ramp.sand[700]}
                          >
                            {label}
                          </AppText>
                        </Pressable>
                      </JourneyTarget>
                    );
                  })}
                </View>
              </View>
            )),
            ...(canEdit
              ? [<ListRow key="add" icon="plus" tone="teal" title={t('pantry.addLabel')} onPress={() => setAdding(true)} testID="pantry-new" />]
              : []),
          ]}
        </ListGroup>
      ) : null}

      <Sheet
        visible={adding}
        onClose={() => setAdding(false)}
        title={t('pantry.addLabel')}
        icon="package"
        tone="amber"
        footer={<Button block size="lg" icon="plus" label={t('pantry.add')} onPress={add} testID="pantry-add" />}
      >
        <TextField label={t('item.name')} value={name} onChangeText={setName} placeholder={t('item.namePlaceholder')} testID="pantry-name" />
      </Sheet>

      <Sheet visible={!!selected} onClose={() => setSelected(undefined)} title={selected?.name.text ?? ''} icon="package" tone="amber">
        {selected ? (
          <Button block kind="dangerSoft" icon="trash" label={t('pantry.remove', { name: selected.name.text })}
            onPress={() => confirmRemove(selected)} testID={`pantry-remove-${selected.id}`} />
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  notice: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: 16, backgroundColor: ramp.sand[100],
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, paddingVertical: spacing.md, paddingHorizontal: 14 },
  meta: { flexDirection: 'row', marginTop: 4 },
  seg: { flexDirection: 'row', width: 204, backgroundColor: ramp.sand[200], borderRadius: 12, padding: 3, gap: 2 },
  lvl: { minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  lvlOn: {
    backgroundColor: colors.surface, shadowColor: ramp.sand[900], shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
});
