import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { memberName, useSession } from '@/core/session/session-store';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, IconTile, StatusPill } from '@/core/ui';
import { checkinSlots, checkinsForDay, nextSlot, type CheckinKind } from '../domain/checkins';
import type { Child } from '../domain/profile';
import { dayOfWeek, hhmm } from '../domain/time';
import { entriesForDay } from '../domain/timetable';
import { useCareChild } from '../store';
import type { CheckInRequest } from './CheckInSheet';
import { useActor } from './use-actor';

const OTHER: Readonly<Record<CheckinKind, CheckinKind>> = { pickedUp: 'droppedOff', droppedOff: 'pickedUp' };

/** MC3 — today's pick-ups and drop-offs at a glance, with the one-tap check-in as the screen's main action. */
export function CheckInCard({ child, onCheckIn }: { child: Child; onCheckIn: (r: CheckInRequest) => void }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const members = useSession((s) => s.members);
  const { checkins, timetable } = useCareChild(useShallow((s) => ({ checkins: s.checkins, timetable: s.timetable })));
  const today = todayKey();
  const done = checkinsForDay(checkins, child.id, today);
  const slots = checkinSlots(entriesForDay(timetable, child.id, dayOfWeek(today)), done);
  const next = nextSlot(slots, hhmm(now()));
  const primary: CheckinKind = next?.kind ?? 'pickedUp';
  const canLog = can(actor.role, 'care.log');
  const last = done.at(-1);
  const request = (kind: CheckinKind): CheckInRequest => {
    const slot = next?.kind === kind ? next : slots.find((s) => !s.done && s.kind === kind);
    return { kind, ...(slot ? { entryId: slot.entryId, place: slot.place } : {}) };
  };

  return (
    <Card testID="cc-checkin" style={styles.card}>
      <View style={styles.head}>
        <IconTile name="pin" tone="amber" />
        <View style={styles.text}>
          <AppText variant="headline">{t('checkin.title')}</AppText>
          <AppText variant="subhead" muted testID="cc-checkin-next">
            {next ? [t(`checkin.next.${next.kind}`, { time: next.time }), next.place].filter(Boolean).join(' · ') : t('checkin.allDone')}
          </AppText>
        </View>
      </View>
      {done.length === 0 ? <AppText variant="subhead" muted>{t('checkin.none')}</AppText> : null}
      {done.map((c) => (
        <View key={c.id} style={styles.done} testID={`cc-checkin-${c.id}`}>
          <View style={styles.text}>
            <AppText variant="callout" weight="semibold">
              {t(`checkin.${c.kind}`)} · <AppText variant="callout" weight="semibold" tabular>{hhmm(new Date(c.at))}</AppText>
            </AppText>
            <AppText variant="caption" muted>{t('checkin.by', { name: c.collectedBy ?? memberName(members, c.by) })}</AppText>
          </View>
          {c.id === last?.id ? <StatusPill tone="success" icon="check" label={t('checkin.sent')} /> : null}
        </View>
      ))}
      {canLog ? (
        <View style={styles.actions}>
          <JourneyTarget id="child.pickup.checkin" radius={radius.md}>
            <Button
              size="lg"
              block
              icon="check"
              label={t(`checkin.${primary}`)}
              onPress={() => onCheckIn(request(primary))}
              testID={primary === 'pickedUp' ? 'cc-picked-up' : 'cc-dropped-off'}
            />
          </JourneyTarget>
          <Button
            kind="ghost"
            block
            icon={OTHER[primary] === 'pickedUp' ? 'pin' : 'school'}
            label={t(`checkin.${OTHER[primary]}`)}
            onPress={() => onCheckIn(request(OTHER[primary]))}
            testID={OTHER[primary] === 'pickedUp' ? 'cc-picked-up' : 'cc-dropped-off'}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: 2 },
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { gap: spacing.sm },
});
