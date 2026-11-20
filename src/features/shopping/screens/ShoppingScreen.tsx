import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey';
import { can, isFamilyRole } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import {
  AppText, Button, Card, Chip, EmptyState, formatMoney, Icon, IconTile, ListGroup, Screen, SectionHeader, SegmentedControl,
} from '@/core/ui';
import type { Shop } from '../domain/categories';
import { awaitingAnswer, groupByCategory, openCount } from '../domain/items';
import { walletBalance } from '../domain/petty-cash';
import { ItemRow } from '../components/ItemRow';
import { PantryList } from '../components/PantryList';
import { ShopPickerSheet } from '../components/ShopPickerSheet';
import { CATEGORY_LOOK } from '../components/visuals';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';

type Segment = 'list' | 'pantry';
type Picker = 'start' | 'filter' | null;

/** D1 — the household list by category, the Start-shopping entry, the pantry and the wallet balance chip. */
export function ShoppingScreen() {
  const { t } = useT('shopping');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const items = useShopping((s) => s.items);
  const toggleChecked = useShopping((s) => s.toggleChecked);
  const clearChecked = useShopping((s) => s.clearChecked);
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const [segment, setSegment] = useState<Segment>('list');
  const [shop, setShop] = useState<Shop | undefined>(undefined);
  const [picker, setPicker] = useState<Picker>(null);

  const groups = useMemo(() => groupByCategory(items, shop), [items, shop]);
  const questions = useMemo(() => awaitingAnswer(items), [items]);
  const open = openCount(items);
  const shopCount = new Set(items.filter((i) => !i.checked && i.shop).map((i) => i.shop)).size;
  const canEdit = can(role, 'shopping.edit');
  const canCheck = can(role, 'shopping.checkOff');
  const memberId = me?.id ?? '';
  const balance = walletBalance(topUps, spends);
  const openItem = (id: string) => router.push({ pathname: '/shopping/item', params: { id } });
  const addItem = () => router.push('/shopping/item');

  const walletChip = (
    <JourneyTarget id="shopping.wallet" radius={20}>
      <Pressable
        testID="nav-money"
        accessibilityRole="button"
        accessibilityLabel={`${t('nav.money')}: ${formatMoney(balance)}`}
        onPress={() => router.push('/shopping/money')}
        style={({ pressed }) => [styles.wallet, pressed && styles.pressed]}
      >
        <Icon name="wallet" size={18} color={ramp.sand[800]} />
        <AppText variant="subhead" weight="semibold" tabular>{formatMoney(balance)}</AppText>
      </Pressable>
    </JourneyTarget>
  );

  return (
    <Screen
      title={t('title')}
      titleRight={walletChip}
      headerRight={canEdit ? <Button iconOnly size="sm" kind="secondary" icon="plus" label={t('addItem')} onPress={addItem} testID="add-item" /> : undefined}
      testID="shopping-screen"
    >
      <SegmentedControl
        size="lg"
        value={segment}
        onChange={setSegment}
        accessibilityLabel={t('title')}
        options={[
          { value: 'list', label: t('listCount', { count: open }), testID: 'seg-list' },
          { value: 'pantry', label: t('nav.pantry'), testID: 'seg-pantry' },
        ]}
      />

      {segment === 'pantry' ? (
        <PantryList />
      ) : (
        <>
          {canCheck && open > 0 ? (
            <Card elevation={2} style={styles.start}>
              <IconTile name="store" tone="teal" size="lg" />
              <View style={styles.flex}>
                <AppText variant="headline">{t('start.title')}</AppText>
                <AppText variant="subhead" muted>{t('start.sub', { count: open, shops: shopCount })}</AppText>
              </View>
              <JourneyTarget id="shopping.start" radius={16}>
                <Button iconOnly icon="arrow-r" label={t('start.title')} onPress={() => setPicker('start')} testID="nav-store" />
              </JourneyTarget>
            </Card>
          ) : null}

          {isFamilyRole(role) && questions.length > 0 ? (
            <View style={styles.section} testID="questions-card">
              <SectionHeader icon="ask" title={t('needsAnswer')} count={questions.length} badge />
              <ListGroup>
                {questions.map((i) => <ItemRow key={i.id} item={i} onPress={() => openItem(i.id)} />)}
              </ListGroup>
            </View>
          ) : null}

          {items.length > 0 ? (
            <View style={styles.filter}>
              <Chip
                icon="store"
                label={shop ? t(`shops.${shop}`) : t('allShops')}
                selected={!!shop}
                onPress={() => setPicker('filter')}
                testID="shop-filter"
              />
            </View>
          ) : null}

          {groups.length === 0 ? (
            <Card>
              <EmptyState
                icon="cart"
                tone="teal"
                title={t('emptyTitle')}
                message={t('emptyList')}
                actionLabel={canEdit ? t('addItem') : undefined}
                onAction={canEdit ? addItem : undefined}
                testID="shopping-empty"
              />
            </Card>
          ) : null}
          {groups.map((g) => (
            <View key={g.category} style={styles.section} testID={`group-${g.category}`}>
              <SectionHeader icon={CATEGORY_LOOK[g.category].icon} title={t(`categories.${g.category}`)} count={g.items.length} />
              <ListGroup>
                {g.items.map((i) => (
                  <ItemRow
                    key={i.id}
                    item={i}
                    onToggle={canCheck ? () => toggleChecked(i.id, memberId) : undefined}
                    onPress={() => openItem(i.id)}
                  />
                ))}
              </ListGroup>
            </View>
          ))}

          {canEdit && items.some((i) => i.checked) ? (
            <Button kind="ghost" size="sm" icon="trash" label={t('clearChecked')} onPress={() => clearChecked(memberId)} testID="clear-checked" style={styles.clear} />
          ) : null}
        </>
      )}

      <ShopPickerSheet
        visible={picker !== null}
        title={picker === 'start' ? t('store.chooseShop') : t('filterShop')}
        items={items}
        selected={picker === 'filter' ? shop : undefined}
        onClose={() => setPicker(null)}
        onPick={(s) => {
          const mode = picker;
          setPicker(null);
          if (mode === 'filter') setShop(s);
          else router.push({ pathname: '/shopping/store-mode', params: s ? { shop: s } : {} });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  wallet: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: spacing.md, marginBottom: 2,
    borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: ramp.sand[300],
  },
  pressed: { opacity: 0.8 },
  start: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: ramp.teal[50] },
  section: { gap: spacing.sm },
  filter: { flexDirection: 'row' },
  clear: { alignSelf: 'center' },
});
