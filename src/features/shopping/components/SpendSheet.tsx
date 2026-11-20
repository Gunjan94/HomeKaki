import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { ttsTag, type LanguageCode } from '@/core/i18n/languages';
import { JourneyTarget } from '@/core/journey';
import { useCurrentMember } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, Sheet, TextField } from '@/core/ui';
import { MAX_AMOUNT_CENTS, parseAmountToCents } from '../domain/petty-cash';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';
import { PhotoField } from './PhotoField';

export const validAmount = (cents: number | null): cents is number => cents !== null && cents > 0 && cents <= MAX_AMOUNT_CENTS;

const shortDate = (iso: string, lang: LanguageCode) => new Intl.DateTimeFormat(ttsTag(lang), { day: 'numeric', month: 'short' }).format(new Date(iso));

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved: (spendId: string) => void;
  /** Trip just finished in store mode: linked and not changeable. */
  tripId?: string;
  lockTrip?: boolean;
  defaultNote?: string;
}

/** E2 — log a spend: amount, what for, receipt photo, optional link to a shopping trip. */
export function SpendSheet({ visible, onClose, onSaved, tripId: initialTripId, lockTrip, defaultNote = '' }: Props) {
  const { t } = useT('shopping');
  const me = useCurrentMember();
  const trips = useShopping((s) => s.trips);
  const recordSpend = useWallet((s) => s.recordSpend);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState(defaultNote);
  const [receiptUri, setReceiptUri] = useState<string | undefined>();
  const [tripId, setTripId] = useState<string | undefined>(initialTripId);
  const [error, setError] = useState<string | undefined>();
  const trip = trips.find((x) => x.id === tripId);

  const save = () => {
    const cents = parseAmountToCents(amount);
    if (!validAmount(cents)) return setError(t('money.invalidAmount'));
    if (!note.trim()) return setError(t('money.noteRequired'));
    const id = recordSpend({ amountCents: cents, note: { text: note.trim(), lang: me?.language ?? 'en' }, receiptUri, tripId }, me?.id ?? '');
    if (!id) return setError(t('money.invalidAmount'));
    setAmount('');
    setNote('');
    setReceiptUri(undefined);
    setTripId(undefined);
    setError(undefined);
    onSaved(id);
  };

  const tripLabel = (id: string) => {
    const x = trips.find((tr) => tr.id === id);
    if (!x) return '';
    return t('money.trip', { shop: x.shop ? t(`shops.${x.shop}`) : t('allShops'), date: shortDate(x.at, me?.language ?? 'en') });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('money.spend')}
      subtitle={trip ? tripLabel(trip.id) : undefined}
      icon="receipt"
      testID="spend-form"
      footer={
        <JourneyTarget id="shopping.spend.save" radius={16}>
          <Button block size="lg" icon="check" label={t('money.spendSave')} onPress={save} testID="save-spend" />
        </JourneyTarget>
      }
    >
      <TextField label={t('money.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="12.50" testID="spend-amount" />
      <TextField label={t('money.spendNote')} value={note} onChangeText={setNote} error={error} testID="spend-note" />
      <JourneyTarget id="shopping.spend.receipt" radius={12}>
        <PhotoField label={t('money.receipt')} uri={receiptUri} onChange={setReceiptUri} testID="receipt" />
      </JourneyTarget>
      {lockTrip && trip ? (
        <Chip icon="link" tone="teal" label={t('money.linkedTrip')} />
      ) : trips.length > 0 ? (
        <View style={styles.trips}>
          <AppText variant="subhead" weight="semibold" muted>{t('money.linkTrip')}</AppText>
          <View style={styles.wrap}>
            <Chip label={t('money.noTrip')} selected={!tripId} onPress={() => setTripId(undefined)} />
            {trips.slice(0, 4).map((x) => (
              <Chip key={x.id} icon="store" testID={`trip-${x.id}`} selected={tripId === x.id} onPress={() => setTripId(x.id)} label={tripLabel(x.id)} />
            ))}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  trips: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
