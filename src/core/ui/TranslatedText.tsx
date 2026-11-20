import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';
import { colors } from '@/core/theme/tokens';
import { useTranslatedText } from '@/core/translate/use-translated-text';
import { AppText, type AppTextProps } from './AppText';
import { Icon } from './icons';

export type TranslatedTextProps = {
  text: string;
  lang?: string;
  /** Colour of the "Translated from … · See original" line (e.g. light on the teal hero). */
  linkColor?: string;
} & AppTextProps;

/** User-written text in the reader's language, with "Translated from … · See original" (J2). */
export function TranslatedText({ text, lang, variant = 'bodyLarge', linkColor, ...rest }: TranslatedTextProps) {
  const { t } = useT();
  const tr = useTranslatedText(text, lang);
  const sourceName = LANGUAGES.find((l) => l.code === tr.sourceLang)?.nativeName ?? tr.sourceLang;
  const meta = linkColor ?? colors.textMuted;
  const link = linkColor ?? colors.primary;
  return (
    <View>
      <AppText variant={variant} {...rest}>{tr.display}</AppText>
      {tr.isTranslated ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr.showingOriginal ? t('showTranslation') : `${t('translatedFrom', { language: sourceName })}. ${t('ui.seeOriginal')}`}
          onPress={tr.toggle}
          hitSlop={10}
          style={styles.line}
          testID="translated-toggle"
        >
          <Icon name="translate" size={13} color={meta} />
          {tr.showingOriginal ? (
            <AppText variant="caption" weight="semibold" color={link}>{t('showTranslation')}</AppText>
          ) : (
            <AppText variant="caption" color={meta} style={styles.shrink}>
              {t('translatedFrom', { language: sourceName })} ·{' '}
              <AppText variant="caption" weight="semibold" color={link}>{t('ui.seeOriginal')}</AppText>
            </AppText>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, minHeight: 24 },
  shrink: { flexShrink: 1 },
});
