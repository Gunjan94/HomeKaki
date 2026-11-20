import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { radius } from '@/core/theme/tokens';
import { Button, ListGroup, ListRow, StatusPill } from '@/core/ui';
import { buildDayPlan, type PlanEntry } from '../domain/day-plan';
import { usePetStore } from '../store';
import { asTranslate, completeEntry, describeEntry } from '../today';
import { usePetAccess } from './common';

/** The day's plan across every pet (or one pet), plus a name lookup for the rows. */
export function usePetPlan(day: string, petId?: string): { plan: readonly PlanEntry[]; petName: (id: string) => string } {
  const data = usePetStore(useShallow((s) => ({
    pets: s.pets, feedings: s.feedings, feedLogs: s.feedLogs, careLogs: s.careLogs,
    grooming: s.grooming, medications: s.medications, appointments: s.appointments,
  })));
  return useMemo(() => {
    const all = buildDayPlan({ ...data, healthNotes: [], remindedKeys: [] }, day);
    const names = new Map(data.pets.map((p) => [p.id, p.name]));
    return { plan: petId ? all.filter((e) => e.petId === petId) : all, petName: (id: string) => names.get(id) ?? '' };
  }, [data, day, petId]);
}

/**
 * Today's pet checklist. The first open feed is the screen's one primary action ("Fed");
 * everything else is a quieter secondary tick.
 */
export function PlanList({ plan, petName, testID }: { plan: readonly PlanEntry[]; petName: (id: string) => string; testID?: string }) {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const primaryId = plan.find((e) => !e.done && e.kind === 'feed')?.id ?? plan.find((e) => !e.done)?.id;
  return (
    <ListGroup testID={testID}>
      {plan.map((e) => {
        const d = describeEntry(e, petName(e.petId), asTranslate(t));
        const label = e.kind === 'feed' ? t('feeding.fed') : t('care.done');
        const primary = e.id === primaryId;
        const button = (
          <Button
            size="sm"
            kind={primary ? 'primary' : 'secondary'}
            icon="check"
            label={label}
            onPress={() => completeEntry(e, access.actor, usePetStore.getState())}
            testID={`do-${e.id}`}
          />
        );
        return (
          <ListRow
            key={e.id}
            icon={d.icon}
            tone={e.kind === 'appointment' ? 'sky' : e.kind === 'medication' ? 'plum' : 'coral'}
            title={d.title}
            subtitle={[e.time, d.subtitle].filter(Boolean).join(' · ')}
            testID={`plan-${e.id}`}
            right={e.done ? (
              <StatusPill label={e.kind === 'feed' ? t('feeding.fedDone') : t('care.completed')} tone="success" icon="check" />
            ) : access.canLog ? (
              primary && e.kind === 'feed' ? <JourneyTarget id="pet.fed" radius={radius.sm}>{button}</JourneyTarget> : button
            ) : undefined}
          />
        );
      })}
    </ListGroup>
  );
}
