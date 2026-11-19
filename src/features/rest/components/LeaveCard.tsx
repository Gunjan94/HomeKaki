import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useSession } from '@/core/session/session-store';
import { radius } from '@/core/theme/tokens';
import { AppText, Card, Row, TranslatedText } from '@/core/ui';
import { daysInclusive } from '../domain/dates';
import type { LeaveRecord } from '../domain/types';
import { useActor } from '../hooks';
import { useRest } from '../store';
import { DecisionButtons } from './DecisionButtons';
import { DecisionPill } from './DecisionPill';
import { useRestFormat } from './use-rest-format';

const ICON = { annual: '🏖️', home: '✈️', medical: '🩺', unpaid: '📅' } as const;

export function LeaveCard({ record: l }: { record: LeaveRecord }) {
  const { t } = useT('rest');
  const f = useRestFormat();
  const actor = useActor();
  const members = useSession((s) => s.members);
  const decide = useRest((s) => s.decideLeave);
  const cancel = useRest((s) => s.cancelLeave);
  const pending = l.status === 'pending';
  const employer = can(actor.role, 'rest.approve');
  const range = l.from === l.to ? f.date(l.from) : t('range', { from: f.date(l.from), to: f.date(l.to) });
  return (
    <Card testID={`leave-${l.id}`} tone={pending ? 'warning' : 'default'}>
      <Row>
        <AppText variant="bodyLarge" bold style={{ flex: 1 }}>{`${ICON[l.type]} ${t(`leave.typeLabels.${l.type}`)}`}</AppText>
        <DecisionPill status={l.status} />
      </Row>
      <AppText>{`${range} · ${t('days', { count: daysInclusive(l.from, l.to) })}`}</AppText>
      <AppText variant="caption" muted>{memberName(members, l.createdBy)}</AppText>
      {l.note ? <TranslatedText text={l.note.text} lang={l.note.lang} variant="body" /> : null}
      {l.photoUri ? (
        <Image source={{ uri: l.photoUri }} style={styles.photo} contentFit="cover" accessibilityLabel={t('leave.photoAttached')} />
      ) : null}
      <DecisionButtons
        testID={`leave-${l.id}`}
        canDecide={pending && employer}
        canWithdraw={(pending && l.createdBy === actor.id) || (employer && l.status === 'approved')}
        onDecide={(d) => decide(l.id, d, actor)}
        onWithdraw={() => cancel(l.id, actor)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({ photo: { width: 120, height: 90, borderRadius: radius.md } });
