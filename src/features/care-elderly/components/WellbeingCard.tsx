import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, minTouch, radius, ramp, spacing, tones } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, ListGroup, ListRow, Row, SectionHeader, Sheet, StatusPill, TextField } from '@/core/ui';
import { FACE_TONES } from '../domain/wellbeing';
import { INCIDENT_KINDS, type Face, type IncidentKind } from '../domain/types';
import { useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

const ASPECTS = ['mood', 'sleep', 'appetite'] as const;
const LEVELS: readonly Face[] = [1, 2, 3];

/** ME7 — one tap each for mood, sleep and appetite, plus an incident report (in a sheet) that alerts the family. */
export function WellbeingCard({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const canLog = can(role, 'care.log');
  const today = useCareElderly((s) => s.wellbeing.find((w) => w.elderlyId === elderlyId && w.dateKey === todayKey()));
  const save = useCareElderly((s) => s.saveWellbeing);
  const [open, setOpen] = useState(false);
  const [reported, setReported] = useState(false);

  return (
    <View style={styles.section}>
      <SectionHeader title={t('wellbeing.title')} icon="smile" />
      <Card testID="ce-wellbeing" style={styles.card}>
        {ASPECTS.map((aspect) => (
          <View key={aspect} style={styles.aspect}>
            <AppText variant="headline" style={styles.aspectLabel}>{t(`wellbeing.${aspect}`)}</AppText>
            <View style={styles.levels}>
              {LEVELS.map((level) => {
                const selected = today?.[aspect] === level;
                const tone = tones[FACE_TONES[level]];
                return (
                  <Pressable
                    key={level}
                    testID={`ce-face-${aspect}-${level}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${t(`wellbeing.${aspect}`)}: ${t(`wellbeing.levels.${level}`)}`}
                    accessibilityState={{ selected, disabled: !canLog }}
                    disabled={!canLog}
                    onPress={() => save(elderlyId, { [aspect]: level })}
                    style={[styles.level, selected && { backgroundColor: tone.bg, borderColor: tone.fg }]}
                  >
                    <AppText variant="subhead" weight="semibold" color={selected ? tone.fg : ramp.sand[700]} numberOfLines={1}>
                      {t(`wellbeing.levels.${level}`)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {today?.incident ? (
          <Row>
            <StatusPill tone="danger" icon="alert" label={t(`wellbeing.incidents.${today.incident.kind}`)} />
            {today.incident.note ? <AppText variant="caption" muted style={{ flex: 1 }}>{today.incident.note}</AppText> : null}
          </Row>
        ) : null}
      </Card>
      {canLog ? (
        <ListGroup>
          <ListRow
            icon="alert"
            tone="warning"
            title={t('wellbeing.incident')}
            subtitle={reported ? t('wellbeing.reported') : t('ui.incidentHint')}
            onPress={() => setOpen(true)}
            testID="ce-incident-open"
          />
        </ListGroup>
      ) : null}
      {canLog ? (
        <IncidentSheet
          elderlyId={elderlyId}
          visible={open}
          onClose={() => setOpen(false)}
          onReported={() => {
            setOpen(false);
            setReported(true);
          }}
        />
      ) : null}
    </View>
  );
}

function IncidentSheet({ elderlyId, visible, onClose, onReported }: { elderlyId: string; visible: boolean; onClose: () => void; onReported: () => void }) {
  const { t } = useT('careElderly');
  const lang = useWritingLang();
  const save = useCareElderly((s) => s.saveWellbeing);
  const [kind, setKind] = useState<IncidentKind>('fall');
  const [note, setNote] = useState('');
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('wellbeing.incident')}
      subtitle={t('help.hint')}
      icon="alert"
      tone="warning"
      testID="ce-incident-sheet"
      footer={
        <Button
          kind="danger"
          size="lg"
          block
          icon="send"
          label={t('wellbeing.report')}
          testID="ce-incident-report"
          onPress={() => {
            if (save(elderlyId, { incident: { kind, note, lang } }).ok) {
              setNote('');
              onReported();
            }
          }}
        />
      }
    >
      <Row wrap>
        {INCIDENT_KINDS.map((k) => (
          <Chip key={k} label={t(`wellbeing.incidents.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`ce-incident-${k}`} />
        ))}
      </Row>
      <TextField label={t('wellbeing.note')} value={note} onChangeText={setNote} multiline testID="ce-incident-note" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  card: { gap: spacing.md },
  aspect: { gap: spacing.xs },
  aspectLabel: { color: colors.text },
  levels: { flexDirection: 'row', gap: spacing.sm },
  level: {
    flex: 1, minHeight: minTouch, borderRadius: radius.sm, borderWidth: 1.5, borderColor: ramp.sand[200],
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs,
  },
});
