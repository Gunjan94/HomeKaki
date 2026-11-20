import { useShallow } from 'zustand/react/shallow';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import type { Tone } from '@/core/theme/tokens';
import { Card, EmptyState, ListGroup, ListRow, SectionHeader, StatusPill } from '@/core/ui';
import { checkinsForDay, dayRows, type DayRow } from '../domain/checkins';
import type { Child } from '../domain/profile';
import { dayOfWeek, hhmm } from '../domain/time';
import { entriesForDay, TIMETABLE_ICON, type TimetableKind } from '../domain/timetable';
import { useCareChild } from '../store';

const TONE: Readonly<Record<TimetableKind, Tone>> = {
  schoolBus: 'amber', dropOff: 'amber', pickUp: 'teal', tuition: 'sky', cca: 'coral', enrichment: 'plum', pe: 'sky',
};

function RowStatus({ row }: { row: DayRow }) {
  const { t } = useT('careChild');
  switch (row.status) {
    case 'checkedIn':
      return <StatusPill tone="success" icon="check" label={t(`checkin.doneAt.${row.checkin?.kind ?? 'pickedUp'}`, { time: hhmm(new Date(row.checkin?.at ?? 0)) })} />;
    case 'done':
      return <StatusPill tone="success" icon="check" label={t('schedule.done')} />;
    case 'now':
      return <StatusPill tone="info" icon="clock" label={t('schedule.now')} />;
    case 'due':
      return <StatusPill tone="warning" icon="clock" label={t('schedule.due')} />;
    default:
      return null;
  }
}

/** Today's timetable for one child, with what is done, running now, or still waiting for a check-in. */
export function TodayTimeline({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const { timetable, checkins } = useCareChild(useShallow((s) => ({ timetable: s.timetable, checkins: s.checkins })));
  const today = todayKey();
  const dow = dayOfWeek(today);
  const rows = dayRows(entriesForDay(timetable, child.id, dow), checkinsForDay(checkins, child.id, today), hhmm(now()));
  return (
    <>
      <SectionHeader title={t('today.schedule')} count={t(`timetable.days.${dow}`)} testID="cc-schedule" />
      {rows.length === 0 ? (
        <Card padded={false}><EmptyState icon="calendar" tone="sand" message={t('today.nothing')} /></Card>
      ) : (
        <ListGroup>
          {rows.map((r) => (
            <ListRow
              key={r.entry.id}
              icon={TIMETABLE_ICON[r.entry.kind]}
              tone={TONE[r.entry.kind]}
              title={r.entry.label || t(`timetable.kinds.${r.entry.kind}`)}
              subtitle={[r.entry.time, r.entry.place].filter(Boolean).join(' · ')}
              right={<RowStatus row={r} />}
              testID={`cc-row-${r.entry.id}`}
            />
          ))}
        </ListGroup>
      )}
    </>
  );
}
