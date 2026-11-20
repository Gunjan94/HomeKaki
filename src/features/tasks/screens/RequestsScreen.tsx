import { router, Stack } from 'expo-router';
import type { TFunction } from 'i18next';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { todayKey, toDateKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, elevation, radius, spacing, type Tone } from '@/core/theme/tokens';
import {
  AppText, Button, Card, EmptyState, IconTile, ListGroup, ListRow, Screen, SectionHeader, Sheet, StatusPill, TextField, TranslatedText,
  useToast, type IconName, type PillTone,
} from '@/core/ui';
import { formatSGD } from '@/features/shopping/domain/petty-cash';
import { formatDay, hhmm } from '../components/format';
import { REQUEST_LOOK } from '../components/icons';
import { goBack } from '../components/nav';
import { availableResolutions, canAdvance, REQUEST_KINDS } from '../domain/requests';
import type { HelperRequest, RequestKind, RequestStatus } from '../domain/types';
import { parseAmountCents } from '../domain/validation';
import { useTasks } from '../store';

const STATUS_LOOK: Readonly<Record<RequestStatus, { tone: PillTone; icon: IconName }>> = {
  new: { tone: 'info', icon: 'send' },
  seen: { tone: 'neutral', icon: 'check' },
  approved: { tone: 'success', icon: 'check-circle' },
  done: { tone: 'success', icon: 'check-circle' },
};
const HIDE_HEADER = { headerShown: false } as const;

function when(iso: string, t: TFunction): string {
  const d = new Date(iso);
  return `${formatDay(toDateKey(d), todayKey(), t)} · ${hhmm(d)}`;
}

function RequestPill({ status }: { readonly status: RequestStatus }) {
  const { t } = useT('tasks');
  return <StatusPill label={t(`requests.status.${status}`)} tone={STATUS_LOOK[status].tone} icon={STATUS_LOOK[status].icon} />;
}

/** Ask tab (C1 quick requests, C3 status for the helper) and the family's request list (C2 one-tap resolve). */
export function RequestsScreen() {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const requests = useTasks((s) => s.requests);
  const role = me?.role ?? 'viewer';
  const canResolve = can(role, 'requests.resolve');
  const asker = can(role, 'requests.create') && !canResolve;

  useEffect(() => {
    if (!canResolve) return;
    const fresh = requests.filter((r) => r.status === 'new').map((r) => r.id);
    if (fresh.length) useTasks.getState().markSeen(fresh);
  }, [canResolve, requests]);

  if (asker) return <AskView requests={requests.filter((r) => r.createdBy === me?.id)} />;
  return (
    <Screen testID="requests-screen" title={t('requests.title')} subtitle={t('requests.familySub')} back onBack={() => goBack('/plan')}>
      <Stack.Screen options={HIDE_HEADER} />
      {requests.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="check-circle" message={t('requests.empty')} />
        </Card>
      ) : null}
      {requests.map((r) => (
        <RequestCard key={r.id} request={r} canResolve={canResolve} />
      ))}
    </Screen>
  );
}

function AskView({ requests }: { readonly requests: readonly HelperRequest[] }) {
  const { t } = useT('tasks');
  const role = useCurrentMember()?.role ?? 'viewer';
  const toast = useToast();
  const [kind, setKind] = useState<RequestKind | null>(null);
  return (
    <Screen testID="requests-screen" title={t('common:tabs.ask')} subtitle={t('ask.subtitle')}>
      <Stack.Screen options={HIDE_HEADER} />
      <View style={styles.tiles}>
        {REQUEST_KINDS.map((k) => (
          <JourneyTarget key={k} id={`tasks.ask.tile.${k}`} radius={radius.lg} style={styles.tileWrap}>
            <AskTile icon={REQUEST_LOOK[k].icon} tone={REQUEST_LOOK[k].tone} label={t(`requests.kinds.${k}`)} onPress={() => setKind(k)} testID={`kind-${k}`} />
          </JourneyTarget>
        ))}
        {can(role, 'rest.propose') ? (
          <JourneyTarget id="tasks.ask.tile.rest" radius={radius.lg} style={styles.tileWrap}>
            <AskTile icon="swap" tone="success" label={t('ask.swapRest')} onPress={() => router.push('/rest/propose' as never)} testID="kind-rest" />
          </JourneyTarget>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('requests.mine')} icon="clock" />
        {requests.length === 0 ? (
          <Card padded={false}>
            <EmptyState icon="send" tone="teal" message={t('requests.empty')} />
          </Card>
        ) : (
          <ListGroup>
            {requests.map((r) => (
              <ListRow
                key={r.id}
                icon={REQUEST_LOOK[r.kind].icon}
                tone={REQUEST_LOOK[r.kind].tone}
                title={r.text}
                subtitle={[r.amountCents !== undefined ? formatSGD(r.amountCents) : t(`requests.kinds.${r.kind}`), when(r.createdAt, t)].join(' · ')}
                right={<RequestPill status={r.status} />}
                testID={`request-${r.id}`}
              />
            ))}
          </ListGroup>
        )}
      </View>

      {kind ? (
        <Sheet visible onClose={() => setKind(null)} title={t(`requests.kinds.${kind}`)} icon={REQUEST_LOOK[kind].icon} tone={REQUEST_LOOK[kind].tone} testID="request-sheet">
          <NewRequestForm
            key={kind}
            kind={kind}
            onSent={() => {
              setKind(null);
              toast.show({ message: t('respond.sent'), icon: 'check-circle' });
            }}
          />
        </Sheet>
      ) : null}
    </Screen>
  );
}

function AskTile({ icon, tone, label, onPress, testID }: {
  readonly icon: IconName;
  readonly tone: Tone;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.tile, pressed && styles.pressed]} testID={testID}>
      <IconTile name={icon} tone={tone} size="lg" />
      <AppText variant="headline" numberOfLines={2}>{label}</AppText>
    </Pressable>
  );
}

function NewRequestForm({ kind, onSent }: { readonly kind: RequestKind; readonly onSent: () => void }) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const send = () => {
    if (!me) return;
    const amountCents = kind === 'needMoney' ? parseAmountCents(amount) ?? undefined : undefined;
    const res = useTasks.getState().addRequest(me.id, { kind, text, lang: me.language, amountCents });
    if (res.ok) onSent();
    else setError(res.error);
  };
  return (
    <View style={styles.form}>
      <TextField label={t(`requests.prompts.${kind}`)} value={text} onChangeText={setText} multiline testID="request-text" />
      {kind === 'needMoney' ? <TextField label={t('requests.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" testID="request-amount" /> : null}
      {error ? <AppText variant="subhead" color={colors.danger} testID="request-error">{t(`errors.${error}`)}</AppText> : null}
      <JourneyTarget id="tasks.ask.send">
        <Button block size="lg" icon="send" label={t('requests.send')} onPress={send} testID="request-send" />
      </JourneyTarget>
    </View>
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
  const resolutions = availableResolutions(r);
  return (
    <Card testID={`request-${r.id}`} style={styles.card}>
      <View style={styles.cardHead}>
        <IconTile name={REQUEST_LOOK[r.kind].icon} tone={REQUEST_LOOK[r.kind].tone} />
        <View style={styles.flex}>
          <TranslatedText text={r.text} lang={r.lang} variant="headline" />
          <AppText variant="subhead" muted>
            {[t(`requests.kinds.${r.kind}`), r.amountCents !== undefined ? formatSGD(r.amountCents) : '', memberName(members, r.createdBy), when(r.createdAt, t)]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        </View>
        <RequestPill status={r.status} />
      </View>
      {r.resolutions.length > 0 ? (
        <AppText variant="caption" muted>{r.resolutions.map((x) => t(`requests.resolved.${x.kind}`)).join(' · ')}</AppText>
      ) : null}
      {error ? <AppText variant="subhead" color={colors.danger} testID={`request-error-${r.id}`}>{t(`errors.${error}`)}</AppText> : null}
      {canResolve && r.status !== 'done' ? (
        <View style={styles.actions}>
          {resolutions.map((k, i) => (
            <Button key={k} size="sm" kind={i === 0 ? 'primary' : 'secondary'} label={t(`requests.to.${k}`)} onPress={() => resolve(k)} testID={`resolve-${r.id}-${k}`} />
          ))}
          {canAdvance(r.status, 'approved') ? (
            <Button size="sm" kind="secondary" icon="check" label={t('requests.approve')} onPress={() => advance('approved')} testID={`approve-${r.id}`} />
          ) : null}
          <Button size="sm" kind="ghost" icon="check-circle" label={t('requests.markDone')} onPress={() => advance('done')} testID={`done-${r.id}`} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tileWrap: { flexBasis: '46%', flexGrow: 1 },
  tile: {
    minHeight: 128, padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, justifyContent: 'space-between',
    ...elevation[1],
  },
  pressed: { opacity: 0.75 },
  section: { gap: spacing.sm },
  form: { gap: spacing.lg },
  card: { gap: spacing.md },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flex: 1 },
});
