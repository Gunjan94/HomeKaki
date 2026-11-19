import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { useT } from '@/core/i18n';
import { can, isFamilyRole } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { Button, Card, Chip, EmptyState, Row, Screen, SectionHeader } from '@/core/ui';
import { CATEGORY_ICONS, SHOP_ICONS, SHOPS, type Shop } from '../domain/categories';
import { awaitingAnswer, groupByCategory, openCount } from '../domain/items';
import { formatSGD, walletBalance } from '../domain/petty-cash';
import { ItemRow } from '../components/ItemRow';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';

/** D1 — the shared household list, grouped by category with big check-off boxes. */
export function ShoppingScreen() {
  const { t } = useT('shopping');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const items = useShopping((s) => s.items);
  const toggleChecked = useShopping((s) => s.toggleChecked);
  const clearChecked = useShopping((s) => s.clearChecked);
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const [shop, setShop] = useState<Shop | undefined>(undefined);

  const groups = useMemo(() => groupByCategory(items, shop), [items, shop]);
  const questions = useMemo(() => awaitingAnswer(items), [items]);
  const canEdit = can(role, 'shopping.edit');
  const canCheck = can(role, 'shopping.checkOff');
  const memberId = me?.id ?? '';
  const open = (id: string) => router.push({ pathname: '/shopping/item', params: { id } });

  return (
    <Screen
      title={t('title')}
      subtitle={t('toBuy', { count: openCount(items) })}
      testID="shopping-screen"
      footer={canEdit ? <Button icon="➕" label={t('addItem')} onPress={() => router.push('/shopping/item')} testID="add-item" /> : undefined}
    >
      <Row wrap>
        {canCheck ? <Button compact kind="secondary" icon="🛒" label={t('nav.storeMode')} onPress={() => router.push('/shopping/store-mode')} testID="nav-store" /> : null}
        <Button compact kind="secondary" icon="🥫" label={t('nav.pantry')} onPress={() => router.push('/shopping/pantry')} testID="nav-pantry" />
        <Button
          compact kind="secondary" icon="💵" testID="nav-money"
          label={`${t('nav.money')} · ${formatSGD(walletBalance(topUps, spends))}`}
          onPress={() => router.push('/shopping/money')}
        />
      </Row>

      {isFamilyRole(role) && questions.length > 0 ? (
        <Card tone="warning" testID="questions-card">
          <SectionHeader title={`🔄 ${t('needsAnswer')}`} />
          {questions.map((i) => <ItemRow key={i.id} item={i} onPress={() => open(i.id)} />)}
        </Card>
      ) : null}

      <Row wrap>
        <Chip label={t('allShops')} selected={!shop} onPress={() => setShop(undefined)} testID="shop-all" />
        {SHOPS.map((s) => (
          <Chip key={s} icon={SHOP_ICONS[s]} label={t(`shops.${s}`)} selected={shop === s} onPress={() => setShop(s)} testID={`shop-${s}`} />
        ))}
      </Row>

      {groups.length === 0 ? <EmptyState icon="🛒" message={t('emptyList')} /> : null}
      {groups.map((g) => (
        <Card key={g.category} testID={`group-${g.category}`}>
          <SectionHeader title={`${CATEGORY_ICONS[g.category]} ${t(`categories.${g.category}`)}`} />
          {g.items.map((i) => (
            <ItemRow
              key={i.id}
              item={i}
              onToggle={canCheck ? () => toggleChecked(i.id, memberId) : undefined}
              onPress={() => open(i.id)}
            />
          ))}
        </Card>
      ))}

      {canEdit && items.some((i) => i.checked) ? (
        <Button kind="ghost" icon="🧹" label={t('clearChecked')} onPress={() => clearChecked(memberId)} testID="clear-checked" />
      ) : null}
    </Screen>
  );
}
