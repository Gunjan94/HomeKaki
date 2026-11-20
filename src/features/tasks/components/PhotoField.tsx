import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Row } from '@/core/ui';
import { pickPhoto } from './photo';

interface Props {
  readonly label: string;
  readonly uri?: string;
  readonly onChange: (uri: string | undefined) => void;
  readonly testID: string;
  readonly cameraOnly?: boolean;
}

export function PhotoField({ label, uri, onChange, testID, cameraOnly }: Props) {
  const { t } = useT('tasks');
  const [denied, setDenied] = useState(false);
  const pick = async (source: 'camera' | 'library') => {
    const res = await pickPhoto(source);
    setDenied(res.status === 'denied');
    if (res.status === 'ok') onChange(res.uri);
  };
  return (
    <View style={styles.wrap}>
      <AppText variant="subhead" weight="semibold">{label}</AppText>
      {uri ? <Image source={{ uri }} style={styles.photo} accessibilityLabel={label} testID={`${testID}-image`} /> : null}
      <Row wrap>
        <Button size="sm" kind="secondary" icon="camera" label={t('photo.camera')} onPress={() => void pick('camera')} testID={`${testID}-camera`} />
        {cameraOnly ? null : (
          <Button size="sm" kind="secondary" icon="image" label={t('photo.library')} onPress={() => void pick('library')} testID={`${testID}-library`} />
        )}
        {uri ? <Button size="sm" kind="ghost" icon="trash" label={t('photo.remove')} onPress={() => onChange(undefined)} testID={`${testID}-remove`} /> : null}
      </Row>
      {denied ? <AppText variant="caption" color={colors.danger}>{t('photo.denied')}</AppText> : null}
    </View>
  );
}

export function PhotoView({ uri, label }: { readonly uri: string; readonly label: string }) {
  return <Image source={{ uri }} style={styles.photo} accessibilityLabel={label} />;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  photo: { width: '100%', height: 200, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
});
