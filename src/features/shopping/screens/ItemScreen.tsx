import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useT } from '@/core/i18n';
import { can, isFamilyRole } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import {
  CATEGORIES, CATEGORY_ICONS, DIET_BADGES, DIET_ICONS, SHOP_ICONS, SHOPS, UNITS,
  type Category, type DietBadge, type Shop, type Unit,
} from '../domain/categories';
import { searchGrocery, type DictLang } from '../domain/dictionary';
import { itemInputError, type ItemInputError, type ShoppingItem } from '../domain/items';
import { PhotoField } from '../components/PhotoField';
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
      <Screen>
        <Stack.Screen options={{ title: t('editItem') }} />
        <EmptyState icon="🛒" message={t('item.notFound')} />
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
  const [error, setError] = useState<{ field: ErrorField; message: string } | undefined>();

  const suggestions = existing ? [] : searchGrocery(name, lang).filter((e) => (e.names[lang as DictLang] ?? e.names.en) !== name);
  const toggleDiet = (d: DietBadge) => setDiet(diet.includes(d) ? diet.filter((x) => x !== d) : [...diet, d]);

  const fieldError = (field: ErrorField) => (error?.field === field ? error.message : undefined);
  const save = () => {
    const nameLang = existing && existing.name.text === name ? existing.name.lang : lang;
    const input = { name: { text: name, lang: nameLang }, quantity, unit, brandNote, photoUri, category, shop, diet: [...diet] };
    const invalid = itemInputError(input);
    if (invalid) return setError({ field: ERROR_FIELD[invalid], message: t(`item.${invalid}`) });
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
      testID="item-screen"
      footer={canEdit ? <Button label={t('actions.save')} icon="💾" onPress={save} testID="save-item" /> : undefined}
    >
      <Stack.Screen options={{ title: existing ? t('editItem') : t('addItem') }} />
      {!canEdit ? <AppText muted>{t('item.readOnly')}</AppText> : null}
      {existing?.substitution ? <SubstitutionCard item={existing} canAnswer={isFamilyRole(role)} /> : null}

      <TextField label={t('item.name')} value={name} onChangeText={(v) => { setName(v); setError(undefined); }}
        placeholder={t('item.namePlaceholder')} error={fieldError('name')} testID="item-name" />
      {suggestions.length > 0 ? (
        <Row wrap>
          {suggestions.map((e) => (
            <Chip key={e.key} icon={CATEGORY_ICONS[e.category]} label={e.names[lang as DictLang] ?? e.names.en} testID={`suggest-${e.key}`}
              onPress={() => {
                setName(e.names[lang as DictLang] ?? e.names.en);
                setCategory(e.category);
              }} />
          ))}
        </Row>
      ) : null}

      <TextField label={t('item.quantity')} value={quantity} onChangeText={setQuantity} keyboardType="default" error={fieldError('quantity')} testID="item-qty" />
      <ChipGroup label={t('item.unit')}>
        {UNITS.map((u) => <Chip key={u} label={t(`units.${u}`)} selected={unit === u} onPress={() => setUnit(unit === u ? undefined : u)} />)}
      </ChipGroup>
      <TextField label={t('item.brandNote')} value={brandNote} onChangeText={setBrandNote} placeholder={t('item.brandPlaceholder')} error={fieldError('brandNote')} testID="item-brand" />
      <PhotoField label={t('item.photo')} uri={photoUri} onChange={setPhotoUri} testID="item-photo" />

      <ChipGroup label={t('item.category')}>
        {CATEGORIES.map((c) => (
          <Chip key={c} icon={CATEGORY_ICONS[c]} label={t(`categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} testID={`cat-${c}`} />
        ))}
      </ChipGroup>
      <ChipGroup label={t('item.shop')}>
        <Chip label={t('item.anyShop')} selected={!shop} onPress={() => setShop(undefined)} />
        {SHOPS.map((s) => (
          <Chip key={s} icon={SHOP_ICONS[s]} label={t(`shops.${s}`)} selected={shop === s} onPress={() => setShop(s)} testID={`item-shop-${s}`} />
        ))}
      </ChipGroup>
      <ChipGroup label={t('item.diet')}>
        {DIET_BADGES.map((d) => (
          <Chip key={d} icon={DIET_ICONS[d]} label={t(`diet.${d}`)} selected={diet.includes(d)} onPress={() => toggleDiet(d)} testID={`diet-${d}`} />
        ))}
      </ChipGroup>

      {fieldError('form') ? <AppText color={colors.danger} testID="item-error">{fieldError('form')}</AppText> : null}
      {existing && canEdit ? (
        <Button kind="danger" icon="🗑️" label={t('item.delete')} testID="delete-item" onPress={() => confirmDelete(existing)} />
      ) : null}
    </Screen>
  );
}

function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Card>
      <AppText variant="caption" muted>{label}</AppText>
      <Row wrap>{children}</Row>
    </Card>
  );
}

function SubstitutionCard({ item, canAnswer }: { item: ShoppingItem; canAnswer: boolean }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const answerSubstitution = useShopping((s) => s.answerSubstitution);
  const [text, setText] = useState('');
  const sub = item.substitution!;
  const lang = me?.language ?? 'en';
  const send = (answer: string) => {
    if (answer.trim()) answerSubstitution(item.id, { text: answer.trim(), lang }, me?.id ?? '');
  };
  return (
    <Card tone={sub.answer ? 'success' : 'warning'} testID="substitution-card">
      <SectionHeader title={`🔄 ${t('substitution.question')}`} />
      <TranslatedText text={sub.question.text} lang={sub.question.lang} />
      {sub.answer ? (
        <>
          <AppText variant="caption" muted>{t('substitution.answer')}</AppText>
          <TranslatedText text={sub.answer.text} lang={sub.answer.lang} bold />
        </>
      ) : canAnswer ? (
        <>
          <Row wrap>
            {(['quickSkip', 'quickAny', 'quickSimilar'] as const).map((k) => (
              <Chip key={k} label={t(`substitution.${k}`)} onPress={() => send(t(`substitution.${k}`))} testID={`answer-${k}`} />
            ))}
          </Row>
          <TextField label={t('substitution.answer')} value={text} onChangeText={setText} placeholder={t('substitution.answerPlaceholder')} testID="answer-text" />
          <Button compact label={t('substitution.sendAnswer')} onPress={() => send(text)} testID="send-answer" />
        </>
      ) : (
        <AppText muted>{t('substitution.waiting')}</AppText>
      )}
    </Card>
  );
}
