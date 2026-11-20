import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, radius, ramp, semantic, spacing } from '@/core/theme/tokens';
import {
  AppText, Avatar, Button, Card, EmptyState, Icon, ListGroup, ListRow, Screen, Sheet, TextField, TranslatedText, useToast,
} from '@/core/ui';
import { SHOPS, type Shop } from '../domain/categories';
import { translateGroceryName } from '../domain/dictionary';
import { availableAt, type ShoppingItem } from '../domain/items';
import { ItemRow } from '../components/ItemRow';
import { ShopPickerSheet } from '../components/ShopPickerSheet';
import { SpendSheet } from '../components/SpendSheet';
import { useShopping } from '../store';

const asShop = (v: string | undefined): Shop | undefined => (SHOPS as readonly string[]).includes(v ?? '') ? (v as Shop) : undefined;

/** D4 — in-store mode: one shop at a time, big check boxes, "Not here? Ask family", finish into a spend. */
export function StoreModeScreen() {
  const { t } = useT('shopping');
  const params = useLocalSearchParams<{ shop?: string }>();
  const role = useCurrentRole();
  const me = useCurrentMember();
  const toast = useToast();
  const items = useShopping((s) => s.items);
  const trips = useShopping((s) => s.trips);
  const toggleChecked = useShopping((s) => s.toggleChecked);
  const finishTrip = useShopping((s) => s.finishTrip);
  const [shop, setShop] = useState<Shop | undefined>(() => asShop(params.shop));
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState<ShoppingItem | undefined>();
  const [tripId, setTripId] = useState<string | undefined>();
  const memberId = me?.id ?? '';
  const lang = me?.language ?? 'en';

  const visible = useMemo(() => items.filter((i) => availableAt(i, shop)), [items, shop]);
  const open = visible.filter((i) => !i.checked);
  const done = visible.filter((i) => i.checked);
  const others = shop ? items.filter((i) => !i.checked && !availableAt(i, shop)).length : 0;
  const progress = visible.length ? done.length / visible.length : 0;
  const shownName = (i: ShoppingItem) => (i.name.lang === lang ? i.name.text : (translateGroceryName(i.name.text, lang) ?? i.name.text));

  if (!can(role, 'shopping.checkOff')) {
    return (
      <Screen back title={t('store.title')}>
        <Stack.Screen options={{ headerShown: false }} />
        <EmptyState icon="lock" tone="sand" message={t('store.noAccess')} />
      </Screen>
    );
  }

  const finish = () => {
    const id = finishTrip(shop, memberId);
    if (!id) return;
    if (can(role, 'pettyCash.spend')) setTripId(id);
    else router.back();
  };
  const trip = trips.find((x) => x.id === tripId);

  const shopChip = (
    <JourneyTarget id="shopping.store.shop" radius={20}>
      <Pressable
        testID="store-shop"
        accessibilityRole="button"
        accessibilityLabel={t('store.chooseShop')}
        onPress={() => setPicking(true)}
        style={({ pressed }) => [styles.shopChip, pressed && { opacity: 0.8 }]}
      >
        <Icon name="store" size={18} color={ramp.sand[800]} />
        <AppText variant="subhead" weight="semibold" numberOfLines={1}>{shop ? t(`shops.${shop}`) : t('allShops')}</AppText>
        <Icon name="chev-d" size={16} color={ramp.sand[600]} />
      </Pressable>
    </JourneyTarget>
  );

  const footerFor = (i: ShoppingItem) => {
    if (i.checked) return undefined;
    const sub = i.substitution;
    if (sub && !sub.answer) {
      return (
        <View style={[styles.notice, styles.waiting]}>
          <Icon name="clock" size={20} color={semantic.info.text} />
          <View style={styles.flex}>
            <AppText variant="subhead" weight="bold" color={semantic.info.text}>{t('substitution.waiting')}</AppText>
            <AppText variant="subhead" color={semantic.info.text}>“{sub.question.text}”</AppText>
          </View>
        </View>
      );
    }
    if (sub?.answer) return <Answer item={i} />;
    return (
      <View style={styles.under}>
        <JourneyTarget id={`shopping.store.notAvailable.${i.id}`} radius={12}>
          <Button size="sm" kind="secondary" icon="help" label={t('substitution.notAvailable')} testID={`ask-${i.id}`} onPress={() => setAsking(i)} />
        </JourneyTarget>
      </View>
    );
  };

  return (
    <Screen
      testID="store-mode"
      leading={
        <Pressable testID="store-close" accessibilityRole="button" accessibilityLabel={t('common:actions.close')} onPress={() => router.back()} style={styles.close}>
          <Icon name="x" size={22} color={ramp.sand[800]} />
        </Pressable>
      }
      headerRight={shopChip}
      footer={
        done.length > 0 ? (
          <JourneyTarget id="shopping.store.finish" radius={16}>
            <Button block size="lg" icon="receipt" label={t('store.finishTrip')} onPress={finish} testID="finish-trip" />
          </JourneyTarget>
        ) : undefined
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View>
        <View style={styles.titleRow}>
          <AppText variant="title1" accessibilityRole="header" style={styles.flex}>{t('store.title')}</AppText>
          <AppText variant="callout" weight="bold" tabular color={ramp.teal[700]}>{t('store.remaining', { count: open.length })}</AppText>
        </View>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: visible.length, now: done.length }}>
          <View style={[styles.bar, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      </View>

      {visible.length === 0 || open.length === 0 ? (
        <Card><EmptyState icon="check-circle" tone="success" message={t('store.allDone')} /></Card>
      ) : null}
      {visible.length > 0 ? (
        <ListGroup>
          {[
            ...[...open, ...done].map((i) => (
              <ItemRow key={i.id} item={i} large onToggle={() => toggleChecked(i.id, memberId)} footer={footerFor(i)} />
            )),
            ...(others > 0
              ? [<ListRow key="others" icon="store" tone="sand" title={t('store.otherShops')} value={String(others)} onPress={() => setPicking(true)} testID="other-shops" />]
              : []),
          ]}
        </ListGroup>
      ) : null}

      <ShopPickerSheet
        visible={picking}
        title={t('store.chooseShop')}
        items={items}
        selected={shop}
        onClose={() => setPicking(false)}
        onPick={(s) => {
          setShop(s);
          setPicking(false);
        }}
      />
      {asking ? (
        <AskFamilySheet key={asking.id} item={asking} name={shownName(asking)} onClose={() => setAsking(undefined)}
          onSent={() => {
            setAsking(undefined);
            toast.show({ message: t('substitution.sent'), icon: 'send' });
          }} />
      ) : null}
      {tripId ? (
        <SpendSheet
          visible
          tripId={tripId}
          lockTrip
          defaultNote={trip ? trip.itemNames.map((n) => (n.lang === lang ? n.text : (translateGroceryName(n.text, lang) ?? n.text))).join(', ') : ''}
          onClose={() => router.back()}
          onSaved={() => {
            toast.show({ message: t('money.savedPending'), icon: 'receipt' });
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}

function AskFamilySheet({ item, name, onClose, onSent }: { item: ShoppingItem; name: string; onClose: () => void; onSent: () => void }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const askSubstitution = useShopping((s) => s.askSubstitution);
  const [draft, setDraft] = useState(() => t('substitution.defaultQuestion', { name }));
  const send = () => {
    if (askSubstitution(item.id, { text: draft.trim(), lang: me?.language ?? 'en' }, me?.id ?? '')) onSent();
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title={t('substitution.title', { name })}
      subtitle={t('substitution.subtitle')}
      icon="cart"
      tone="warning"
      testID="ask-sheet"
      footer={
        <JourneyTarget id="shopping.store.askSend" radius={16}>
          <Button block size="lg" icon="send" label={t('substitution.send')} onPress={send} testID={`send-question-${item.id}`} />
        </JourneyTarget>
      }
    >
      <TextField label={t('substitution.message')} value={draft} onChangeText={setDraft} multiline testID={`question-${item.id}`} />
    </Sheet>
  );
}

function Answer({ item }: { item: ShoppingItem }) {
  const members = useSession((s) => s.members);
  const sub = item.substitution!;
  const who = members.find((m) => m.id === sub.answeredBy);
  return (
    <View style={[styles.notice, styles.answered]} testID={`answer-${item.id}`}>
      {who ? <Avatar name={who.displayName} role={who.role} size={22} /> : <Icon name="ask" size={20} color={semantic.success.text} />}
      <View style={styles.flex}>
        <AppText variant="subhead" weight="bold" color={semantic.success.text}>{memberName(members, sub.answeredBy)}</AppText>
        <TranslatedText text={sub.answer!.text} lang={sub.answer!.lang} variant="subhead" color={semantic.success.text} linkColor={semantic.success.text} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  close: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
    shadowColor: ramp.sand[900], shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  shopChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, maxWidth: 200, paddingHorizontal: spacing.md,
    borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: ramp.sand[300],
  },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginTop: spacing.sm },
  track: { height: 8, borderRadius: 4, backgroundColor: ramp.sand[200], overflow: 'hidden', marginTop: spacing.md },
  bar: { height: '100%', borderRadius: 4, backgroundColor: ramp.teal[500] },
  under: { paddingLeft: 62, paddingRight: 16, paddingBottom: 14, marginTop: -6, flexDirection: 'row' },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, marginLeft: 62, marginRight: 16, marginBottom: 14, marginTop: -6 },
  waiting: { backgroundColor: semantic.info.tint },
  answered: { backgroundColor: semantic.success.tint },
});
