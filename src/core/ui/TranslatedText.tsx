import { Pressable, View } from 'react-native';

import { useT } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';
import { colors } from '@/core/theme/tokens';
import { useTranslatedText } from '@/core/translate/use-translated-text';
import { AppText, type AppTextProps } from './AppText';

/** User-written text shown in the reader's language, with "show original" (J2). */
export function TranslatedText({ text, lang, variant = 'bodyLarge', ...rest }: { text: string; lang?: string } & AppTextProps) {
  const { t } = useT();
  const tr = useTranslatedText(text, lang);
  const sourceName = LANGUAGES.find((l) => l.code === tr.sourceLang)?.nativeName ?? tr.sourceLang;
  return (
    <View>
      <AppText variant={variant} {...rest}>{tr.display}</AppText>
      {tr.isTranslated ? (
        <Pressable accessibilityRole="button" onPress={tr.toggle} hitSlop={8}>
          <AppText variant="caption" color={colors.info}>
            {tr.showingOriginal ? t('showTranslation') : `${t('translatedFrom', { language: sourceName })} · ${t('showOriginal')}`}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
