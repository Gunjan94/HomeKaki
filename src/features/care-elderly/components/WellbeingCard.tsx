import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, Row, SectionHeader, TextField } from '@/core/ui';
import { FACES } from '../domain/wellbeing';
import { INCIDENT_KINDS, type Face, type IncidentKind } from '../domain/types';
import { useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

const ASPECTS = ['mood', 'sleep', 'appetite'] as const;
const LEVELS: readonly Face[] = [1, 2, 3];

/** ME7 — one-tap faces for mood, sleep and appetite, plus an incident note that alerts the family. */
export function WellbeingCard({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const lang = useWritingLang();
  const canLog = can(role, 'care.log');
  const today = useCareElderly((s) => s.wellbeing.find((w) => w.elderlyId === elderlyId && w.dateKey === todayKey()));
  const save = useCareElderly((s) => s.saveWellbeing);
  const [kind, setKind] = useState<IncidentKind>('fall');
  const [note, setNote] = useState('');
  const [reported, setReported] = useState(false);

  return (
    <Card testID="ce-wellbeing">
      <SectionHeader title={t('wellbeing.title')} />
      {ASPECTS.map((aspect) => (
        <View key={aspect} style={styles.aspect}>
          <AppText variant="bodyLarge" style={{ flex: 1 }}>{t(`wellbeing.${aspect}`)}</AppText>
          {LEVELS.map((level) => {
            const selected = today?.[aspect] === level;
            return (
              <Pressable
                key={level}
                testID={`ce-face-${aspect}-${level}`}
                accessibilityRole="button"
                accessibilityLabel={`${t(`wellbeing.${aspect}`)}: ${t(`wellbeing.levels.${level}`)}`}
                accessibilityState={{ selected, disabled: !canLog }}
                disabled={!canLog}
                onPress={() => save(elderlyId, { [aspect]: level })}
                style={[styles.face, selected && styles.faceOn]}
              >
                <AppText style={styles.emoji}>{FACES[level]}</AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
      {canLog ? (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="bodyLarge" bold>{t('wellbeing.incident')}</AppText>
          <Row wrap>
            {INCIDENT_KINDS.map((k) => (
              <Chip key={k} label={t(`wellbeing.incidents.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`ce-incident-${k}`} />
            ))}
          </Row>
          <TextField label={t('wellbeing.note')} value={note} onChangeText={setNote} multiline testID="ce-incident-note" />
          <Button
            kind="danger"
            icon="⚠️"
            label={t('wellbeing.report')}
            testID="ce-incident-report"
            onPress={() => {
              const res = save(elderlyId, { incident: { kind, note, lang } });
              if (res.ok) {
                setNote('');
                setReported(true);
              }
            }}
          />
          {reported ? <AppText color={colors.success}>✓ {t('wellbeing.reported')}</AppText> : null}
        </View>
      ) : null}
      {today?.incident ? (
        <AppText variant="caption" color={colors.danger}>
          ⚠️ {t(`wellbeing.incidents.${today.incident.kind}`)}{today.incident.note ? ` · ${today.incident.note}` : ''}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  aspect: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  face: {
    width: minTouch, height: minTouch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  faceOn: { borderColor: colors.accent, borderWidth: 3, backgroundColor: '#E6F4F1' },
  emoji: { fontSize: 26 },
});
