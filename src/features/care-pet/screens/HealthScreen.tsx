import { Stack } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { memberName, useSession } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { usePetAccess, VetDisclaimer } from '../components/common';
import { SYMPTOM_ICONS } from '../domain/health';
import { healthNoteInputSchema, invalidFields, PET_ICONS, SYMPTOMS, type Symptom } from '../domain/schemas';
import { usePetStore } from '../store';

/** MP7 — helper reports vomiting / not eating / injury; the family is alerted. */
export function HealthScreen() {
  const { t } = useT('carePet');
  const access = usePetAccess();
  const members = useSession((s) => s.members);
  const pets = usePetStore((s) => s.pets);
  const notes = usePetStore((s) => s.healthNotes);
  const addHealthNote = usePetStore((s) => s.addHealthNote);
  const [petId, setPetId] = useState<string | undefined>(pets[0]?.id);
  const [symptom, setSymptom] = useState<Symptom>('vomiting');
  const [text, setText] = useState('');
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set());
  const [sent, setSent] = useState(false);
  const petName = (id: string) => pets.find((p) => p.id === id)?.name ?? '';

  const send = () => {
    const r = healthNoteInputSchema.safeParse({ petId, symptom, text, lang: access.lang });
    if (!r.success || !access.memberId) {
      if (!r.success) setBad(invalidFields(r.error));
      return;
    }
    setBad(new Set());
    addHealthNote(r.data, access.memberId, {
      title: t('health.alertTitle', { pet: petName(r.data.petId), symptom: t(`symptoms.${r.data.symptom}`) }),
      titleLang: access.lang,
      body: r.data.text || undefined,
    });
    setText('');
    setSent(true);
  };

  return (
    <Screen title={t('health.title')} testID="pet-health-screen">
      <Stack.Screen options={{ title: t('title') }} />
      <VetDisclaimer />
      {access.canLog && pets.length > 0 ? (
        <Card testID="health-form">
          <SectionHeader title={t('health.report')} />
          <AppText variant="caption" muted>{t('health.pet')}</AppText>
          <Row wrap>
            {pets.map((p) => (
              <Chip key={p.id} icon={PET_ICONS[p.type]} label={p.name} selected={petId === p.id} onPress={() => setPetId(p.id)} testID={`health-pet-${p.id}`} />
            ))}
          </Row>
          <AppText variant="caption" muted>{t('health.symptom')}</AppText>
          <Row wrap>
            {SYMPTOMS.map((s) => (
              <Chip key={s} icon={SYMPTOM_ICONS[s]} label={t(`symptoms.${s}`)} selected={symptom === s} onPress={() => { setSymptom(s); setSent(false); }} testID={`symptom-${s}`} />
            ))}
          </Row>
          <TextField label={t('health.details')} value={text} onChangeText={(v) => { setText(v); setSent(false); }} multiline
            error={bad.has('text') ? t('errors.invalid') : undefined} testID="health-text" />
          <Button kind="danger" icon="🔔" label={t('health.send')} onPress={send} testID="health-send" />
          {sent ? <AppText color={colors.success} testID="health-sent">{t('health.sent')}</AppText> : null}
        </Card>
      ) : null}
      <Card>
        <SectionHeader title={t('health.history')} />
        {notes.length === 0 ? <EmptyState icon="🩺" message={t('health.empty')} /> : null}
        {notes.map((n) => (
          <Card key={n.id} tone={n.symptom === 'injury' ? 'danger' : 'warning'} testID={`note-${n.id}`}>
            <AppText bold>
              {SYMPTOM_ICONS[n.symptom]} {petName(n.petId)} · {t(`symptoms.${n.symptom}`)}
            </AppText>
            {n.text ? <TranslatedText text={n.text} lang={n.lang} variant="body" /> : null}
            <AppText variant="caption" muted>
              {new Date(n.at).toLocaleString()} · {t('health.by', { name: memberName(members, n.byMemberId) })}
            </AppText>
          </Card>
        ))}
      </Card>
    </Screen>
  );
}
