import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { AppText, Button, Card, Chip, EmptyState, Row, Screen, TextField } from '@/core/ui';
import { SHOP_ICONS, SHOPS, type Shop } from '../domain/categories';
import { translateGroceryName } from '../domain/dictionary';
import type { ShoppingItem } from '../domain/items';
import { ItemRow } from '../components/ItemRow';
import { useShopping } from '../store';

/** D4 — in-store mode: very large rows, one-tap check-off, "not available → ask family". */
export function StoreModeScreen() {
  const { t } = useT('shopping');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const items = useShopping((s) => s.items);
  const toggleChecked = useShopping((s) => s.toggleChecked);
  const finishTrip = useShopping((s) => s.finishTrip);
  const [shop, setShop] = useState<Shop | undefined>(undefined);
  const memberId = me?.id ?? '';

  const visible = useMemo(() => items.filter((i) => !shop || !i.shop || i.shop === shop), [items, shop]);
  const open = visible.filter((i) => !i.checked);
  const done = visible.filter((i) => i.checked);

  if (!can(role, 'shopping.checkOff')) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('store.title') }} />
        <EmptyState icon="🛒" message={t('store.noAccess')} />
      </Screen>
    );
  }

  const finish = () => {
    const tripId = finishTrip(shop, memberId);
    if (!tripId) return;
    if (can(role, 'pettyCash.spend')) router.replace({ pathname: '/shopping/money', params: { tripId } });
    else router.back();
  };

  return (
    <Screen
      testID="store-mode"
      subtitle={t('store.remaining', { count: open.length })}
      footer={items.some((i) => i.checked) ? <Button kind="success" icon="✅" label={t('store.finishTrip')} onPress={finish} testID="finish-trip" /> : undefined}
    >
      <Stack.Screen options={{ title: t('store.title') }} />
      <AppText variant="caption" muted>{t('store.chooseShop')}</AppText>
      <Row wrap>
        <Chip label={t('allShops')} selected={!shop} onPress={() => setShop(undefined)} />
        {SHOPS.map((s) => (
          <Chip key={s} icon={SHOP_ICONS[s]} label={t(`shops.${s}`)} selected={shop === s} onPress={() => setShop(s)} testID={`store-shop-${s}`} />
        ))}
      </Row>
      {open.length === 0 ? <EmptyState icon="🎉" message={t('store.allDone')} /> : null}
      {open.map((i) => (
        <Card key={i.id}>
          <ItemRow item={i} large onToggle={() => toggleChecked(i.id, memberId)} />
          <AskFamily item={i} />
        </Card>
      ))}
      {done.length > 0 ? (
        <Card tone="muted">
          <AppText variant="caption" muted>{t('bought')}</AppText>
          {done.map((i) => <ItemRow key={i.id} item={i} onToggle={() => toggleChecked(i.id, memberId)} />)}
        </Card>
      ) : null}
    </Screen>
  );
}

function AskFamily({ item }: { item: ShoppingItem }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const askSubstitution = useShopping((s) => s.askSubstitution);
  const lang = me?.language ?? 'en';
  const shownName = item.name.lang === lang ? item.name.text : (translateGroceryName(item.name.text, lang) ?? item.name.text);
  const [draft, setDraft] = useState<string | null>(null);

  if (item.substitution && !item.substitution.answer) return <AppText muted>⏳ {t('substitution.waiting')}</AppText>;
  if (draft === null) {
    return (
      <Button kind="ghost" icon="❓" label={t('substitution.notAvailable')} testID={`ask-${item.id}`}
        onPress={() => setDraft(t('substitution.defaultQuestion', { name: shownName }))} />
    );
  }
  return (
    <>
      <TextField label={t('substitution.message')} value={draft} onChangeText={setDraft} multiline testID={`question-${item.id}`} />
      <Row>
        <Button label={t('substitution.send')} icon="📨" testID={`send-question-${item.id}`}
          onPress={() => {
            if (askSubstitution(item.id, { text: draft.trim(), lang }, me?.id ?? '')) setDraft(null);
          }} />
        <Button kind="ghost" label={t('actions.cancel')} onPress={() => setDraft(null)} />
      </Row>
    </>
  );
}
