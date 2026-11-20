import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { JourneyTarget } from '@/core/journey';
import { radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, IconTile, ListGroup, ListRow, SectionHeader, StatusPill, useToast } from '@/core/ui';
import { planFestival } from '../domain/accept';
import { upcomingFestivals } from '../domain/calendar';
import { daysBetween } from '../domain/dates';
import { itemsForFestival } from '../domain/packs';
import type { FestivalOccurrence } from '../domain/types';
import { formatDay } from '../format';
import { festivalHref, whenLabel } from '../domain/today-items';
import { useAcceptBy, useCanConfigure, useCultureT, useEnabledPacks } from '../hooks';
import { useCultureStore, type AcceptResult } from '../store';
import { AcceptSheet } from './AcceptSheet';
import { festivalLook } from './look';

const isLunarDay = (f: FestivalOccurrence) => f.festivalId === 'lunarFirst' || f.festivalId === 'lunarFifteenth';

export function useAcceptMessage(): (r: AcceptResult) => string {
  const { t } = useCultureT();
  return (r) => (r.failed > 0 ? t('festival.acceptFailed')
    : r.tasks + r.shopping === 0 ? t('festival.acceptNothing')
    : t('festival.acceptDone', { tasks: r.tasks, shopping: r.shopping }));
}

/** Warm hero for one festival: name, date, what the prep pack adds, and "Add prep". */
export function FestivalHero({ occurrence: occ }: { occurrence: FestivalOccurrence }) {
  const { t } = useCultureT();
  const by = useAcceptBy();
  const toast = useToast();
  const message = useAcceptMessage();
  const canConfigure = useCanConfigure();
  const overrides = useCultureStore((s) => s.overrides);
  const accepted = useCultureStore((s) => s.accepted);
  const [open, setOpen] = useState(false);
  const today = todayKey();
  const items = itemsForFestival(occ.festivalId, [occ.pack], overrides);
  const plan = planFestival(occ, items, { ...by, today, accepted });
  const pending = plan.tasks.length + plan.shopping.length;
  const look = festivalLook(occ);
  const name = t(`festivals.${occ.festivalId}.name`);

  return (
    <View style={styles.hero} testID={`festival-hero-${occ.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => router.push(festivalHref(occ) as never)}
        style={({ pressed }) => [styles.heroTop, pressed && styles.pressed]} testID={`festival-hero-open-${occ.id}`}>
        <IconTile name={look.icon} tone={look.tone} size="lg" />
        <View style={styles.flex}>
          <AppText variant="headline">{name}</AppText>
          <AppText variant="subhead" muted tabular>
            {`${formatDay(occ.date, t, true)} · ${whenLabel(daysBetween(today, occ.date), t)}`}
          </AppText>
        </View>
      </Pressable>
      <AppText variant="subhead" color={ramp.sand[800]}>
        {t('festival.counts', { tasks: plan.tasks.length, shopping: plan.shopping.length })}
      </AppText>
      {pending === 0 ? (
        <StatusPill label={t('festival.added')} tone="success" icon="check-circle" />
      ) : canConfigure ? (
        <View style={styles.start}>
          <JourneyTarget id="culture.pack.accept" radius={radius.sm}>
            <Button size="sm" icon="plus" label={t('festival.add')} testID={`festival-hero-add-${occ.id}`} onPress={() => setOpen(true)} />
          </JourneyTarget>
        </View>
      ) : null}
      {open ? (
        <AcceptSheet
          occurrence={occ}
          visible
          onClose={() => setOpen(false)}
          onDone={(r) => {
            setOpen(false);
            toast.show({ message: message(r), icon: r.failed > 0 ? 'alert' : 'check-circle' });
          }}
        />
      ) : null}
    </View>
  );
}

export interface FestivalsSectionProps {
  /** Rows shown under the hero. */
  more?: number;
  /** Show the "All festivals & packs" link (Plan tab). */
  withLink?: boolean;
}

/** "Festivals" block for the Plan tab: next festival hero, the following ones, and a link to /culture. */
export function FestivalsSection({ more = 1, withLink = true }: FestivalsSectionProps) {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const today = todayKey();
  const major = upcomingFestivals(today, packs).filter((f) => !isLunarDay(f));
  const [hero, ...rest] = major;
  const next = rest.slice(0, more);

  return (
    <View style={styles.section} testID="festivals-section">
      <SectionHeader title={t('festival.header')} icon="gift" />
      {hero ? <FestivalHero occurrence={hero} /> : null}
      {next.length > 0 || withLink ? (
        <ListGroup>
          {next.map((f) => {
            const look = festivalLook(f);
            return (
              <ListRow key={f.id} testID={`festival-row-${f.id}`} icon={look.icon} tone={look.tone}
                title={t(`festivals.${f.festivalId}.name`)} subtitle={formatDay(f.date, t, true)}
                onPress={() => router.push(festivalHref(f) as never)} />
            );
          })}
          {withLink ? (
            <ListRow testID="festivals-all" icon="sliders" tone="sand" title={t('festival.all')}
              subtitle={packs.length ? packs.map((p) => t(`packs.${p}.name`)).join(' · ') : t('noPacks')}
              onPress={() => router.push('/culture' as never)} />
          ) : null}
        </ListGroup>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  hero: {
    padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg,
    backgroundColor: ramp.coral[50], borderWidth: 1, borderColor: ramp.coral[100],
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  start: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.8 },
});
