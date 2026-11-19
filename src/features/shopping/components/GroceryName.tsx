import { View } from 'react-native';

import { useCurrentMember } from '@/core/session/session-store';
import { AppText, TranslatedText } from '@/core/ui';
import type { AppTextProps } from '@/core/ui/AppText';
import { translateGroceryName } from '../domain/dictionary';
import type { LangText } from '../domain/items';

type Props = { name: LangText } & Pick<AppTextProps, 'variant' | 'bold' | 'muted' | 'style'>;

/** D6 — the curated dictionary wins over machine translation; unknown names fall back to <TranslatedText>. */
export function GroceryName({ name, variant = 'bodyLarge', ...rest }: Props) {
  const reader = useCurrentMember()?.language ?? 'en';
  if (name.lang === reader) return <AppText variant={variant} {...rest}>{name.text}</AppText>;
  const curated = translateGroceryName(name.text, reader);
  if (curated === null) return <TranslatedText text={name.text} lang={name.lang} variant={variant} {...rest} />;
  if (curated === name.text) return <AppText variant={variant} {...rest}>{name.text}</AppText>;
  return (
    <View>
      <AppText variant={variant} {...rest}>{curated}</AppText>
      <AppText variant="caption" muted>{name.text}</AppText>
    </View>
  );
}
