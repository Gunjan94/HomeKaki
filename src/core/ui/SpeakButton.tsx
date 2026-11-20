import * as Speech from 'expo-speech';
import { Pressable, StyleSheet } from 'react-native';

import { ttsTag, type LanguageCode } from '@/core/i18n/languages';
import { useT } from '@/core/i18n';
import { colors, minTouch } from '@/core/theme/tokens';
import { Icon } from './icons';

/** Reads text aloud in the given language (J3). */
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
      testID="speak-button"
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.6 }]}
    >
      <Icon name="speak" size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { minWidth: minTouch, minHeight: minTouch, borderRadius: minTouch / 2, alignItems: 'center', justifyContent: 'center' },
});
