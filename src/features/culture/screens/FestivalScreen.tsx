import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { JourneyTarget } from '@/core/journey';
import { colors, radius, ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Icon, IconTile, Screen, SectionHeader, StatusPill } from '@/core/ui';

import { AcceptSheet } from '../components/AcceptSheet';
import { useAcceptMessage } from '../components/FestivalsSection';
import { festivalLook } from '../components/look';
import { PackItemRow } from '../components/PackItemRow';
import { acceptKey, planFestival } from '../domain/accept';
import { endOf, findOccurrence } from '../domain/calendar';
import { itemDueDate, itemsForFestival } from '../domain/packs';
import type { ResolvedItem } from '../domain/types';
import { formatDay } from '../format';
import { useAcceptBy, useCanConfigure, useCultureT, useEnabledPacks } from '../hooks';
import { useCultureStore, type AcceptResult } from '../store';

function Notice({ tone, text }: { tone: 'warning' | 'neutral'; text: string }) {
  const warn = tone === 'warning';
  return (
    <View style={[styles.notice, warn ? styles.warn : styles.neutral]}>
      <Icon name={warn ? 'alert' : 'info'} size={20} color={warn ? semantic.warning.text : colors.textMuted} />
      <AppText variant="subhead" color={warn ? semantic.warning.text : ramp.sand[800]} style={styles.flex}>{text}</AppText>
    </View>
  );
}

export function FestivalScreen({ occurrenceId }: { occurrenceId: string }) {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const canConfigure = useCanConfigure();
  const by = useAcceptBy();
  const toMessage = useAcceptMessage();
  const overrides = useCultureStore((s) => s.overrides);
  const accepted = useCultureStore((s) => s.accepted);
  const [result, setResult] = useState<AcceptResult | null>(null);
  const [picking, setPicking] = useState(false);

  const occ = findOccurrence(occurrenceId);
  if (!occ) {
    return (
      <Screen back>
        <EmptyState icon="search" tone="sand" message={t('festival.notFound')} />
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
  const look = festivalLook(occ);

  const detail = (item: ResolvedItem) =>
    item.kind === 'rule' || item.during ? undefined : formatDay(itemDueDate(item, occ), t);

  return (
    <Screen
      title={t(`festivals.${occ.festivalId}.name`)}
      subtitle={dateLine}
      back
      titleRight={<IconTile name={look.icon} tone={look.tone} size="lg" />}
      testID="culture-festival"
      footer={canAccept ? (
        <JourneyTarget id="culture.pack.accept" radius={radius.md}>
          <Button size="lg" block icon="plus" label={t('festival.accept')} testID="festival-accept" onPress={() => setPicking(true)} />
        </JourneyTarget>
      ) : undefined}
    >
      {occ.confidence === 'approximate' ? (
        <View style={styles.stack}>
          <StatusPill label={t('status.approximate')} tone="warning" icon="clock" />
          <Notice tone="warning" text={t('festival.approximate')} />
        </View>
      ) : null}
      {!packOn ? <Notice tone="neutral" text={t('festival.packOff')} /> : null}
      {over ? <Notice tone="neutral" text={t('festival.over')} /> : null}

      <Card>
        <AppText variant="headline">{t('festival.whatHappens')}</AppText>
        <AppText variant="callout">{t(`festivals.${occ.festivalId}.about`)}</AppText>
        <AppText variant="caption" muted>{t('intro.body')}</AppText>
      </Card>

      <SectionHeader title={t('festival.prep')} icon="list" count={items.length || undefined} />
      {items.length === 0 ? (
        <EmptyState icon="list" tone="sand" message={t('festival.noItems')} />
      ) : (
        <Card padded={false}>
          {items.map((item, i) => (
            <PackItemRow key={item.id} item={item} canConfigure={canConfigure} detail={detail(item)} separated={i > 0}
              added={!!accepted[acceptKey(item.id, occ.id)]} />
          ))}
        </Card>
      )}

      {result ? (
        <AppText testID="festival-accept-result" variant="subhead" color={result.failed > 0 ? colors.danger : semantic.success.text}
          accessibilityLiveRegion="polite">
          {toMessage(result)}
        </AppText>
      ) : null}
      {!canConfigure ? <AppText variant="caption" muted>{t('readOnly')}</AppText> : null}

      {picking ? (
        <AcceptSheet
          occurrence={occ}
          visible
          onClose={() => setPicking(false)}
          onDone={(r) => {
            setPicking(false);
            setResult(r);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  notice: { flexDirection: 'row', gap: spacing.md, padding: 14, borderRadius: radius.md, borderWidth: 1 },
  warn: { backgroundColor: semantic.warning.tint, borderColor: '#F6DDB0' },
  neutral: { backgroundColor: ramp.sand[50], borderColor: colors.border },
  flex: { flex: 1 },
});
