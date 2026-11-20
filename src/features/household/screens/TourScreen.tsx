import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, radius, spacing, tones } from '@/core/theme/tokens';
import { AppText, Button, Card, Icon, Row, Screen, SpeakButton } from '@/core/ui';
import { NavTitle } from '../components/NavTitle';
import { HELPER_TOUR, nextStep, prevStep } from '../domain/tour';
import { useHouseholdStore } from '../store';

/** A6 — helper onboarding tour: big pictures, short text in her language, read-aloud. */
export function TourScreen() {
  const { t } = useT('household');
  const me = useCurrentMember();
  const completeTour = useHouseholdStore((s) => s.completeTour);
  const [index, setIndex] = useState(0);
  const step = HELPER_TOUR[index];
  const title = t(`tour.${step.key}.title`);
  const body = t(`tour.${step.key}.body`);
  const next = nextStep(index);
  const prev = prevStep(index);

  const finish = () => {
    if (me) completeTour(me.id);
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)' as never);
  };

  return (
    <Screen
      back
      title={t('tour.title')}
      subtitle={t('tour.progress', { n: index + 1, total: HELPER_TOUR.length })}
      testID="tour-screen"
      footer={
        <Row>
          {prev !== null ? (
            <View style={{ flex: 1 }}>
              <Button testID="tour-back" kind="secondary" size="lg" block icon="chev-l" label={t('tour.back')} onPress={() => setIndex(prev)} />
            </View>
          ) : null}
          <View style={{ flex: 2 }}>
            {next !== null ? (
              <Button testID="tour-next" size="lg" block label={t('tour.next')} onPress={() => setIndex(next)} />
            ) : (
              <Button testID="tour-finish" size="lg" block kind="success" icon="check" label={t('tour.finish')} onPress={finish} />
            )}
          </View>
        </Row>
      }
    >
      <NavTitle title={t('tour.title')} />
      <View style={[styles.picture, { backgroundColor: tones[step.tone].bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name={step.icon} size={96} color={tones[step.tone].fg} strokeWidth={1.6} />
      </View>
      <Card style={styles.text}>
        <Row>
          <AppText variant="title" style={{ flex: 1 }} testID="tour-title">{title}</AppText>
          <SpeakButton text={`${title}. ${body}`} language={me?.language ?? 'en'} />
        </Row>
        <AppText variant="bodyLarge">{body}</AppText>
      </Card>
      <View style={styles.dots}>
        {HELPER_TOUR.map((s, i) => (
          <View key={s.key} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  picture: {
    alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl,
    borderRadius: radius.xl, minHeight: 200,
  },
  text: { gap: spacing.sm },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.primary },
});
