import { Image, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button } from '@/core/ui';
import { pickPhoto } from './photo';

interface Props {
  label: string;
  uri?: string;
  onChange: (uri: string | undefined) => void;
  testID?: string;
}

export function PhotoField({ label, uri, onChange, testID }: Props) {
  const { t } = useT('shopping');
  const pick = (source: 'camera' | 'library') => {
    void pickPhoto(source).then((u) => {
      if (u) onChange(u);
    });
  };
  return (
    <View style={styles.wrap} testID={testID}>
      <AppText variant="subhead" weight="semibold" muted>{label}</AppText>
      {uri ? <Image source={{ uri }} style={styles.preview} accessibilityLabel={t('photo.preview')} /> : null}
      <View style={styles.row}>
        <Button size="sm" kind="secondary" icon="camera" label={t('photo.take')} onPress={() => pick('camera')} testID={testID && `${testID}-camera`} />
        <Button size="sm" kind="ghost" icon="image" label={t('photo.choose')} onPress={() => pick('library')} testID={testID && `${testID}-library`} />
        {uri ? <Button size="sm" kind="ghost" icon="trash" label={t('photo.remove')} onPress={() => onChange(undefined)} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preview: { width: 120, height: 150, borderRadius: radius.sm },
});
