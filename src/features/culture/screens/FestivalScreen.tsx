import { useState } from 'react';

import { todayKey } from '@/core/data/clock';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Pill, Screen, SectionHeader } from '@/core/ui';

import { PackItemRow } from '../components/PackItemRow';
import { FESTIVAL_ICON } from '../data/festivals';
import { acceptKey, planFestival } from '../domain/accept';
import { endOf, findOccurrence } from '../domain/calendar';
import { itemDueDate, itemsForFestival } from '../domain/packs';
import type { ResolvedItem } from '../domain/types';
import { formatDay } from '../format';
import { useAcceptBy, useCanConfigure, useCultureT, useEnabledPacks } from '../hooks';
import { useCultureStore, type AcceptResult } from '../store';

export function FestivalScreen({ occurrenceId }: { occurrenceId: string }) {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const canConfigure = useCanConfigure();
  const by = useAcceptBy();
  const overrides = useCultureStore((s) => s.overrides);
  const accepted = useCultureStore((s) => s.accepted);
  const acceptFestival = useCultureStore((s) => s.acceptFestival);
  const [result, setResult] = useState<AcceptResult | null>(null);

  const occ = findOccurrence(occurrenceId);
  if (!occ) {
    return (
      <Screen>
        <EmptyState icon="🔍" message={t('festival.notFound')} />
      </Screen>
    );
  }

  const today = todayKey();
  const packOn = packs.includes(occ.pack);
  const over = endOf(occ) < today;
  const items = itemsForFestival(occ.festivalId, [occ.pack], overrides);
  const pending = planFestival(occ, items, { ...by, today, accepted });
  const canAccept = canConfigure && packOn && !over && pending.tasks.length + pending.shopping.length > 0;
  const dateLine = occ.endDate
    ? `${formatDay(occ.date, t, true)} – ${formatDay(occ.endDate, t, true)}`
    : formatDay(occ.date, t, true);

  const detail = (item: ResolvedItem) =>
    item.kind === 'rule' || item.during ? undefined : formatDay(itemDueDate(item, occ), t);

  const message = !result ? null
    : result.failed > 0 ? t('festival.acceptFailed')
    : result.tasks + result.shopping === 0 ? t('festival.acceptNothing')
    : t('festival.acceptDone', { tasks: result.tasks, shopping: result.shopping });

  return (
    <Screen title={`${FESTIVAL_ICON[occ.festivalId]} ${t(`festivals.${occ.festivalId}.name`)}`} subtitle={dateLine} testID="culture-festival">
      {occ.confidence === 'approximate' ? (
        <Card tone="warning">
          <Pill label={t('status.approximate')} tone="warning" />
          <AppText variant="caption">{t('festival.approximate')}</AppText>
        </Card>
      ) : null}

      <Card>
        <SectionHeader title={t('festival.whatHappens')} />
        <AppText>{t(`festivals.${occ.festivalId}.about`)}</AppText>
        <AppText variant="caption" muted>{t('intro.body')}</AppText>
      </Card>

      {!packOn ? <Card tone="muted"><AppText>{t('festival.packOff')}</AppText></Card> : null}
      {over ? <Card tone="muted"><AppText>{t('festival.over')}</AppText></Card> : null}

      <Card>
        <SectionHeader title={t('festival.prep')} />
        {items.length === 0 ? <AppText muted>{t('festival.noItems')}</AppText> : null}
        {items.map((item) => (
          <PackItemRow key={item.id} item={item} canConfigure={canConfigure} detail={detail(item)}
            added={!!accepted[acceptKey(item.id, occ.id)]} />
        ))}
      </Card>

      {canAccept ? (
        <Button icon="✅" label={t('festival.accept')} testID="festival-accept"
          onPress={() => {
            const r = acceptFestival(occ.id, by);
            setResult(r === 'forbidden' ? null : r);
          }} />
      ) : null}
      {message ? (
        <AppText testID="festival-accept-result" color={result && result.failed > 0 ? colors.danger : colors.success}>{message}</AppText>
      ) : null}
      {!canConfigure ? <AppText variant="caption" muted>{t('readOnly')}</AppText> : null}
    </Screen>
  );
}
