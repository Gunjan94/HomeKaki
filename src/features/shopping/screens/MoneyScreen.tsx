import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { now, toDateKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, radius } from '@/core/theme/tokens';
import { useTranslatedText } from '@/core/translate/use-translated-text';
import { AppText, Button, Card, Chip, EmptyState, ListRow, Pill, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { SHOP_ICONS } from '../domain/categories';
import {
  formatSGD, MAX_AMOUNT_CENTS, monthKeyOf, monthlySummary, parseAmountToCents, pendingSpends, runningBalance, shiftMonth, walletBalance,
  type LedgerRow, type Spend, type SpendStatus,
} from '../domain/petty-cash';
import type { LangText } from '../domain/items';
import { GroceryName } from '../components/GroceryName';
import { PhotoField } from '../components/PhotoField';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';

/** Stored times are UTC ISO strings; show the reader's local calendar day (same rule as monthKeyOf). */
const localDay = (iso: string) => toDateKey(new Date(iso));
const validAmount = (cents: number | null): cents is number => cents !== null && cents > 0 && cents <= MAX_AMOUNT_CENTS;

const STATUS_TONE: Record<SpendStatus, 'warning' | 'success' | 'danger'> = { pending: 'warning', approved: 'success', rejected: 'danger' };

/** E1–E3 — petty-cash wallet: balance, top-ups, spends with receipts, approvals, monthly summary. */
export function MoneyScreen() {
  const { t } = useT('shopping');
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const role = useCurrentRole();
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const balance = walletBalance(topUps, spends);
  const readOnly = !can(role, 'pettyCash.topUp') && !can(role, 'pettyCash.spend') && !can(role, 'pettyCash.approve');

  return (
    <Screen testID="money-screen">
      <Stack.Screen options={{ title: t('money.title') }} />
      <Card tone={balance < 0 ? 'danger' : 'success'}>
        <AppText variant="caption" muted>{t('money.balance')}</AppText>
        <AppText variant="display" testID="wallet-balance">{formatSGD(balance)}</AppText>
      </Card>
      {readOnly ? <AppText muted>{t('money.readOnly')}</AppText> : null}
      {can(role, 'pettyCash.spend') ? <SpendForm initialTripId={tripId} /> : null}
      {can(role, 'pettyCash.spend') ? <RequestTopUpForm /> : null}
      {can(role, 'pettyCash.topUp') ? <TopUpRequests /> : null}
      {can(role, 'pettyCash.topUp') ? <TopUpForm /> : null}
      <Approvals canApprove={can(role, 'pettyCash.approve')} />
      <MonthlySummaryCard />
      <History />
    </Screen>
  );
}

function useAmount() {
  const [text, setText] = useState('');
  const cents = parseAmountToCents(text);
  return { text, setText, cents };
}

function SpendForm({ initialTripId }: { initialTripId?: string }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const trips = useShopping((s) => s.trips);
  const recordSpend = useWallet((s) => s.recordSpend);
  const amount = useAmount();
  const [note, setNote] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | undefined>();
  const [tripId, setTripId] = useState<string | undefined>(initialTripId);
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    if (!validAmount(amount.cents)) return setError(t('money.invalidAmount'));
    if (!note.trim()) return setError(t('money.noteRequired'));
    const id = recordSpend({ amountCents: amount.cents, note: { text: note.trim(), lang: me?.language ?? 'en' }, receiptUri, tripId }, me?.id ?? '');
    if (!id) return setError(t('money.invalidAmount'));
    amount.setText('');
    setNote('');
    setReceiptUri(undefined);
    setTripId(undefined);
    setError(undefined);
  };

  return (
    <Card testID="spend-form">
      <SectionHeader title={`🧾 ${t('money.spend')}`} />
      <TextField label={t('money.amount')} value={amount.text} onChangeText={amount.setText} keyboardType="decimal-pad" placeholder="12.50" testID="spend-amount" />
      <TextField label={t('money.spendNote')} value={note} onChangeText={setNote} error={error} testID="spend-note" />
      <PhotoField label={t('money.receipt')} uri={receiptUri} onChange={setReceiptUri} testID="receipt" />
      <AppText variant="caption" muted>{t('money.linkTrip')}</AppText>
      <Row wrap>
        <Chip label={t('money.noTrip')} selected={!tripId} onPress={() => setTripId(undefined)} />
        {trips.slice(0, 5).map((trip) => (
          <Chip key={trip.id} testID={`trip-${trip.id}`} selected={tripId === trip.id} onPress={() => setTripId(trip.id)}
            icon={trip.shop ? SHOP_ICONS[trip.shop] : '🛒'}
            label={t('money.trip', { shop: trip.shop ? t(`shops.${trip.shop}`) : t('allShops'), date: localDay(trip.at).slice(5) })} />
        ))}
      </Row>
      <Button label={t('money.spendSave')} icon="💾" onPress={save} testID="save-spend" />
    </Card>
  );
}

function RequestTopUpForm() {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const requestTopUp = useWallet((s) => s.requestTopUp);
  const amount = useAmount();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const send = () => {
    if (!validAmount(amount.cents)) return setError(t('money.invalidAmount'));
    if (!reason.trim()) return setError(t('money.noteRequired'));
    const id = requestTopUp({ amountCents: amount.cents, reason: reason.trim(), lang: me?.language ?? 'en', requestedBy: me?.id ?? '' });
    if (!id) return setError(t('money.requestFailed'));
    amount.setText('');
    setReason('');
    setError(undefined);
  };
  return (
    <Card testID="request-form">
      <SectionHeader title={`🙋 ${t('money.requestTopUp')}`} />
      <TextField label={t('money.amount')} value={amount.text} onChangeText={amount.setText} keyboardType="decimal-pad" testID="request-amount" />
      <TextField label={t('money.requestReason')} value={reason} onChangeText={setReason} error={error} testID="request-reason" />
      <Button kind="secondary" label={t('money.requestSave')} onPress={send} testID="send-request" />
    </Card>
  );
}

function TopUpForm() {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const topUp = useWallet((s) => s.topUp);
  const amount = useAmount();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  const save = () => {
    if (!validAmount(amount.cents)) return setError(t('money.invalidAmount'));
    const reason = note.trim() ? { text: note.trim(), lang: me?.language ?? 'en' } : undefined;
    if (!topUp(amount.cents, reason, me?.id ?? '')) return setError(t('money.invalidAmount'));
    amount.setText('');
    setNote('');
    setError(undefined);
  };
  return (
    <Card testID="topup-form">
      <SectionHeader title={`💵 ${t('money.topUp')}`} />
      <TextField label={t('money.amount')} value={amount.text} onChangeText={amount.setText} keyboardType="decimal-pad" error={error} testID="topup-amount" />
      <TextField label={t('money.topUpNote')} value={note} onChangeText={setNote} testID="topup-note" />
      <Button label={t('money.topUpSave')} icon="➕" onPress={save} testID="save-topup" />
    </Card>
  );
}

function TopUpRequests() {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const topUps = useWallet((s) => s.topUps);
  const fulfil = useWallet((s) => s.fulfilRequest);
  const decline = useWallet((s) => s.declineRequest);
  const requests = topUps.filter((x) => x.status === 'requested');
  if (requests.length === 0) return null;
  return (
    <Card tone="warning" testID="topup-requests">
      <SectionHeader title={t('money.requests')} />
      {requests.map((r) => (
        <View key={r.id} style={styles.block}>
          <AppText bold>{t('money.requestedBy', { name: memberName(members, r.requestedBy), amount: formatSGD(r.amountCents) })}</AppText>
          {r.reason ? <TranslatedText text={r.reason.text} lang={r.reason.lang} variant="body" /> : null}
          <Row>
            <Button compact kind="success" label={t('money.fulfil')} onPress={() => fulfil(r.id, me?.id ?? '')} testID={`fulfil-${r.id}`} />
            <Button compact kind="ghost" label={t('money.decline')} onPress={() => decline(r.id, me?.id ?? '')} testID={`decline-${r.id}`} />
          </Row>
        </View>
      ))}
    </Card>
  );
}

function SpendDetails({ spend }: { spend: Spend }) {
  const { t } = useT('shopping');
  const members = useSession((s) => s.members);
  const trip = useShopping((s) => s.trips.find((x) => x.id === spend.tripId));
  return (
    <View style={styles.block}>
      <Row>
        <AppText variant="bodyLarge" bold style={{ flex: 1 }}>{formatSGD(spend.amountCents)}</AppText>
        <Pill tone={STATUS_TONE[spend.status]} label={t(`money.status.${spend.status}`)} />
      </Row>
      <TranslatedText text={spend.note.text} lang={spend.note.lang} variant="body" />
      <AppText variant="caption" muted>
        {memberName(members, spend.spentBy)} · {localDay(spend.at)}
        {trip ? ` · ${trip.shop ? SHOP_ICONS[trip.shop] : '🛒'}` : ''}
      </AppText>
      {trip ? (
        <Row wrap>
          {trip.itemNames.map((n, i) => <GroceryName key={`${i}-${n.text}`} name={n} variant="caption" muted />)}
        </Row>
      ) : null}
      {spend.receiptUri ? (
        <Image source={{ uri: spend.receiptUri }} style={styles.receipt} accessibilityLabel={t('money.receiptOf', { note: spend.note.text })} />
      ) : null}
    </View>
  );
}

function Approvals({ canApprove }: { canApprove: boolean }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const spends = useWallet((s) => s.spends);
  const review = useWallet((s) => s.reviewSpend);
  const pending = pendingSpends(spends);
  return (
    <Card testID="approvals">
      <SectionHeader title={`⏳ ${t('money.approvals')}`} />
      {pending.length === 0 ? <AppText muted>{t('money.noPending')}</AppText> : null}
      {pending.map((s) => (
        <View key={s.id} style={styles.block}>
          <SpendDetails spend={s} />
          {canApprove ? (
            <Row>
              <Button compact kind="success" label={t('money.approve')} onPress={() => review(s.id, 'approved', me?.id ?? '')} testID={`approve-${s.id}`} />
              <Button compact kind="ghost" label={t('money.reject')} onPress={() => review(s.id, 'rejected', me?.id ?? '')} testID={`reject-${s.id}`} />
            </Row>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function MonthlySummaryCard() {
  const { t } = useT('shopping');
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const [month, setMonth] = useState(() => monthKeyOf(now().toISOString()));
  const sum = useMemo(() => monthlySummary(topUps, spends, month), [topUps, spends, month]);
  const line = (label: string, cents: number, testID?: string) => (
    <Row>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <AppText bold testID={testID}>{formatSGD(cents)}</AppText>
    </Row>
  );
  return (
    <Card testID="monthly-summary">
      <SectionHeader title={`📅 ${t('money.summary')}`} />
      <Row>
        <Button compact kind="ghost" icon="◀" label={t('money.prevMonth')} onPress={() => setMonth(shiftMonth(month, -1))} testID="prev-month" />
        <AppText variant="bodyLarge" bold style={{ flex: 1, textAlign: 'center' }} testID="summary-month">{month}</AppText>
        <Button compact kind="ghost" icon="▶" label={t('money.nextMonth')} onPress={() => setMonth(shiftMonth(month, 1))} testID="next-month" />
      </Row>
      {line(t('money.opening'), sum.openingCents)}
      {line(t('money.toppedUp'), sum.toppedUpCents)}
      {line(`${t('money.spent')} (${t('money.spendCount', { count: sum.spendCount })})`, sum.spentCents, 'summary-spent')}
      {line(`  ${t('money.approved')}`, sum.approvedCents)}
      {line(`  ${t('money.pending')}`, sum.pendingCents)}
      {line(`  ${t('money.rejected')}`, sum.rejectedCents)}
      {line(t('money.closing'), sum.closingCents, 'summary-closing')}
    </Card>
  );
}

function History() {
  const { t } = useT('shopping');
  const members = useSession((s) => s.members);
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const rows = useMemo(() => runningBalance(topUps, spends).reverse().slice(0, 30), [topUps, spends]);
  return (
    <Card testID="history">
      <SectionHeader title={`📒 ${t('money.history')}`} />
      {rows.length === 0 ? <EmptyState icon="💵" message={t('money.noHistory')} /> : null}
      {rows.map((r) => {
        const top = r.kind === 'topUp' ? topUps.find((x) => x.id === r.id) : undefined;
        const sp = r.kind === 'spend' ? spends.find((x) => x.id === r.id) : undefined;
        const who = top ? t('money.topUpBy', { name: memberName(members, top.completedBy) }) : memberName(members, sp?.spentBy);
        return <HistoryRow key={r.id} row={r} who={who} note={sp?.note} icon={top ? '💵' : '🧾'} />;
      })}
    </Card>
  );
}

function HistoryRow({ row, who, note, icon }: { row: LedgerRow; who: string; note?: LangText; icon: string }) {
  const { t } = useT('shopping');
  const translated = useTranslatedText(note?.text ?? '', note?.lang).display;
  return (
    <ListRow icon={icon} title={note ? `${who} · ${translated}` : who}
      subtitle={`${localDay(row.at)} · ${t('money.balanceAfter', { amount: formatSGD(row.balanceCents) })}`}
      right={<AppText bold color={row.deltaCents > 0 ? colors.success : colors.text}>{row.deltaCents > 0 ? '+' : ''}{formatSGD(row.deltaCents)}</AppText>} />
  );
}

const styles = StyleSheet.create({
  block: { gap: 6, paddingVertical: 6 },
  receipt: { width: 120, height: 160, borderRadius: radius.md },
});
