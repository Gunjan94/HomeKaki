import { router } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { Button, Row, SectionHeader } from '@/core/ui';
import { ChildCard } from './components/ChildCard';
import { lastCheckin } from './domain/checkins';
import { hhmm } from './domain/time';
import { useCareChild } from './store';

/** This feature's section on the Care tab. Return null when the household has no one to care for. */
export function CareSection() {
  const { t } = useT('careChild');
  const enabled = useSession((s) => careEnabled(s.household, 'children'));
  const { children, checkins } = useCareChild(useShallow((s) => ({ children: s.children, checkins: s.checkins })));
  if (!enabled) return null;
  const today = todayKey();
  return (
    <>
      <SectionHeader
        title={`🧒 ${t('title')}`}
        right={<Button compact kind="ghost" label={t('timetable.open')} onPress={() => router.push('/care-child/timetable')} />}
      />
      {children.map((c) => {
        const last = lastCheckin(checkins, c.id, today);
        const status = last ? t('checkin.last', { kind: t(`checkin.${last.kind}`), time: hhmm(new Date(last.at)) }) : undefined;
        return <ChildCard key={c.id} child={c} subtitle={status} />;
      })}
      <Row wrap>
        <Button compact kind="secondary" icon="👶" label={t('baby.open')} onPress={() => router.push('/care-child/baby-log')} />
        <Button compact kind="secondary" icon="📋" label={t('list.all')} onPress={() => router.push('/care-child')} />
      </Row>
    </>
  );
}
