/**
 * App fonts. Latin/Vietnamese/Indonesian/Tagalog/Malay text uses Noto Sans (400/500/600/700).
 * CJK, Tamil, Sinhala, Myanmar, Khmer and Devanagari glyphs are not bundled (each script family is several MB):
 * iOS, Android and browsers fall back per glyph to the system font for that script (PingFang / Noto CJK,
 * Tamil Sangam / Noto Sans Tamil, …), so every locale still renders in a matching sans-serif.
 */
import { Platform } from 'react-native';

import type { FontWeightName } from './tokens';

/**
 * Font files handed to expo-font's `useFonts`. Empty means "use the system font".
 * To bundle Noto Sans: `npx expo install @expo-google-fonts/noto-sans` and map
 * NOTO_FAMILY's names to the package's exports (NotoSans_400Regular, …).
 */
export const FONT_SOURCES: Record<string, number> = {};

export const NOTO_FAMILY: Record<FontWeightName, string> = {
  regular: 'NotoSans_400Regular',
  medium: 'NotoSans_500Medium',
  semibold: 'NotoSans_600SemiBold',
  bold: 'NotoSans_700Bold',
};

export const WEB_STACK =
  '"Noto Sans", "Noto Sans SC", "Noto Sans Tamil", "Noto Sans Sinhala", "Noto Sans Myanmar", "Noto Sans Khmer", ' +
  '"Noto Sans Devanagari", system-ui, -apple-system, "PingFang SC", sans-serif';

export const WEB_FONT_CSS =
  'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700;800&family=Noto+Sans+SC:wght@400;500;700&display=swap';

export function fontsBundled(): boolean {
  return Object.keys(FONT_SOURCES).length > 0;
}

/**
 * The fontFamily for a weight, or undefined for the platform default.
 * With a bundled per-weight family, fontWeight must not also be set on Android (it would pick a synthetic face).
 */
export function fontFamilyFor(weight: FontWeightName): string | undefined {
  if (Platform.OS === 'web') return WEB_STACK;
  return fontsBundled() ? NOTO_FAMILY[weight] : undefined;
}
