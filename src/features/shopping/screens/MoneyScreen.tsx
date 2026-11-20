import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { now, toDateKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { ttsTag, type LanguageCode } from '@/core/i18n/languages';
import { JourneyTarget } from '@/core/journey';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, radius, ramp, semantic, spacing } from '@/core/theme/tokens';
import { useTranslatedText } from '@/core/translate/use-translated-text';
import {
  AppText, Avatar, Button, Card, EmptyState, formatMoney, Icon, IconTile, ListGroup, ListRow, Screen, SectionHeader, Sheet,
  StatusPill, TextField, TranslatedText, useToast, WalletHero,
} from '@/core/ui';
import {
  monthKeyOf, monthlySummary, parseAmountToCents, pendingSpends, runningBalance, shiftMonth, walletBalance,
  type LedgerRow, type Spend, type SpendStatus,
} from '../domain/petty-cash';
import type { LangText } from '../domain/items';
import { GroceryName } from '../components/GroceryName';
import { SpendSheet, validAmount } from '../components/SpendSheet';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';

/** Stored times are UTC ISO strings; show the reader's local calendar day (same rule as monthKeyOf). */
const localDay = (iso: string) => toDateKey(new Date(iso));

export function formatMonth(monthKey: string, lang: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat(ttsTag(lang as LanguageCode), { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  } catch {
    return monthKey;
  }
}

type Form = 'spend' | 'request' | 'topUp' | null;

/** E1–E3 — petty-cash wallet: balance hero, approvals with receipts, top-up requests, monthly summary, history. */
export function MoneyScreen() {
  const { t } = useT('shopping');
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const role = useCurrentRole();
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const toast = useToast();
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const [form, setForm] = useState<Form>(tripId ? 'spend' : null);
  const balance = walletBalance(topUps, spends);
  const canSpend = can(role, 'pettyCash.spend');
  const canTopUp = can(role, 'pettyCash.topUp');
  const canApprove = can(role, 'pettyCash.approve');
  const readOnly = !canTopUp && !canSpend && !canApprove;
  const holder = members.find((m) => m.role === 'helper');
  const month = formatMonth(monthKeyOf(now().toISOString()), me?.language ?? 'en');
  const pendingCount = pendingSpends(spends).length;

  const actions = (
    <>
      {canSpend ? <Button kind="white" icon="receipt" label={t('money.spend')} onPress={() => setForm('spend')} testID="open-spend" /> : null}
      {canSpend ? <Button kind="glass" icon="coins" label={t('money.requestTopUp')} onPress={() => setForm('request')} testID="open-request" /> : null}
      {canTopUp ? (
        <JourneyTarget id="shopping.money.topUp" radius={16}>
          <Button kind="white" icon="plus" label={t('money.topUp')} onPress={() => setForm('topUp')} testID="open-topup" />
        </JourneyTarget>
      ) : null}
    </>
  );

  return (
    <Screen back title={t('money.title')} testID="money-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <WalletHero
        label={holder ? t('money.inWallet', { name: holder.displayName }) : t('money.balance')}
        balanceCents={balance}
        caption={pendingCount > 0 ? t('money.heroPending', { count: pendingCount, month }) : month}
        actions={readOnly ? undefined : actions}
        testID="wallet-balance"
      />
      {readOnly ? (
        <View style={styles.notice}>
          <Icon name="lock" size={20} color={ramp.sand[700]} />
          <AppText variant="subhead" color={ramp.sand[800]} style={styles.flex}>{t('money.readOnly')}</AppText>
        </View>
      ) : null}
      {canTopUp ? <TopUpRequests /> : null}
      <Approvals canApprove={canApprove} />
      <MonthlySummaryCard />
      <History />

      {form === 'spend' ? (
        <SpendSheet visible tripId={tripId} onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            toast.show({ message: t('money.savedPending'), icon: 'receipt' });
          }} />
      ) : null}
      {form === 'request' ? <RequestTopUpSheet onDone={() => setForm(null)} /> : null}
      {form === 'topUp' ? <TopUpSheet onDone={() => setForm(null)} /> : null}
    </Screen>
  );
}

function RequestTopUpSheet({ onDone }: { onDone: () => void }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const toast = useToast();
  const requestTopUp = useWallet((s) => s.requestTopUp);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const send = () => {
    const cents = parseAmountToCents(amount);
    if (!validAmount(cents)) return setError(t('money.invalidAmount'));
    if (!reason.trim()) return setError(t('money.noteRequired'));
    const id = requestTopUp({ amountCents: cents, reason: reason.trim(), lang: me?.language ?? 'en', requestedBy: me?.id ?? '' });
    if (!id) return setError(t('money.requestFailed'));
    toast.show({ message: t('money.requestSent'), icon: 'send' });
    onDone();
  };
  return (
    <Sheet visible onClose={onDone} title={t('money.requestTopUp')} icon="coins" tone="amber" testID="request-form"
      footer={<Button block size="lg" icon="send" label={t('money.requestSave')} onPress={send} testID="send-request" />}>
      <TextField label={t('money.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" testID="request-amount" />
      <TextField label={t('money.requestReason')} value={reason} onChangeText={setReason} error={error} testID="request-reason" />
    </Sheet>
  );
}

function TopUpSheet({ onDone }: { onDone: () => void }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const toast = useToast();
  const topUp = useWallet((s) => s.topUp);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  const save = () => {
    const cents = parseAmountToCents(amount);
    if (!validAmount(cents)) return setError(t('money.invalidAmount'));
    const reason = note.trim() ? { text: note.trim(), lang: me?.language ?? 'en' } : undefined;
    if (!topUp(cents, reason, me?.id ?? '')) return setError(t('money.invalidAmount'));
    toast.show({ message: t('money.toppedUpToast', { amount: formatMoney(cents) }), icon: 'coins' });
    onDone();
  };
  return (
    <Sheet visible onClose={onDone} title={t('money.topUp')} icon="coins" tone="teal" testID="topup-form"
      footer={<Button block size="lg" icon="plus" label={t('money.topUpSave')} onPress={save} testID="save-topup" />}>
      <TextField label={t('money.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={error} testID="topup-amount" />
      <TextField label={t('money.topUpNote')} value={note} onChangeText={setNote} testID="topup-note" />
    </Sheet>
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
    <View style={styles.section} testID="topup-requests">
      {requests.map((r) => {
        const who = members.find((m) => m.id === r.requestedBy);
        return (
          <Card key={r.id} style={styles.request}>
            <View style={styles.requestTop}>
              {who ? <Avatar name={who.displayName} role={who.role} size={36} /> : <IconTile name="coins" tone="coral" size="sm" />}
              <View style={styles.flex}>
                <AppText variant="headline">{t('money.requestedBy', { name: memberName(members, r.requestedBy), amount: formatMoney(r.amountCents) })}</AppText>
                {r.reason ? <TranslatedText text={r.reason.text} lang={r.reason.lang} variant="subhead" muted /> : null}
              </View>
            </View>
            <View style={styles.acts}>
              <Button size="sm" kind="ghost" label={t('money.decline')} onPress={() => decline(r.id, me?.id ?? '')} testID={`decline-${r.id}`} />
              <Button size="sm" icon="plus" label={t('money.fulfil')} onPress={() => fulfil(r.id, me?.id ?? '')} testID={`fulfil-${r.id}`} />
            </View>
          </Card>
        );
      })}
    </View>
  );
}

function Receipt({ spend }: { spend: Spend }) {
  const { t } = useT('shopping');
  if (!spend.receiptUri) return <IconTile name="receipt" tone="sand" size="sm" />;
  return <Image source={{ uri: spend.receiptUri }} style={styles.receipt} accessibilityLabel={t('money.receiptOf', { note: spend.note.text })} />;
}

function SpendDetails({ spend }: { spend: Spend }) {
  const { t } = useT('shopping');
  const members = useSession((s) => s.members);
  const trip = useShopping((s) => s.trips.find((x) => x.id === spend.tripId));
  return (
    <View style={styles.spend}>
      <Receipt spend={spend} />
      <View style={styles.flex}>
        <View style={styles.between}>
          <View style={styles.flex}>
            <TranslatedText text={spend.note.text} lang={spend.note.lang} variant="headline" />
          </View>
          <AppText variant="headline" weight="bold" tabular>{formatMoney(-spend.amountCents)}</AppText>
        </View>
        <AppText variant="subhead" muted>
          {memberName(members, spend.spentBy)} · {localDay(spend.at)}
          {trip?.shop ? ` · ${t(`shops.${trip.shop}`)}` : ''}
        </AppText>
        {trip ? (
          <View style={styles.names}>
            {trip.itemNames.map((n, i) => <GroceryName key={`${i}-${n.text}`} name={n} variant="caption" muted />)}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Approvals({ canApprove }: { canApprove: boolean }) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const toast = useToast();
  const spends = useWallet((s) => s.spends);
  const review = useWallet((s) => s.reviewSpend);
  const pending = useMemo(() => [...pendingSpends(spends)].sort((a, b) => b.at.localeCompare(a.at)), [spends]);
  const approve = (s: Spend) => {
    if (review(s.id, 'approved', me?.id ?? '')) toast.show({ message: t('money.approvedToast', { amount: formatMoney(s.amountCents) }), icon: 'check-circle' });
  };
  return (
    <View style={styles.section} testID="approvals">
      <SectionHeader icon="clock" title={canApprove ? t('money.toApprove') : t('money.approvals')} count={pending.length} />
      {pending.length === 0 ? (
        <Card><AppText variant="subhead" muted>{t('money.noPending')}</AppText></Card>
      ) : (
        <ListGroup>
          {pending.map((s, idx) => (
            <View key={s.id} style={styles.pending}>
              <SpendDetails spend={s} />
              {canApprove ? (
                <View style={[styles.acts, styles.indent]}>
                  <Button size="sm" kind="ghost" label={t('money.reject')} onPress={() => review(s.id, 'rejected', me?.id ?? '')} testID={`reject-${s.id}`} />
                  <JourneyTarget id={idx === 0 ? 'shopping.money.approve' : `shopping.money.approve.${s.id}`} radius={12}>
                    <Button size="sm" icon="check" label={t('money.approve')} onPress={() => approve(s)} testID={`approve-${s.id}`} />
                  </JourneyTarget>
                </View>
              ) : (
                <View style={styles.indent}><StatusPill tone="warning" icon="clock" label={t('money.status.pending')} /></View>
              )}
            </View>
          ))}
        </ListGroup>
      )}
    </View>
  );
}

function MonthlySummaryCard() {
  const { t } = useT('shopping');
  const lang = useCurrentMember()?.language ?? 'en';
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const [month, setMonth] = useState(() => monthKeyOf(now().toISOString()));
  const sum = useMemo(() => monthlySummary(topUps, spends, month), [topUps, spends, month]);
  const line = (label: string, cents: number, testID?: string, strong?: boolean) => (
    <View style={styles.line}>
      <AppText variant={strong ? 'headline' : 'body'} style={styles.flex}>{label}</AppText>
      <AppText variant={strong ? 'headline' : 'body'} weight={strong ? 'bold' : 'semibold'} tabular testID={testID}>{formatMoney(cents)}</AppText>
    </View>
  );
  const nav = (dir: -1 | 1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(dir < 0 ? 'money.prevMonth' : 'money.nextMonth')}
      onPress={() => setMonth(shiftMonth(month, dir))}
      hitSlop={4}
      style={styles.monthBtn}
      testID={dir < 0 ? 'prev-month' : 'next-month'}
    >
      <Icon name={dir < 0 ? 'chev-l' : 'chev-r'} size={20} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={styles.section} testID="monthly-summary">
      <SectionHeader icon="calendar" title={t('money.summary')} />
      <Card>
        <View style={styles.monthRow}>
          {nav(-1)}
          <AppText variant="headline" style={styles.monthLabel} testID="summary-month">{formatMonth(month, lang)}</AppText>
          {nav(1)}
        </View>
        {line(t('money.opening'), sum.openingCents)}
        {line(t('money.toppedUp'), sum.toppedUpCents)}
        {line(`${t('money.spent')} (${t('money.spendCount', { count: sum.spendCount })})`, sum.spentCents, 'summary-spent')}
        <View style={styles.breakdown}>
          <StatusPill tone="success" label={`${t('money.approved')} ${formatMoney(sum.approvedCents)}`} />
          <StatusPill tone="warning" label={`${t('money.pending')} ${formatMoney(sum.pendingCents)}`} />
          {sum.rejectedCents > 0 ? <StatusPill tone="danger" label={`${t('money.rejected')} ${formatMoney(sum.rejectedCents)}`} /> : null}
        </View>
        <View style={styles.rule} />
        {line(t('money.closing'), sum.closingCents, 'summary-closing', true)}
      </Card>
    </View>
  );
}

function History() {
  const { t } = useT('shopping');
  const members = useSession((s) => s.members);
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const rows = useMemo(() => runningBalance(topUps, spends).reverse().slice(0, 30), [topUps, spends]);
  return (
    <View style={styles.section} testID="history">
      <SectionHeader icon="list" title={t('money.history')} />
      {rows.length === 0 ? (
        <Card><EmptyState icon="coins" tone="teal" message={t('money.noHistory')} /></Card>
      ) : (
        <ListGroup>
          {rows.map((r) => {
            const top = r.kind === 'topUp' ? topUps.find((x) => x.id === r.id) : undefined;
            const sp = r.kind === 'spend' ? spends.find((x) => x.id === r.id) : undefined;
            const who = top ? t('money.topUpBy', { name: memberName(members, top.completedBy) }) : memberName(members, sp?.spentBy);
            return <HistoryRow key={r.id} row={r} who={who} note={sp?.note} status={sp?.status} />;
          })}
        </ListGroup>
      )}
    </View>
  );
}

function HistoryRow({ row, who, note, status }: { row: LedgerRow; who: string; note?: LangText; status?: SpendStatus }) {
  const { t } = useT('shopping');
  const translated = useTranslatedText(note?.text ?? '', note?.lang).display;
  const up = row.deltaCents > 0;
  return (
    <ListRow
      leading={<IconTile name={up ? 'coins' : 'receipt'} tone={up ? 'success' : 'sand'} size="sm" />}
      title={note ? `${who} · ${translated}` : who}
      subtitle={[localDay(row.at), status ? t(`money.status.${status}`) : undefined, t('money.balanceAfter', { amount: formatMoney(row.balanceCents) })].filter(Boolean).join(' · ')}
      right={
        <AppText variant="callout" weight="bold" tabular color={up ? semantic.success.text : colors.text}>
          {up ? '+' : ''}{formatMoney(row.deltaCents)}
        </AppText>
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  section: { gap: spacing.sm },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: 16, backgroundColor: ramp.sand[100] },
  request: { backgroundColor: ramp.coral[50], borderWidth: 1, borderColor: ramp.coral[100] },
  requestTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  acts: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', flexWrap: 'wrap' },
  indent: { marginLeft: 52, justifyContent: 'flex-start', flexDirection: 'row' },
  pending: { padding: 14, gap: spacing.md },
  spend: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  between: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  names: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  receipt: { width: 40, height: 48, borderRadius: radius.xs },
  monthRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  monthLabel: { flex: 1, textAlign: 'center' },
  monthBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: ramp.teal[50] },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  breakdown: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border, marginVertical: spacing.xs },
});
