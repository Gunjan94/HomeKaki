import { Image, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { radius } from '@/core/theme/tokens';
import { AppText, Button, Row } from '@/core/ui';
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
      <AppText variant="caption" muted>{label}</AppText>
      {uri ? <Image source={{ uri }} style={styles.preview} accessibilityLabel={t('photo.preview')} /> : null}
      <Row wrap>
        <Button compact kind="secondary" icon="📷" label={t('photo.take')} onPress={() => pick('camera')} testID={testID && `${testID}-camera`} />
        <Button compact kind="secondary" icon="🖼️" label={t('photo.choose')} onPress={() => pick('library')} testID={testID && `${testID}-library`} />
        {uri ? <Button compact kind="ghost" label={t('photo.remove')} onPress={() => onChange(undefined)} /> : null}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  preview: { width: 160, height: 160, borderRadius: radius.md },
});
