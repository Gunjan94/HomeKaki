import { Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { AppText, Button, Card, EmptyState, Pill, Row, Screen } from '@/core/ui';
import { canReviewFeedback, sortForReview, visibleFeedback, type TranslationFeedback } from '../domain/feedback';
import { useTranslationFeedback } from '../feedback/store';

const languageName = (code: string) => LANGUAGES.find((l) => l.code === code)?.nativeName ?? code;
const shortDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** J5 — employers review every "translation unclear" report; others see their own. */
export function FeedbackReviewScreen() {
  const { t } = useT('content');
  const me = useCurrentMember();
  const items = useTranslationFeedback((s) => s.items);
  const resolve = useTranslationFeedback((s) => s.resolve);
  const members = useSession((s) => s.members);
  if (!me) return null;
  const reviewer = canReviewFeedback(me.role);
  const list = sortForReview(visibleFeedback(items, me));
  const title = reviewer ? t('feedback.reviewTitle') : t('feedback.mineTitle');

  return (
    <Screen title={title} subtitle={reviewer ? t('feedback.reviewSubtitle') : undefined} testID="feedback-screen">
      <Stack.Screen options={{ title }} />
      {list.length === 0 ? <EmptyState icon="💬" message={t('feedback.empty')} /> : null}
      {list.map((f) => (
        <FeedbackCard key={f.id} f={f} reporter={memberName(members, f.reporterId)} onResolve={reviewer && f.status === 'open' ? () => resolve(f.id, me.id) : undefined} />
      ))}
    </Screen>
  );
}

function FeedbackCard({ f, reporter, onResolve }: { f: TranslationFeedback; reporter: string; onResolve?: () => void }) {
  const { t, i18n } = useT('content');
  const open = f.status === 'open';
  return (
    <Card tone={open ? 'default' : 'muted'} testID={`feedback-${f.id}`}>
      <Row>
        <Pill label={open ? t('feedback.statusOpen') : t('feedback.statusResolved')} tone={open ? 'warning' : 'success'} />
        <AppText variant="caption" muted>{`${t('feedback.from', { name: reporter })} · ${shortDate(f.createdAt, i18n.language)}`}</AppText>
      </Row>
      <AppText variant="caption" muted>{t('feedback.original', { language: languageName(f.sourceLang) })}</AppText>
      <AppText variant="bodyLarge">{f.originalText}</AppText>
      {f.shownText ? (
        <>
          <AppText variant="caption" muted>{t('feedback.shown', { language: languageName(f.readerLang) })}</AppText>
          <AppText>{f.shownText}</AppText>
        </>
      ) : null}
      {f.suggestion ? (
        <>
          <AppText variant="caption" muted>{t('feedback.suggestion')}</AppText>
          <AppText bold>{f.suggestion}</AppText>
        </>
      ) : null}
      {onResolve ? <Button label={t('feedback.resolve')} kind="success" icon="✓" onPress={onResolve} testID={`resolve-${f.id}`} /> : null}
    </Card>
  );
}
