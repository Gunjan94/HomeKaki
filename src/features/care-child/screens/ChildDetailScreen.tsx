import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { Card, EmptyState, ListGroup, ListRow, Screen, SegmentedControl, SectionHeader } from '@/core/ui';
import { AppointmentsCard } from '../components/AppointmentsCard';
import { CheckInCard } from '../components/CheckInCard';
import { CheckInSheet, type CheckInRequest } from '../components/CheckInSheet';
import { ChildHeader } from '../components/ChildHeader';
import { DailyNoteCard } from '../components/DailyNoteCard';
import { DailyNoteSheet } from '../components/DailyNoteSheet';
import { MealsCard } from '../components/MealsCard';
import { useCareBack } from '../components/nav';
import { ProfileCard } from '../components/ProfileCard';
import { RoutinesCard } from '../components/RoutinesCard';
import { SchoolItemsCard } from '../components/SchoolItemsCard';
import { TodayTimeline } from '../components/TodayTimeline';
import { checkinsForDay } from '../domain/checkins';
import { isBaby } from '../domain/profile';
import { hhmm } from '../domain/time';
import { useCareChild } from '../store';

const SEGMENTS = ['overview', 'schedule', 'log', 'profile'] as const;
type Segment = (typeof SEGMENTS)[number];

const isSegment = (v: unknown): v is Segment => SEGMENTS.includes(v as Segment);
const RECENT_NOTES = 10;

export function ChildDetailScreen() {
  const { t } = useT('careChild');
  const { id, segment: initial } = useLocalSearchParams<{ id: string; segment?: string }>();
  const back = useCareBack();
  const lang = useCurrentMember()?.language ?? 'en';
  const child = useCareChild((s) => s.children.find((c) => c.id === id));
  const checkins = useCareChild(useShallow((s) => s.checkins));
  const [segment, setSegment] = useState<Segment>(isSegment(initial) ? initial : 'overview');
  const [checkIn, setCheckIn] = useState<CheckInRequest | null>(null);
  const [writing, setWriting] = useState(false);

  if (!child) {
    return (
      <Screen back={back.label} onBack={back.onBack}>
        <Stack.Screen options={{ title: t('title') }} />
        <EmptyState icon="user" tone="sand" message={t('errors.notFound')} />
      </Screen>
    );
  }

  const today = todayKey();
  const todays = checkinsForDay(checkins, child.id, today);

  return (
    <Screen back={back.label} onBack={back.onBack} testID="cc-detail">
      <Stack.Screen options={{ title: child.name }} />
      <ChildHeader child={child} />
      <SegmentedControl
        options={SEGMENTS.map((s) => ({ value: s, label: t(`segments.${s}`), testID: `cc-seg-${s}` }))}
        value={segment}
        onChange={setSegment}
        accessibilityLabel={child.name}
      />

      {segment === 'overview' ? (
        <>
          <CheckInCard child={child} onCheckIn={setCheckIn} />
          <TodayTimeline child={child} />
          <SchoolItemsCard child={child} lang={lang} />
          <DailyNoteCard child={child} limit={1} onWrite={() => setWriting(true)} />
        </>
      ) : null}

      {segment === 'schedule' ? (
        <>
          <ListGroup>
            <ListRow
              icon="calendar"
              tone="amber"
              title={t('timetable.week')}
              subtitle={t('timetable.weekHint')}
              onPress={() => router.push(`/care-child/timetable?childId=${child.id}`)}
              testID="cc-open-timetable"
            />
          </ListGroup>
          <RoutinesCard child={child} />
          <MealsCard child={child} lang={lang} />
          <AppointmentsCard child={child} lang={lang} />
        </>
      ) : null}

      {segment === 'log' ? (
        <>
          {isBaby(child.dateOfBirth, today) ? (
            <ListGroup>
              <ListRow
                icon="drop"
                tone="sky"
                title={t('baby.open')}
                subtitle={t('baby.hint')}
                onPress={() => router.push(`/care-child/baby-log?childId=${child.id}`)}
                testID="cc-baby"
              />
            </ListGroup>
          ) : null}
          <SectionHeader title={t('checkin.title')} icon="pin" count={todays.length || undefined} />
          {todays.length === 0 ? (
            <Card padded={false}><EmptyState icon="pin" tone="sand" message={t('checkin.none')} /></Card>
          ) : (
            <ListGroup testID="cc-checkin-log">
              {todays.map((c) => (
                <ListRow
                  key={c.id}
                  icon={c.kind === 'pickedUp' ? 'pin' : 'school'}
                  tone="amber"
                  title={t(`checkin.${c.kind}`)}
                  value={hhmm(new Date(c.at))}
                  subtitle={c.collectedBy}
                />
              ))}
            </ListGroup>
          )}
          <DailyNoteCard child={child} limit={RECENT_NOTES} onWrite={() => setWriting(true)} />
        </>
      ) : null}

      {segment === 'profile' ? <ProfileCard child={child} /> : null}

      <CheckInSheet child={child} request={checkIn} onClose={() => setCheckIn(null)} />
      <DailyNoteSheet child={child} lang={lang} visible={writing} onClose={() => setWriting(false)} />
    </Screen>
  );
}
