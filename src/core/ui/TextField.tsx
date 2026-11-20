import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fontSize, ramp } from '@/core/theme/tokens';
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
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <AppText variant="subhead" weight="semibold" color={ramp.sand[800]}>{label}</AppText>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        multiline={multiline}
        keyboardType={keyboardType}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input, { fontSize: fontSize.body * scale },
          multiline && styles.multi, focused && styles.focus, !!error && styles.err,
        ]}
      />
      {error ? <AppText variant="caption" color={colors.danger}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  input: {
    minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: ramp.sand[200],
    backgroundColor: ramp.sand[50], paddingHorizontal: 14, color: colors.text,
  },
  multi: { minHeight: 84, paddingTop: 14, paddingBottom: 14, textAlignVertical: 'top' },
  focus: { backgroundColor: colors.surface, borderWidth: 2, borderColor: ramp.teal[500] },
  err: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.danger },
});
