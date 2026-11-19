import { View } from 'react-native';

import { useTranslatedText } from '@/core/translate/use-translated-text';
import { TranslatedText } from '@/core/ui';
import type { AppTextProps } from '@/core/ui/AppText';
import { TranslationFeedbackButton } from './TranslationFeedbackButton';

export type FlaggableTranslatedTextProps = { text: string; lang?: string; context?: string } & AppTextProps;

/** `<TranslatedText>` plus the "Translation unclear?" link. Drop-in for any user-written text. */
export function FlaggableTranslatedText({ text, lang, context, testID, ...rest }: FlaggableTranslatedTextProps) {
  const tr = useTranslatedText(text, lang);
  return (
    <View testID={testID}>
      <TranslatedText text={text} lang={lang} {...rest} />
      <TranslationFeedbackButton
        text={text}
        lang={lang}
        shownText={tr.isTranslated ? tr.display : undefined}
        context={context}
        testID={testID ? `${testID}-flag` : undefined}
      />
    </View>
  );
}
