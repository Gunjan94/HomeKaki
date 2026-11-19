import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Pill, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { formatSGD } from '@/features/shopping/domain/petty-cash';
import { availableResolutions, canAdvance, REQUEST_ICONS, REQUEST_KINDS } from '../domain/requests';
import type { HelperRequest, RequestKind, RequestStatus } from '../domain/types';
import { parseAmountCents } from '../domain/validation';
import { useTasks } from '../store';

const STATUS_TONE: Record<RequestStatus, 'info' | 'neutral' | 'success' | 'warning'> = { new: 'warning', seen: 'info', approved: 'success', done: 'neutral' };

/** C1 quick requests (helper), C2 one-tap resolve (family), C3 status visible to the helper. */
export function RequestsScreen() {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const requests = useTasks((s) => s.requests);
  const role = me?.role ?? 'viewer';
  const canCreate = can(role, 'requests.create');
  const canResolve = can(role, 'requests.resolve');
  const visible = canCreate && !canResolve ? requests.filter((r) => r.createdBy === me?.id) : requests;

  useEffect(() => {
    if (!canResolve) return;
    const fresh = requests.filter((r) => r.status === 'new').map((r) => r.id);
    if (fresh.length) useTasks.getState().markSeen(fresh);
  }, [canResolve, requests]);

  return (
    <Screen testID="requests-screen">
      <Stack.Screen options={{ title: t('requests.title') }} />
      {canCreate ? <NewRequestForm /> : null}
      <SectionHeader title={canCreate && !canResolve ? t('requests.mine') : t('requests.all')} />
      {visible.length === 0 ? <EmptyState icon="📭" message={t('requests.empty')} /> : null}
      {visible.map((r) => (
        <RequestCard key={r.id} request={r} canResolve={canResolve} />
      ))}
    </Screen>
  );
}

function NewRequestForm() {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const [kind, setKind] = useState<RequestKind>('groceries');
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const send = () => {
    if (!me) return;
    const amountCents = kind === 'needMoney' ? parseAmountCents(amount) ?? undefined : undefined;
    const res = useTasks.getState().addRequest(me.id, { kind, text, lang: me.language, amountCents });
    setSent(res.ok);
    if (res.ok) {
      setText('');
      setAmount('');
      setError(null);
    } else setError(res.error);
  };
  return (
    <Card testID="new-request">
      <AppText bold>{t('requests.ask')}</AppText>
      <Row wrap>
        {REQUEST_KINDS.map((k) => (
          <Chip key={k} icon={REQUEST_ICONS[k]} label={t(`requests.kinds.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`kind-${k}`} />
        ))}
      </Row>
      <TextField label={t(`requests.prompts.${kind}`)} value={text} onChangeText={setText} testID="request-text" />
      {kind === 'needMoney' ? <TextField label={t('requests.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" testID="request-amount" /> : null}
      {error ? <AppText color={colors.danger} testID="request-error">{t(`errors.${error}`)}</AppText> : null}
      {sent ? <AppText color={colors.success}>{t('requests.sent')}</AppText> : null}
      <Button label={t('requests.send')} onPress={send} testID="request-send" />
    </Card>
  );
}

function RequestCard({ request: r, canResolve }: { readonly request: HelperRequest; readonly canResolve: boolean }) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const [error, setError] = useState<string | null>(null);
  const resolve = (kind: 'task' | 'shopping' | 'topUp') => {
    if (!me) return;
    const res = useTasks.getState().resolveRequest(r.id, kind, me.id);
    setError(res.ok ? null : res.error);
  };
  const advance = (status: RequestStatus) => me && useTasks.getState().setRequestStatus(r.id, status, me.id);
  return (
    <Card testID={`request-${r.id}`}>
      <Row>
        <AppText style={{ fontSize: 28 }}>{REQUEST_ICONS[r.kind]}</AppText>
        <View style={{ flex: 1, gap: 2 }}>
          <TranslatedText text={r.text} lang={r.lang} />
          <AppText variant="caption" muted>
            {[t(`requests.kinds.${r.kind}`), r.amountCents !== undefined ? formatSGD(r.amountCents) : '', memberName(members, r.createdBy)].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <Pill label={t(`requests.status.${r.status}`)} tone={STATUS_TONE[r.status]} />
      </Row>
      {r.resolutions.length > 0 ? (
        <AppText variant="caption" muted>{r.resolutions.map((x) => t(`requests.resolved.${x.kind}`)).join(' · ')}</AppText>
      ) : null}
      {error ? <AppText color={colors.danger} testID={`request-error-${r.id}`}>{t(`errors.${error}`)}</AppText> : null}
      {canResolve && r.status !== 'done' ? (
        <Row wrap>
          {availableResolutions(r).map((k) => (
            <Button key={k} compact kind="secondary" label={t(`requests.to.${k}`)} onPress={() => resolve(k)} testID={`resolve-${r.id}-${k}`} />
          ))}
          {canAdvance(r.status, 'approved') ? (
            <Button compact kind="secondary" label={t('requests.approve')} onPress={() => advance('approved')} testID={`approve-${r.id}`} />
          ) : null}
          <Button compact kind="success" label={t('requests.markDone')} onPress={() => advance('done')} testID={`done-${r.id}`} />
        </Row>
      ) : null}
    </Card>
  );
}
