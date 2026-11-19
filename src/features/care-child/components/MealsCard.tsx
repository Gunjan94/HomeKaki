import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { AppText, Button, Card, ListRow, Pill, Row, SectionHeader, TextField } from '@/core/ui';
import { MEAL_ICON, MEAL_SLOTS, allergyWarningsFor, mealWarnings, type MealSlot } from '../domain/meals';
import type { Child } from '../domain/profile';
import { useCareChild } from '../store';
import { DayPicker, Message, OptionChips, resultMessage } from './form';
import { useActor } from './use-actor';

const WEEKDAYS = [1, 2, 3, 4, 5];

/** MC4 — meals, snacks & lunchbox plan with allergy warnings. */
export function MealsCard({ child, lang }: { child: Child; lang: string }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const { meals, add, remove } = useCareChild(useShallow((s) => ({ meals: s.meals, add: s.addMeal, remove: s.removeMeal })));
  const [slot, setSlot] = useState<MealSlot>('lunchbox');
  const [days, setDays] = useState<number[]>(WEEKDAYS);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const mine = meals.filter((m) => m.childId === child.id).sort((a, b) => MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot));
  const warnings = mealWarnings(mine, child);
  const draftWarnings = allergyWarningsFor(text, [child]).map((w) => w.allergen);
  const canLog = can(actor.role, 'care.log');
  const dayNames = (d: readonly number[]) => d.map((x) => t(`timetable.days.${x}`)).join(' ');

  const submit = () => {
    const r = add({ childId: child.id, slot, daysOfWeek: days, text, lang }, actor);
    setError(resultMessage(t, r));
    if (r.ok) setText('');
  };

  return (
    <Card testID="cc-meals">
      <SectionHeader title={t('meals.title')} />
      {mine.length === 0 ? <AppText muted>{t('meals.empty')}</AppText> : null}
      {mine.map((m) => (
        <ListRow key={m.id} icon={MEAL_ICON[m.slot]} title={m.text} subtitle={`${t(`meals.slots.${m.slot}`)} · ${dayNames(m.daysOfWeek)}`}
          right={(
            <Row>
              {warnings[m.id] ? <Pill tone="danger" label={`⚠️ ${t('meals.warning', { allergens: warnings[m.id].join(', ') })}`} /> : null}
              {canLog ? <Button compact kind="ghost" label={t('actions.delete')} onPress={() => remove(m.id, actor)} testID={`cc-meal-del-${m.id}`} /> : null}
            </Row>
          )}
          testID={`cc-meal-${m.id}`} />
      ))}
      {canLog ? (
        <>
          <OptionChips options={MEAL_SLOTS} value={slot} onChange={setSlot} label={(k) => t(`meals.slots.${k}`)} testID="cc-meal-slot" />
          <DayPicker value={days} onChange={setDays} testID="cc-meal-day" />
          <TextField label={t('fields.text')} value={text} onChangeText={setText} testID="cc-meal-text"
            error={draftWarnings.length ? `⚠️ ${t('meals.warning', { allergens: draftWarnings.join(', ') })}` : undefined} />
          <Button kind="secondary" label={t('meals.add')} onPress={submit} testID="cc-meal-add" />
          <Message text={error} tone="error" />
        </>
      ) : null}
    </Card>
  );
}
