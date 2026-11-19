import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Button, Card, EmptyState, ListRow, Row, Screen, SectionHeader } from '@/core/ui';
import { AppointmentsCard } from '../components/AppointmentsCard';
import { CheckInCard } from '../components/CheckInCard';
import { DailyNoteCard } from '../components/DailyNoteCard';
import { MealsCard } from '../components/MealsCard';
import { ProfileCard } from '../components/ProfileCard';
import { RoutinesCard } from '../components/RoutinesCard';
import { SchoolItemsCard } from '../components/SchoolItemsCard';
import { useActor } from '../components/use-actor';
import { isBaby, type Child } from '../domain/profile';
import { dayOfWeek } from '../domain/time';
import { entriesForDay, TIMETABLE_ICON } from '../domain/timetable';
import { useCareChild } from '../store';

function TodaySchedule({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const timetable = useCareChild(useShallow((s) => s.timetable));
  const entries = entriesForDay(timetable, child.id, dayOfWeek(todayKey()));
  return (
    <Card testID="cc-schedule">
      <SectionHeader title={t('today.schedule')} />
      {entries.length === 0 ? <AppText muted>{t('today.nothing')}</AppText> : null}
      {entries.map((e) => (
        <ListRow key={e.id} icon={TIMETABLE_ICON[e.kind]} title={`${e.time} · ${e.label || t(`timetable.kinds.${e.kind}`)}`} subtitle={e.place || undefined} />
      ))}
    </Card>
  );
}

export function ChildDetailScreen() {
  const { t } = useT('careChild');
  const { id } = useLocalSearchParams<{ id: string }>();
  const actor = useActor();
  const lang = useCurrentMember()?.language ?? 'en';
  const child = useCareChild((s) => s.children.find((c) => c.id === id));
  if (!child) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('title') }} />
        <EmptyState icon="🧒" message={t('errors.notFound')} />
      </Screen>
    );
  }
  return (
    <Screen testID="cc-detail">
      <Stack.Screen options={{ title: child.name }} />
      <ProfileCard child={child} />
      <Row wrap>
        {can(actor.role, 'care.configure')
          ? <Button compact kind="secondary" icon="✏️" label={t('profile.edit')} onPress={() => router.push(`/care-child/edit?id=${child.id}`)} testID="cc-edit" />
          : null}
        <Button compact kind="secondary" icon="🗓️" label={t('timetable.open')} onPress={() => router.push(`/care-child/timetable?childId=${child.id}`)} />
        {isBaby(child.dateOfBirth, todayKey())
          ? <Button compact kind="secondary" icon="👶" label={t('baby.open')} onPress={() => router.push(`/care-child/baby-log?childId=${child.id}`)} testID="cc-baby" />
          : null}
      </Row>
      <CheckInCard child={child} />
      <TodaySchedule child={child} />
      <SchoolItemsCard child={child} lang={lang} />
      <MealsCard child={child} lang={lang} />
      <RoutinesCard child={child} />
      <AppointmentsCard child={child} lang={lang} />
      <DailyNoteCard child={child} lang={lang} />
    </Screen>
  );
}
