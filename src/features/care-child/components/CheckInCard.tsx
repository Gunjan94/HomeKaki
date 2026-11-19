import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { AppText, Button, Card, Row, SectionHeader, TextField } from '@/core/ui';
import { checkinsForDay, type CheckinKind } from '../domain/checkins';
import type { Child } from '../domain/profile';
import { hhmm } from '../domain/time';
import { useCareChild } from '../store';
import { Message, resultMessage } from './form';
import { useActor } from './use-actor';

/** MC3 — one tap "Picked up" / "Dropped off"; parents are notified with the time. */
export function CheckInCard({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const { checkins, checkIn } = useCareChild(useShallow((s) => ({ checkins: s.checkins, checkIn: s.checkIn })));
  const [collectedBy, setCollectedBy] = useState('');
  const [msg, setMsg] = useState<{ text: string | null; tone: 'info' | 'error' }>({ text: null, tone: 'info' });
  const today = checkinsForDay(checkins, child.id, todayKey());
  const canLog = can(actor.role, 'care.log');

  const tap = (kind: CheckinKind) => {
    const r = checkIn(child.id, kind, actor, { collectedBy });
    if (r.ok) setCollectedBy('');
    setMsg(r.ok ? { text: t('checkin.sent'), tone: 'info' } : { text: resultMessage(t, r, { name: collectedBy.trim() }), tone: 'error' });
  };

  return (
    <Card testID="cc-checkin">
      <SectionHeader title={t('checkin.title')} />
      {today.length === 0 ? <AppText muted>{t('checkin.none')}</AppText> : null}
      {today.map((c) => (
        <AppText key={c.id}>
          {c.kind === 'pickedUp' ? '🎒' : '🏫'} {t(`checkin.${c.kind}`)} · {hhmm(new Date(c.at))}{c.collectedBy ? ` · ${c.collectedBy}` : ''}
        </AppText>
      ))}
      {canLog ? (
        <>
          <TextField label={t('checkin.collectedBy')} value={collectedBy} onChangeText={setCollectedBy} testID="cc-collected-by" />
          <Row wrap>
            <Button kind="success" icon="🏫" label={t('checkin.droppedOff')} onPress={() => tap('droppedOff')} testID="cc-dropped-off" />
            <Button kind="success" icon="🎒" label={t('checkin.pickedUp')} onPress={() => tap('pickedUp')} testID="cc-picked-up" />
          </Row>
          <Message text={msg.text} tone={msg.tone} />
        </>
      ) : null}
    </Card>
  );
}
