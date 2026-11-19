import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, ListRow, Screen } from '@/core/ui';
import { exportLeaveHistory } from '@/features/settings/services';
import { NavTitle } from '../components/NavTitle';
import { shareText } from '../share';

export function MemberScreen() {
  const { t } = useT('household');
  const { id } = useLocalSearchParams<{ id: string }>();
  const member = useSession((s) => s.members.find((m) => m.id === id));
  const removeMember = useSession((s) => s.removeMember);
  const me = useCurrentMember();
  const role = useCurrentRole();
  const [confirming, setConfirming] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);

  if (!member) {
    return (
      <Screen title={t('member.title')}>
        <NavTitle title={t('member.title')} />
        <EmptyState icon="👤" message={t('member.notFound')} />
      </Screen>
    );
  }

  const isMe = member.id === me?.id;
  const canRemove = can(role, 'members.remove') && member.role !== 'owner' && !isMe;
  // O4: the employer exports it when she leaves; she can also take it herself.
  const canExportLeave = member.role === 'helper' && (can(role, 'rest.approve') || isMe);
  const language = LANGUAGES.find((l) => l.code === member.language)?.nativeName ?? member.language;

  const exportLeave = async () => {
    if (exporting) return;
    setExporting(true);
    setExportFailed(false);
    try {
      await shareText(await exportLeaveHistory(member), t('member.exportLeave'));
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen title={`${member.avatarEmoji} ${member.displayName}`} subtitle={isMe ? t('member.you') : undefined} testID="member-screen">
      <NavTitle title={t('member.title')} />
      <Card>
        <ListRow icon="🏷️" title={t('member.role')} subtitle={t(`roles.${member.role}`)} />
        <ListRow icon="🌏" title={t('member.language')} subtitle={language} />
        {member.phone ? <ListRow icon="📞" title={t('member.phone')} subtitle={member.phone} /> : null}
      </Card>
      {canExportLeave ? (
        <Card>
          <AppText muted>{t('member.exportLeaveHint')}</AppText>
          <Button testID="member-export-leave" icon="📤" label={t('member.exportLeave')} loading={exporting} onPress={() => void exportLeave()} />
          {exportFailed ? <AppText color={colors.danger} accessibilityRole="alert">{t('member.exportFailed')}</AppText> : null}
        </Card>
      ) : null}
      {canRemove ? (
        <Button
          testID="member-remove"
          kind="danger"
          label={confirming ? t('member.removeConfirm') : t('member.remove')}
          onPress={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            removeMember(member.id);
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
