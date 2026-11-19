import * as Speech from 'expo-speech';
import { Pressable, StyleSheet } from 'react-native';

import { ttsTag, type LanguageCode } from '@/core/i18n/languages';
import { useT } from '@/core/i18n';
import { minTouch } from '@/core/theme/tokens';
import { AppText } from './AppText';

/** 🔊 Reads text aloud in the given language (J3). */
export function SpeakButton({ text, language }: { text: string; language: LanguageCode }) {
  const { t } = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('speak')}
      hitSlop={8}
      onPress={() => {
        Speech.stop();
        Speech.speak(text, { language: ttsTag(language) });
      }}
      style={styles.btn}
    >
      <AppText variant="bodyLarge">🔊</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({ btn: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' } });
