import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { isLanguageCode, LANGUAGES } from '@/core/i18n/languages';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, minTouch, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Icon, TextField } from '@/core/ui';
import type { FeedbackError } from '../domain/feedback';
import { useTranslationFeedback } from './store';

export interface TranslationFeedbackButtonProps {
  /** The original (untranslated) text. */
  text: string;
  /** Language of the original text. */
  lang?: string;
  /** The translation the reader actually saw, if any. */
  shownText?: string;
  /** Where the text appeared, e.g. "tasks" — helps the family find it. */
  context?: string;
  testID?: string;
}

const languageName = (code: string) => LANGUAGES.find((l) => l.code === code)?.nativeName ?? code;

/** J5 — "Translation unclear?" link + form. Hidden when the text is already in the reader's language. */
export function TranslationFeedbackButton({ text, lang, shownText, context, testID = 'flag-translation' }: TranslationFeedbackButtonProps) {
  const { t } = useT('content');
  const me = useCurrentMember();
  const submit = useTranslationFeedback((s) => s.submit);
  const [open, setOpen] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [error, setError] = useState<FeedbackError | null>(null);
  const [sent, setSent] = useState(false);

  if (!me || !lang || !isLanguageCode(lang) || lang === me.language) return null;
  if (sent) return <AppText variant="caption" color={colors.success} testID={`${testID}-thanks`}>{t('feedback.thanks')}</AppText>;

  const close = () => {
    setOpen(false);
    setError(null);
  };
  const send = () => {
    const r = submit({ originalText: text, sourceLang: lang, readerLang: me.language, reporterId: me.id, shownText, suggestion, context });
    if (r.ok) {
      setSent(true);
      setOpen(false);
    } else {
      setError(r.error);
    }
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('feedback.flag')}
        accessibilityHint={t('feedback.flagHint')}
        onPress={() => setOpen(true)}
        style={styles.link}
        testID={testID}
      >
        <View style={styles.linkRow}>
          <Icon name="flag" size={14} color={colors.info} />
          <AppText variant="caption" color={colors.info}>{t('feedback.flag')}</AppText>
        </View>
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <ScrollView contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
          <AppText variant="title" accessibilityRole="header">{t('feedback.formTitle')}</AppText>
          <Card tone="muted">
            <AppText variant="caption" muted>{t('feedback.original', { language: languageName(lang) })}</AppText>
            <AppText variant="bodyLarge">{text}</AppText>
            {shownText ? (
              <>
                <AppText variant="caption" muted>{t('feedback.shown', { language: languageName(me.language) })}</AppText>
                <AppText variant="bodyLarge">{shownText}</AppText>
              </>
            ) : null}
          </Card>
          <TextField
            label={t('feedback.suggestion')}
            placeholder={t('feedback.suggestionPlaceholder')}
            value={suggestion}
            onChangeText={setSuggestion}
            multiline
            error={error ? t(`feedback.errors.${error}`) : undefined}
            testID={`${testID}-suggestion`}
          />
          <Button label={t('feedback.send')} block size="lg" icon="send" onPress={send} testID={`${testID}-send`} />
          <Button label={t('feedback.cancel')} block kind="ghost" onPress={close} testID={`${testID}-cancel`} />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sheet: { padding: spacing.lg, gap: spacing.lg, paddingTop: spacing.xl },
});
