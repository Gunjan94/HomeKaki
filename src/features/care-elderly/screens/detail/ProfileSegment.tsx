import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, ListGroup, ListRow, SectionHeader, StatusPill, TranslatedText } from '@/core/ui';
import { ContactRows } from '../../components/ContactRows';
import type { ElderlyProfile } from '../../domain/types';

export function ProfileSegment({ profile }: { profile: ElderlyProfile }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const go = (sub: string) => router.push(`/care-elderly/${profile.id}/${sub}` as never);
  const rules = profile.diets.filter((d) => d !== 'other');
  const hasContacts = Boolean(profile.contacts.doctorName || profile.contacts.doctorPhone || profile.contacts.clinicName || profile.contacts.clinicPhone);

  return (
    <View style={styles.wrap} testID="ce-profile">
      <Card>
        <Field label={t('profile.conditions')}>
          {profile.conditions.length ? (
            <TranslatedText variant="body" text={profile.conditions.join(', ')} lang={profile.lang} />
          ) : <AppText variant="body" muted>—</AppText>}
        </Field>
        {profile.allergies.length ? (
          <Field label={t('profile.allergies')}>
            <View style={styles.pills}>
              {profile.allergies.map((a) => <StatusPill key={a} tone="danger" icon="alert" label={a} />)}
            </View>
          </Field>
        ) : null}
        {profile.diets.length ? (
          <Field label={t('profile.diet')}>
            <View style={styles.pills}>
              {profile.diets.map((d) => <StatusPill key={d} tone="amber" label={t(`diets.${d}`)} />)}
            </View>
            {rules.map((d) => <AppText key={d} variant="subhead" muted>{t(`dietRules.${d}`)}</AppText>)}
            {profile.dietNote ? <TranslatedText variant="body" text={profile.dietNote} lang={profile.lang} /> : null}
          </Field>
        ) : null}
        {profile.mobilityAids.length ? (
          <Field label={t('profile.mobilityAids')}>
            <TranslatedText variant="body" text={profile.mobilityAids.join(', ')} lang={profile.lang} />
          </Field>
        ) : null}
      </Card>

      {hasContacts ? (
        <View style={styles.section}>
          <SectionHeader title={t('ui.doctor')} />
          <ContactRows contacts={profile.contacts} />
        </View>
      ) : null}

      <ListGroup>
        <ListRow
          icon="sliders"
          tone="plum"
          title={t('readings.limits')}
          subtitle={t('readings.limitsHint')}
          chevron
          onPress={() => go('readings')}
          testID="ce-go-limits"
        />
      </ListGroup>

      {can(role, 'care.configure') ? (
        <Button kind="secondary" icon="pencil" block label={t('profile.edit')} onPress={() => go('edit')} testID="ce-edit-profile" />
      ) : null}
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <AppText variant="caption" muted>{label}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  section: { gap: spacing.sm },
  field: { gap: spacing.xs, paddingVertical: spacing.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
