import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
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
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);

  // One job at a time: a second tap while export/delete is running is ignored.
  const runExclusive = async (job: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await job();
    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const runExport = () =>
    runExclusive(async () => {
      const json = await exportMyData(me);
      setExported(json);
      setCopied(false);
    });

  const runDelete = () =>
    runExclusive(async () => {
      if (!me) return;
      await deleteMyAccount(me);
      setStage('idle');
      router.replace('/household/sign-in' as never);
    });

  return (
    <Screen back title={t('privacy.title')} testID="privacy-screen">
      <NavTitle title={t('privacy.title')} />
      <AppText muted>{t('privacy.intro')}</AppText>
      {failed ? (
        <Card tone="danger" testID="privacy-error">
          <AppText color={colors.danger} accessibilityRole="alert">{t('errors.generic')}</AppText>
        </Card>
      ) : null}

      <SectionHeader title={t('privacy.export')} />
      <Card style={styles.card}>
        <AppText variant="subhead" muted>{t('privacy.exportHint')}</AppText>
        <Button testID="privacy-export" block icon="package" label={t('privacy.export')} loading={busy} onPress={() => void runExport()} />
        {exported ? (
          <>
            <AppText testID="privacy-export-ready">{t('privacy.ready', { size: Math.max(1, Math.round(exported.length / 1024)) })}</AppText>
            <Button testID="privacy-share" kind="secondary" icon="send" label={t('privacy.share')} onPress={() => void shareText(exported, t('privacy.export'))} />
            <Button
              testID="privacy-copy"
              kind="secondary"
              icon="list"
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
          <Card tone={stage === 'idle' ? 'default' : 'danger'} style={styles.card}>
            <AppText variant="subhead" muted>{t('privacy.deleteHint')}</AppText>
            {stage === 'idle' ? (
              <Button testID="privacy-delete" kind="dangerSoft" icon="trash" label={t('privacy.delete')} onPress={() => setStage('warned')} />
            ) : (
              <>
                <AppText bold testID="privacy-delete-warning">
                  {me.role === 'owner' ? t('privacy.deleteOwnerWarn') : t('privacy.deleteWarn')}
                </AppText>
                {stage === 'warned' ? (
                  <Button testID="privacy-delete-continue" kind="danger" label={t('privacy.continue')} onPress={() => setStage('final')} />
                ) : (
                  <Button testID="privacy-delete-final" kind="danger" icon="alert" label={t('privacy.deleteFinal')} loading={busy} onPress={() => void runDelete()} />
                )}
                <Button testID="privacy-delete-cancel" kind="ghost" label={t('privacy.cancel')} disabled={busy} onPress={() => setStage('idle')} />
              </>
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.md } });
