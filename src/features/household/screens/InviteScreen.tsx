import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Row, Screen, TextField, type IconName } from '@/core/ui';
import { NavTitle } from '../components/NavTitle';
import { QrCodeView } from '../components/QrCodeView';
import { formatCode, inviteDraftSchema, inviteLink, inviteMessage, INVITE_ROLES, type Invite, type InviteRole } from '../domain/invite';
import { copyText, shareOnWhatsApp, shareText } from '../share';
import { useHouseholdStore } from '../store';

const ROLE_ICON: Record<InviteRole, IconName> = { coEmployer: 'user', family: 'users', helper: 'heart', viewer: 'smile' };

/** A4 — invite by code, link, QR or WhatsApp with a role picker. */
export function InviteScreen() {
  const { t } = useT('household');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const household = useSession((s) => s.household);
  const createInvite = useHouseholdStore((s) => s.createInvite);
  const [inviteRole, setInviteRole] = useState<InviteRole>('helper');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [copied, setCopied] = useState(false);

  if (!can(role, 'members.invite') || !me || !household) {
    return (
      <Screen back title={t('invite.title')}>
        <NavTitle title={t('invite.title')} />
        <EmptyState icon="lock" tone="sand" message={t('invite.notAllowed')} />
      </Screen>
    );
  }

  const create = () => {
    const parsed = inviteDraftSchema.safeParse({ role: inviteRole, displayName: name });
    if (!parsed.success) {
      setError(t(`errors.${parsed.error.issues[0].message}`, { defaultValue: t('errors.generic') }));
      return;
    }
    setError(undefined);
    setCopied(false);
    setInvite(createInvite(parsed.data, me.id));
  };

  if (invite) {
    const message = inviteMessage(invite, t('invite.message', { household: household.name }), t('invite.code'));
    const link = inviteLink(invite.code);
    return (
      <Screen back title={t('invite.title')} subtitle={`${invite.displayName} · ${t(`common:roles.${invite.role}`)}`} testID="invite-result">
        <NavTitle title={t('invite.title')} />
        <Card style={styles.qr}>
          <QrCodeView value={link} label={t('invite.qrLabel')} />
          <AppText variant="subhead" muted style={styles.center}>{t('invite.scan')}</AppText>
          <AppText variant="caption" muted>{t('invite.code')}</AppText>
          <AppText variant="display" tabular testID="invite-code" selectable accessibilityLabel={invite.code.split('').join(' ')}>
            {formatCode(invite.code)}
          </AppText>
          <AppText variant="caption" muted selectable>{link}</AppText>
          <AppText variant="caption" muted>{t('invite.valid')}</AppText>
        </Card>
        <View style={styles.actions}>
          <Button testID="invite-whatsapp" block size="lg" icon="send" label={t('invite.whatsapp')} onPress={() => void shareOnWhatsApp(message)} />
          <Button testID="invite-share" block kind="secondary" icon="link" label={t('invite.share')} onPress={() => void shareText(message, t('invite.title'))} />
          <Button
            testID="invite-copy"
            kind="secondary"
            block
            icon={copied ? 'check' : 'list'}
            label={copied ? t('invite.copied') : t('invite.copy')}
            onPress={() => {
              void copyText(formatCode(invite.code));
              setCopied(true);
            }}
          />
          <Button kind="ghost" block icon="plus" label={t('invite.newInvite')} onPress={() => setInvite(null)} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen back title={t('invite.title')} testID="invite-screen"
      footer={<Button testID="invite-create" block size="lg" icon="send" label={t('invite.create')} onPress={create} />}>
      <NavTitle title={t('invite.title')} />
      <AppText variant="subhead" weight="semibold" muted>{t('invite.role')}</AppText>
      <Row wrap>
        {INVITE_ROLES.map((r) => (
          <Chip key={r} testID={`invite-role-${r}`} icon={ROLE_ICON[r]} label={t(`common:roles.${r}`)} selected={inviteRole === r} onPress={() => setInviteRole(r)} />
        ))}
      </Row>
      <AppText muted>{t(`invite.roleHint.${inviteRole}`)}</AppText>
      <TextField testID="invite-name" label={t('invite.name')} value={name} onChangeText={setName} error={error} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  qr: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  actions: { gap: spacing.sm },
});
