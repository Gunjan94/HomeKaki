import { View, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { memberName, useSession } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Card, EmptyState, IconTile, SectionHeader, TranslatedText } from '@/core/ui';
import { SYMPTOM_ICONS } from '../domain/health';
import { usePetStore } from '../store';

/** Health notes, newest first — for one pet or the whole household. */
export function HealthHistory({ petId }: { petId?: string }) {
  const { t } = useT('carePet');
  const members = useSession((s) => s.members);
  const pets = usePetStore((s) => s.pets);
  const all = usePetStore((s) => s.healthNotes);
  const notes = (petId ? all.filter((n) => n.petId === petId) : all).slice().sort((a, b) => b.at.localeCompare(a.at));
  const petName = (id: string) => pets.find((p) => p.id === id)?.name ?? '';
  return (
    <View style={styles.section}>
      <SectionHeader title={t('health.history')} icon="pulse" count={notes.length || undefined} />
      {notes.length === 0 ? (
        <Card padded={false}><EmptyState icon="pulse" tone="sand" message={t('health.empty')} /></Card>
      ) : notes.map((n) => (
        <Card key={n.id} tone={n.symptom === 'injury' ? 'danger' : 'warning'} testID={`note-${n.id}`}>
          <View style={styles.head}>
            <IconTile name={SYMPTOM_ICONS[n.symptom]} tone={n.symptom === 'injury' ? 'danger' : 'warning'} />
            <View style={styles.text}>
              <AppText variant="headline">{petId ? t(`symptoms.${n.symptom}`) : `${petName(n.petId)} · ${t(`symptoms.${n.symptom}`)}`}</AppText>
              <AppText variant="caption" muted>
                {new Date(n.at).toLocaleString()} · {t('health.by', { name: memberName(members, n.byMemberId) })}
              </AppText>
            </View>
          </View>
          {n.text ? <TranslatedText text={n.text} lang={n.lang} variant="body" /> : null}
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: 2 },
});
