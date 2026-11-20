import * as Clipboard from 'expo-clipboard';
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/core/i18n';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, minTouch, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Icon, IconTile, ListGroup, Screen, SectionHeader, TextField } from '@/core/ui';
import { FlaggableTranslatedText } from '@/features/content';
import { DialRow } from '../components/DialRow';
import { canManageEmergencyContacts } from '../domain/contacts';
import { buildEmergencyCard, cardToText } from '../domain/emergency-card';
import { formatPhone } from '../domain/phone';
import { useHelpStore } from '../store';

/** L2 — home address and household phone numbers, with a large "show the taxi driver" view. */
export function EmergencyCardScreen() {
  const { t } = useT('help');
  const role = useCurrentRole();
  const household = useSession((s) => s.household);
  const members = useSession((s) => s.members);
  const allContacts = useHelpStore((s) => s.contacts);
  const removeContact = useHelpStore((s) => s.removeContact);
  const [driverMode, setDriverMode] = useState(false);
  const [copied, setCopied] = useState(false);

  const extra = useMemo(
    () => allContacts.filter((c) => c.householdId === household?.id),
    [allContacts, household?.id],
  );
  const card = useMemo(() => buildEmergencyCard(household, members, extra), [household, members, extra]);
  const canEdit = canManageEmergencyContacts(role);
  const firstPhone = card.contacts[0];

  const copy = async () => {
    await Clipboard.setStringAsync(cardToText(card, { address: t('card.address'), contacts: t('card.contacts') }));
    setCopied(true);
  };

  return (
    <Screen back hideHelp title={t('card.title')} testID="emergency-card-screen">
      <Stack.Screen options={{ title: t('card.title'), headerShown: false }} />
      <Card style={styles.card}>
        <View style={styles.addressHead}>
          <IconTile name="pin" tone="coral" />
          <AppText variant="subhead" weight="semibold" color={ramp.sand[700]}>{t('card.address')}</AppText>
        </View>
        {card.address ? (
          <AppText variant="title" selectable testID="card-address">{card.address}</AppText>
        ) : (
          <AppText muted>{t('card.noAddress')}</AppText>
        )}
        {card.address ? (
          <Button testID="btn-driver" block size="lg" icon="pin" label={t('card.showDriver')} onPress={() => setDriverMode(true)} />
        ) : null}
        <Button testID="btn-copy" block kind="secondary" icon={copied ? 'check' : 'list'}
          label={copied ? t('card.copied') : t('card.copy')} onPress={() => void copy()} />
      </Card>

      <SectionHeader title={t('card.contacts')} />
      {card.contacts.length === 0 ? (
        <EmptyState icon="phone" tone="teal" message={t('card.noContacts')} />
      ) : (
        <ListGroup>
          {card.contacts.map((c) => {
            const custom = c.role ? undefined : extra.find((e) => e.id === c.id);
            return (
            <View key={c.id}>
              <DialRow testID={`contact-${c.id}`} icon={c.role ? 'user' : 'phone'} tone={c.role ? 'sand' : 'teal'} name={c.name} phone={c.phone}
                description={c.role ? t(`common:roles.${c.role}`) : undefined} />
              {custom?.note ? (
                <View style={styles.inset}>
                  <FlaggableTranslatedText testID={`contact-note-${c.id}`} text={custom.note} lang={custom.lang} context="help" muted />
                </View>
              ) : null}
              {canEdit && !c.role ? (
                <Button size="sm" kind="ghost" icon="trash" style={styles.inset} testID={`remove-${c.id}`} label={t('card.remove', { name: c.name })}
                  onPress={() => removeContact(role, c.id)} />
              ) : null}
            </View>
            );
          })}
        </ListGroup>
      )}

      {canEdit && household ? <AddContactForm householdId={household.id} /> : (
        <AppText variant="caption" muted>{t('card.employersOnly')}</AppText>
      )}

      <Modal visible={driverMode} animationType="slide" onRequestClose={() => setDriverMode(false)}>
        <SafeAreaView style={styles.driver} testID="driver-mode">
          <AppText variant="title" muted>{t('card.driverHeading')}</AppText>
          <AppText style={styles.driverAddress} selectable maxFontSizeMultiplier={1.5}>{card.address}</AppText>
          {firstPhone ? (
            <View style={styles.driverPhoneRow}>
              <Icon name="phone" size={30} color={colors.primaryDark} />
              <AppText style={styles.driverPhone}>{formatPhone(firstPhone.phone)}</AppText>
            </View>
          ) : null}
          <Pressable testID="btn-driver-close" accessibilityRole="button" accessibilityLabel={t('card.close')}
            onPress={() => setDriverMode(false)} style={styles.close}>
            <AppText variant="bodyLarge" bold color={colors.onPrimary}>{t('card.close')}</AppText>
          </Pressable>
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

function AddContactForm({ householdId }: { householdId: string }) {
  const { t } = useT('help');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const addContact = useHelpStore((s) => s.addContact);
  const [label, setLabel] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();

  const submit = () => {
    const r = addContact(role, householdId, { label, phone, note, lang: me?.language });
    if (!r.ok) {
      setError(t(`card.errors.${r.error}`));
      return;
    }
    setError(undefined);
    setLabel('');
    setPhone('');
    setNote('');
  };

  return (
    <Card testID="add-contact" style={styles.card}>
      <AppText variant="headline">{t('card.addTitle')}</AppText>
      <TextField testID="input-label" label={t('card.label')} value={label} onChangeText={setLabel} />
      <TextField testID="input-phone" label={t('card.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <TextField testID="input-note" label={t('card.note')} value={note} onChangeText={setNote} />
      {error ? <AppText color={colors.danger} testID="add-error">{error}</AppText> : null}
      <Button testID="btn-add" kind="secondary" block icon="plus" label={t('card.add')} onPress={submit} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  addressHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inset: { marginHorizontal: spacing.lg, marginBottom: spacing.sm },
  driverPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  driver: { flex: 1, backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.xl, justifyContent: 'center' },
  driverAddress: { fontSize: 40, lineHeight: 52, fontWeight: '800', color: colors.text },
  driverPhone: { fontSize: 30, lineHeight: 40, fontWeight: '700', color: colors.primaryDark },
  close: {
    minHeight: minTouch + 8, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },
});
