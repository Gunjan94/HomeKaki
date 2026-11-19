import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { toDateKey, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, ListRow, Pill, Row, Screen, SectionHeader, TextField } from '@/core/ui';
import { fluidTotalMl } from '../domain/diet';
import { MEAL_TAGS, type Diet, type MealTag } from '../domain/types';
import { formatTime, parseNumber } from '../format';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

/** ME3 — meals & fluids with the profile's diet rules applied. */
export function MealsScreen({ elderlyId }: { elderlyId: string }) {
  const { t, i18n } = useT('careElderly');
  const role = useCurrentRole();
  const lang = useWritingLang();
  const profile = useProfile(elderlyId);
  const meals = useCareElderly((s) => s.meals);
  const logMeal = useCareElderly((s) => s.logMeal);
  const [kind, setKind] = useState<'meal' | 'fluid'>('meal');
  const [text, setText] = useState('');
  const [tags, setTags] = useState<readonly MealTag[]>([]);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const [warnings, setWarnings] = useState<readonly Diet[]>([]);

  if (!profile) return <Screen><EmptyState icon="🔍" message={t('errors.notFound')} /></Screen>;
  const today = todayKey();
  const todays = meals.filter((m) => m.elderlyId === elderlyId && toDateKey(new Date(m.at)) === today);
  const toggleTag = (tag: MealTag) => setTags(tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag]);
  const submit = () => {
    const res = logMeal(elderlyId, { kind, text, lang, tags: [...tags], amountMl: kind === 'fluid' ? parseNumber(amount) : undefined });
    if (!res.ok) return setError(res.error);
    setError(undefined);
    setWarnings(res.value);
    setText('');
    setTags([]);
    setAmount('');
  };

  return (
    <Screen title={t('meals.title')} subtitle={profile.name} testID="ce-meals">
      <Stack.Screen options={{ title: t('meals.title') }} />
      {profile.diets.length > 0 ? (
        <Card tone="muted">
          <AppText variant="caption" muted>{t('profile.diet')}</AppText>
          <Row wrap>{profile.diets.map((d) => <Pill key={d} tone="info" label={t(`diets.${d}`)} />)}</Row>
          {profile.diets.map((d) => (d === 'other' ? null : <AppText key={d} variant="caption">• {t(`dietRules.${d}`)}</AppText>))}
        </Card>
      ) : null}
      {can(role, 'care.log') ? (
        <Card testID="ce-log-meal">
          <Row>
            <Chip label={`🍲 ${t('meals.meal')}`} selected={kind === 'meal'} onPress={() => setKind('meal')} testID="ce-kind-meal" />
            <Chip label={`💧 ${t('meals.fluid')}`} selected={kind === 'fluid'} onPress={() => setKind('fluid')} testID="ce-kind-fluid" />
          </Row>
          <TextField label={t('meals.what')} value={text} onChangeText={setText} testID="ce-meal-text" />
          {kind === 'fluid' ? (
            <TextField label={t('meals.amount')} value={amount} onChangeText={setAmount} keyboardType="number-pad" testID="ce-meal-amount" />
          ) : (
            <Row wrap>
              {MEAL_TAGS.map((tag) => (
                <Chip key={tag} label={t(`tags.${tag}`)} selected={tags.includes(tag)} onPress={() => toggleTag(tag)} testID={`ce-tag-${tag}`} />
              ))}
            </Row>
          )}
          {error ? <AppText color={colors.danger}>{t(error)}</AppText> : null}
          <Button icon="✓" label={t('meals.log')} onPress={submit} testID="ce-meal-save" />
        </Card>
      ) : null}
      {warnings.length > 0 ? (
        <Card tone="warning" testID="ce-diet-warning">
          <AppText bold>⚠️ {t('meals.warningTitle')}</AppText>
          {warnings.map((w) => <AppText key={w}>• {t(`dietRules.${w}`)}</AppText>)}
        </Card>
      ) : null}
      <Card>
        <SectionHeader title={t('detail.today')} right={<Pill tone="info" label={`💧 ${fluidTotalMl(meals, elderlyId, today)} ml`} />} />
        {todays.length === 0 ? <AppText muted>{t('meals.none')}</AppText> : null}
        {todays.map((m) => (
          <ListRow
            key={m.id}
            icon={m.kind === 'fluid' ? '💧' : '🍲'}
            title={m.amountMl ? `${m.text} · ${m.amountMl} ml` : m.text}
            subtitle={formatTime(m.at, i18n.language)}
            right={m.warnings.length > 0 ? <Pill tone="warning" label={`⚠️ ${m.warnings.map((w) => t(`diets.${w}`)).join(', ')}`} /> : undefined}
          />
        ))}
      </Card>
    </Screen>
  );
}

export function MealsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MealsScreen elderlyId={id} />;
}
