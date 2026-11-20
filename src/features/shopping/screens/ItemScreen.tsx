import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can, isFamilyRole } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Button, Card, Chip, EmptyState, Icon, Screen, TextField, TranslatedText } from '@/core/ui';
import { JourneyTarget } from '@/core/journey';
import {
  CATEGORIES, DIET_BADGES, SHOPS, UNITS, type Category, type DietBadge, type Shop, type Unit,
} from '../domain/categories';
import { searchGrocery, type DictLang } from '../domain/dictionary';
import { itemInputError, type ItemInputError, type ShoppingItem } from '../domain/items';
import { PhotoField } from '../components/PhotoField';
import { CATEGORY_LOOK } from '../components/visuals';
import { useShopping } from '../store';

type ErrorField = 'name' | 'quantity' | 'brandNote' | 'form';
const ERROR_FIELD: Record<ItemInputError, ErrorField> = {
  nameRequired: 'name', nameTooLong: 'name', quantityTooLong: 'quantity', brandTooLong: 'brandNote', invalid: 'form',
};

/** D2/D3/D7 — add or edit an item; D4 — family answers a substitution question here. */
export function ItemScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useT('shopping');
  const existing = useShopping((s) => s.items.find((i) => i.id === id));
  if (id && !existing) {
    return (
      <Screen back title={t('editItem')}>
        <Stack.Screen options={{ headerShown: false }} />
        <EmptyState icon="cart" tone="sand" message={t('item.notFound')} />
      </Screen>
    );
  }
  return <ItemForm key={existing?.id ?? 'new'} existing={existing} />;
}

function ItemForm({ existing }: { existing?: ShoppingItem }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const role = useCurrentRole();
  const addItem = useShopping((s) => s.addItem);
  const updateItem = useShopping((s) => s.updateItem);
  const removeItem = useShopping((s) => s.removeItem);
  const lang = me?.language ?? 'en';
  const memberId = me?.id ?? '';
  const canEdit = can(role, 'shopping.edit');

  const [name, setName] = useState(existing?.name.text ?? '');
  const [quantity, setQuantity] = useState(existing?.quantity ?? '');
  const [unit, setUnit] = useState<Unit | undefined>(existing?.unit);
  const [brandNote, setBrandNote] = useState(existing?.brandNote ?? '');
  const [photoUri, setPhotoUri] = useState<string | undefined>(existing?.photoUri);
  const [category, setCategory] = useState<Category | undefined>(existing?.category);
  const [shop, setShop] = useState<Shop | undefined>(existing?.shop);
  const [diet, setDiet] = useState<readonly DietBadge[]>(existing?.diet ?? []);
  const [more, setMore] = useState(!!existing && !!(existing.brandNote || existing.photoUri || existing.shop || existing.diet.length));
  const [error, setError] = useState<{ field: ErrorField; message: string } | undefined>();

  const suggestions = existing ? [] : searchGrocery(name, lang).filter((e) => (e.names[lang as DictLang] ?? e.names.en) !== name);
  const toggleDiet = (d: DietBadge) => setDiet(diet.includes(d) ? diet.filter((x) => x !== d) : [...diet, d]);

  const fieldError = (field: ErrorField) => (error?.field === field ? error.message : undefined);
  const save = () => {
    const nameLang = existing && existing.name.text === name ? existing.name.lang : lang;
    const input = { name: { text: name, lang: nameLang }, quantity, unit, brandNote, photoUri, category, shop, diet: [...diet] };
    const invalid = itemInputError(input);
    if (invalid) {
      if (ERROR_FIELD[invalid] === 'brandNote') setMore(true);
      return setError({ field: ERROR_FIELD[invalid], message: t(`item.${invalid}`) });
    }
    const ok = existing ? updateItem(existing.id, input, memberId) : addItem(input, memberId) !== null;
    // Input is valid at this point, so a refusal means the store's role check said no.
    if (ok) router.back();
    else setError({ field: 'form', message: t('item.noPermission') });
  };
  const confirmDelete = (item: ShoppingItem) =>
    Alert.alert(t('item.deleteTitle', { name: item.name.text }), undefined, [
      { text: t('common:actions.cancel'), style: 'cancel' },
      {
        text: t('common:actions.delete'),
        style: 'destructive',
        onPress: () => {
          removeItem(item.id, memberId);
          router.back();
        },
      },
    ]);

  return (
    <Screen
      back
      title={existing ? t('editItem') : t('addItem')}
      testID="item-screen"
      footer={canEdit ? <Button block size="lg" icon="check" label={t('common:actions.save')} onPress={save} testID="save-item" /> : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />
      {!canEdit ? (
        <View style={styles.notice}>
          <Icon name="lock" size={20} color={ramp.sand[700]} />
          <AppText variant="subhead" color={ramp.sand[800]} style={styles.flex}>{t('item.readOnly')}</AppText>
        </View>
      ) : null}
      {existing?.substitution ? <SubstitutionCard item={existing} canAnswer={isFamilyRole(role)} /> : null}

      <View style={styles.group}>
        <TextField label={t('item.name')} value={name} onChangeText={(v) => { setName(v); setError(undefined); }}
          placeholder={t('item.namePlaceholder')} error={fieldError('name')} testID="item-name" />
        {suggestions.length > 0 ? (
          <View style={styles.wrap}>
            {suggestions.map((e) => (
              <Chip key={e.key} icon={CATEGORY_LOOK[e.category].icon} label={e.names[lang as DictLang] ?? e.names.en} testID={`suggest-${e.key}`}
                onPress={() => {
                  setName(e.names[lang as DictLang] ?? e.names.en);
                  setCategory(e.category);
                }} />
            ))}
          </View>
        ) : null}
      </View>

      <TextField label={t('item.quantity')} value={quantity} onChangeText={setQuantity} error={fieldError('quantity')} testID="item-qty" />
      <ChipGroup label={t('item.unit')}>
        {UNITS.map((u) => <Chip key={u} label={t(`units.${u}`)} selected={unit === u} onPress={() => setUnit(unit === u ? undefined : u)} />)}
      </ChipGroup>
      <ChipGroup label={t('item.category')}>
        {CATEGORIES.map((c) => (
          <Chip key={c} icon={CATEGORY_LOOK[c].icon} label={t(`categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} testID={`cat-${c}`} />
        ))}
      </ChipGroup>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: more }}
        onPress={() => setMore(!more)}
        style={styles.more}
        testID="item-more"
      >
        <AppText variant="callout" weight="semibold" color={colors.primary}>{more ? t('item.lessDetails') : t('item.moreDetails')}</AppText>
        <Icon name="chev-d" size={18} color={colors.primary} style={more ? styles.flip : undefined} />
      </Pressable>

      {more ? (
        <>
          <TextField label={t('item.brandNote')} value={brandNote} onChangeText={setBrandNote} placeholder={t('item.brandPlaceholder')} error={fieldError('brandNote')} testID="item-brand" />
          <ChipGroup label={t('item.shop')}>
            <Chip label={t('item.anyShop')} selected={!shop} onPress={() => setShop(undefined)} />
            {SHOPS.map((s) => (
              <Chip key={s} icon="store" label={t(`shops.${s}`)} selected={shop === s} onPress={() => setShop(s)} testID={`item-shop-${s}`} />
            ))}
          </ChipGroup>
          <ChipGroup label={t('item.diet')}>
            {DIET_BADGES.map((d) => (
              <Chip key={d} label={t(`diet.${d}`)} selected={diet.includes(d)} onPress={() => toggleDiet(d)} testID={`diet-${d}`} />
            ))}
          </ChipGroup>
          <PhotoField label={t('item.photo')} uri={photoUri} onChange={setPhotoUri} testID="item-photo" />
        </>
      ) : null}

      {fieldError('form') ? <AppText color={colors.danger} testID="item-error">{fieldError('form')}</AppText> : null}
      {existing && canEdit ? (
        <Button kind="dangerSoft" icon="trash" label={t('item.delete')} testID="delete-item" onPress={() => confirmDelete(existing)} />
      ) : null}
    </Screen>
  );
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="subhead" weight="semibold" muted>{label}</AppText>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

function SubstitutionCard({ item, canAnswer }: { item: ShoppingItem; canAnswer: boolean }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const answerSubstitution = useShopping((s) => s.answerSubstitution);
  const [text, setText] = useState('');
  const sub = item.substitution!;
  const asker = members.find((m) => m.id === sub.askedBy);
  const lang = me?.language ?? 'en';
  const send = (answer: string) => {
    if (answer.trim()) answerSubstitution(item.id, { text: answer.trim(), lang }, me?.id ?? '');
  };
  const quick = [
    { k: 'quickSimilar', icon: 'check' },
    { k: 'quickAny', icon: 'swap' },
    { k: 'quickSkip', icon: 'x' },
  ] as const;
  return (
    <Card tone={sub.answer ? 'success' : 'warning'} testID="substitution-card">
      <View style={styles.quote}>
        {asker ? <Avatar name={asker.displayName} role={asker.role} size={32} /> : null}
        <View style={styles.flex}>
          <AppText variant="caption" muted>{memberName(members, sub.askedBy)} · {t('substitution.question')}</AppText>
          <TranslatedText text={sub.question.text} lang={sub.question.lang} variant="body" />
        </View>
      </View>
      {sub.answer ? (
        <View style={styles.answered}>
          <Icon name="check-circle" size={20} color={semantic.success.text} />
          <View style={styles.flex}>
            <AppText variant="caption" muted>{t('substitution.answer')}</AppText>
            <TranslatedText text={sub.answer.text} lang={sub.answer.lang} variant="body" bold />
          </View>
        </View>
      ) : canAnswer ? (
        <View style={styles.group}>
          <AppText variant="subhead" weight="semibold" muted>{t('substitution.quickReplies')}</AppText>
          {quick.map(({ k, icon }, i) => (
            <JourneyTarget key={k} id={i === 0 ? 'shopping.subst.reply' : `shopping.subst.${k}`} radius={16}>
              <Button block kind={i === 0 ? 'secondary' : 'ghost'} icon={icon} label={t(`substitution.${k}`)} onPress={() => send(t(`substitution.${k}`))} testID={`answer-${k}`} style={styles.left} />
            </JourneyTarget>
          ))}
          <TextField label={t('substitution.answer')} value={text} onChangeText={setText} placeholder={t('substitution.answerPlaceholder')} testID="answer-text" />
          <Button size="sm" icon="send" label={t('substitution.sendAnswer')} onPress={() => send(text)} testID="send-answer" />
        </View>
      ) : (
        <View style={styles.answered}>
          <Icon name="clock" size={20} color={semantic.warning.text} />
          <AppText variant="subhead" color={semantic.warning.text}>{t('substitution.waiting')}</AppText>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: 16, backgroundColor: ramp.sand[100] },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, alignSelf: 'flex-start' },
  flip: { transform: [{ rotate: '180deg' }] },
  quote: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  answered: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  left: { justifyContent: 'flex-start' },
});
