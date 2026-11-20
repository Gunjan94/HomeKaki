import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { toDateKey, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Chip, EmptyState, ListGroup, ListRow, Screen, SectionHeader, SegmentedControl, StatusPill, TextField } from '@/core/ui';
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

  if (!profile) return <Screen back><EmptyState icon="search" message={t('errors.notFound')} /></Screen>;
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
    <Screen title={t('meals.title')} subtitle={profile.name} back testID="ce-meals">
      <Stack.Screen options={{ title: t('meals.title') }} />
      {profile.diets.length > 0 ? (
        <Card tone="muted">
          <AppText variant="caption" muted>{t('profile.diet')}</AppText>
          <View style={styles.chips}>{profile.diets.map((d) => <StatusPill key={d} tone="amber" icon="utensils" label={t(`diets.${d}`)} />)}</View>
          {profile.diets.map((d) => (d === 'other' ? null : <AppText key={d} variant="subhead" muted>{t(`dietRules.${d}`)}</AppText>))}
        </Card>
      ) : null}
      {can(role, 'care.log') ? (
        <Card testID="ce-log-meal">
          <SegmentedControl
            options={[
              { value: 'meal', label: t('meals.meal'), testID: 'ce-kind-meal' },
              { value: 'fluid', label: t('meals.fluid'), testID: 'ce-kind-fluid' },
            ]}
            value={kind}
            onChange={(v) => setKind(v as 'meal' | 'fluid')}
          />
          <TextField label={t('meals.what')} value={text} onChangeText={setText} testID="ce-meal-text" />
          {kind === 'fluid' ? (
            <TextField label={t('meals.amount')} value={amount} onChangeText={setAmount} keyboardType="number-pad" testID="ce-meal-amount" />
          ) : (
            <View style={styles.chips}>
              {MEAL_TAGS.map((tag) => (
                <Chip key={tag} label={t(`tags.${tag}`)} selected={tags.includes(tag)} onPress={() => toggleTag(tag)} testID={`ce-tag-${tag}`} />
              ))}
            </View>
          )}
          {error ? <AppText color={colors.danger}>{t(error)}</AppText> : null}
          <Button block size="lg" icon="check" label={t('meals.log')} onPress={submit} testID="ce-meal-save" />
        </Card>
      ) : null}
      {warnings.length > 0 ? (
        <Card tone="warning" testID="ce-diet-warning">
          <AppText weight="semibold">{t('meals.warningTitle')}</AppText>
          {warnings.map((w) => <AppText key={w}>{t(`dietRules.${w}`)}</AppText>)}
        </Card>
      ) : null}
      <View style={styles.section}>
        <SectionHeader
          title={t('detail.today')}
          right={<StatusPill tone="info" icon="drop" label={`${fluidTotalMl(meals, elderlyId, today)} ml`} />}
        />
        {todays.length === 0 ? (
          <EmptyState icon="utensils" tone="amber" message={t('meals.none')} testID="ce-meals-empty" />
        ) : (
          <ListGroup>
            {todays.map((m) => (
              <ListRow
                key={m.id}
                icon={m.kind === 'fluid' ? 'drop' : 'utensils'}
                tone={m.kind === 'fluid' ? 'sky' : 'amber'}
                title={m.amountMl ? `${m.text} · ${m.amountMl} ml` : m.text}
                subtitle={formatTime(m.at, i18n.language)}
                right={m.warnings.length > 0 ? (
                  <StatusPill tone="warning" icon="alert" label={m.warnings.map((w) => t(`diets.${w}`)).join(', ')} />
                ) : undefined}
              />
            ))}
          </ListGroup>
        )}
      </View>
    </Screen>
  );
}

export function MealsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MealsScreen elderlyId={id} />;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
