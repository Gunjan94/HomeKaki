import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fontSize, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { useTextScale } from './use-text-scale';

export interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  error?: string;
  testID?: string;
}

export function TextField({ label, value, onChangeText, placeholder, multiline, keyboardType, error, testID }: TextFieldProps) {
  const scale = useTextScale();
  return (
    <View style={styles.wrap}>
      <AppText variant="caption" muted>{label}</AppText>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        keyboardType={keyboardType}
        style={[styles.input, { fontSize: fontSize.bodyLarge * scale }, multiline && styles.multi, !!error && styles.err]}
      />
      {error ? <AppText variant="caption" color={colors.danger}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: {
    minHeight: minTouch, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, paddingHorizontal: spacing.md, color: colors.text,
  },
  multi: { minHeight: 96, paddingTop: spacing.sm, textAlignVertical: 'top' },
  err: { borderColor: colors.danger },
});
