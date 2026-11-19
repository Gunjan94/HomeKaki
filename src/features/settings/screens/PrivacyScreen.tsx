import { router } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Button, Card, Screen, SectionHeader } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';
import { copyText, shareText } from '@/features/household/share';
import { deleteMyAccount, exportMyData } from '../services';

type DeleteStage = 'idle' | 'warned' | 'final';

/** O2 — PDPA: export my data, delete my account (confirmed twice). */
export function PrivacyScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const [exported, setExported] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [stage, setStage] = useState<DeleteStage>('idle');

  const runExport = async () => {
    const json = await exportMyData(me);
    setExported(json);
    setCopied(false);
  };

  const runDelete = async () => {
    if (!me) return;
    await deleteMyAccount(me);
    setStage('idle');
    router.replace('/household/sign-in' as never);
  };

  return (
    <Screen title={t('privacy.title')} testID="privacy-screen">
      <NavTitle title={t('privacy.title')} />
      <AppText muted>{t('privacy.intro')}</AppText>

      <SectionHeader title={t('privacy.export')} />
      <Card>
        <AppText variant="caption" muted>{t('privacy.exportHint')}</AppText>
        <Button testID="privacy-export" icon="📦" label={t('privacy.export')} onPress={() => void runExport()} />
        {exported ? (
          <>
            <AppText testID="privacy-export-ready">{t('privacy.ready', { size: Math.max(1, Math.round(exported.length / 1024)) })}</AppText>
            <Button testID="privacy-share" kind="secondary" icon="📤" label={t('privacy.share')} onPress={() => void shareText(exported, t('privacy.export'))} />
            <Button
              testID="privacy-copy"
              kind="secondary"
              icon="📋"
              label={copied ? t('privacy.copied') : t('privacy.copy')}
              onPress={() => {
                void copyText(exported);
                setCopied(true);
              }}
            />
          </>
        ) : null}
      </Card>

      {me ? (
        <>
          <SectionHeader title={t('privacy.delete')} />
          <Card tone={stage === 'idle' ? 'default' : 'danger'}>
            <AppText variant="caption" muted>{t('privacy.deleteHint')}</AppText>
            {stage === 'idle' ? (
              <Button testID="privacy-delete" kind="danger" icon="🗑️" label={t('privacy.delete')} onPress={() => setStage('warned')} />
            ) : (
              <>
                <AppText bold testID="privacy-delete-warning">
                  {me.role === 'owner' ? t('privacy.deleteOwnerWarn') : t('privacy.deleteWarn')}
                </AppText>
                {stage === 'warned' ? (
                  <Button testID="privacy-delete-continue" kind="danger" label={t('privacy.continue')} onPress={() => setStage('final')} />
                ) : (
                  <Button testID="privacy-delete-final" kind="danger" icon="⚠️" label={t('privacy.deleteFinal')} onPress={() => void runDelete()} />
                )}
                <Button testID="privacy-delete-cancel" kind="ghost" label={t('privacy.cancel')} onPress={() => setStage('idle')} />
              </>
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
