import * as ImagePicker from 'expo-image-picker';
import { Image, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { radius, spacing } from '@/core/theme/tokens';
import { Button } from '@/core/ui';

export function PhotoField({ uri, onChange, testID }: { uri?: string; onChange: (uri: string | undefined) => void; testID?: string }) {
  const { t } = useT('careElderly');
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsEditing: true });
    if (!res.canceled && res.assets[0]) onChange(res.assets[0].uri);
  };
  const take = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!res.canceled && res.assets[0]) onChange(res.assets[0].uri);
  };
  return (
    <View style={styles.wrap}>
      {uri ? <Image source={{ uri }} style={styles.preview} accessibilityLabel={t('photo.preview')} /> : null}
      <View style={styles.row}>
        <Button size="sm" kind="secondary" icon="image" label={t('photo.choose')} onPress={() => void pick()} testID={testID ?? 'ce-photo-choose'} />
        <Button size="sm" kind="secondary" icon="camera" label={t('photo.take')} onPress={() => void take()} />
        {uri ? <Button size="sm" kind="ghost" icon="trash" label={t('photo.remove')} onPress={() => onChange(undefined)} /> : null}
      </View>
    </View>
  );
}

export function Photo({ uri, label }: { uri?: string; label: string }) {
  if (!uri) return null;
  return <Image source={{ uri }} style={styles.thumb} accessibilityLabel={label} />;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preview: { width: 120, height: 120, borderRadius: radius.md },
  thumb: { width: 64, height: 64, borderRadius: radius.sm },
});
