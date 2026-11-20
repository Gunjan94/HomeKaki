import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { LANGUAGES, type LanguageCode } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import type { Role } from '@/core/session/types';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Icon, ListGroup, ListRow, Row, Screen, TextField, type IconName } from '@/core/ui';
import { NavTitle } from '../components/NavTitle';
import { ProfileForm } from '../components/ProfileForm';
import { repeatLabel } from '../domain/format';
import { DEFAULT_AVATAR, householdProfileSchema, memberDraftSchema, type HouseholdProfile } from '../domain/profile';
import { profileToStarterTasks } from '../domain/starter-schedule';
import { useHouseholdStore } from '../store';

const STEPS = ['basics', 'careStep', 'membersStep', 'scheduleStep'] as const;
const MEMBER_ROLES: readonly Exclude<Role, 'owner'>[] = ['coEmployer', 'family', 'helper', 'viewer'];
const ROLE_ICON: Record<Exclude<Role, 'owner'>, IconName> = { coEmployer: 'user', family: 'users', helper: 'heart', viewer: 'smile' };

interface MemberRow {
  readonly key: number;
  readonly displayName: string;
  readonly role: Exclude<Role, 'owner'>;
  readonly language: LanguageCode;
}

const EMPTY_PROFILE: HouseholdProfile = {
  name: '', homeType: 'hdb', cultures: [], care: { elderly: false, children: false, pets: false },
};

/** A2 + A3 — create a household in about three minutes, ending with an editable starter schedule. */
export function OnboardingScreen() {
  const { t } = useT('household');
  const me = useCurrentMember();
  const role = useCurrentRole();
  const existing = useSession((s) => s.household);
  const createHousehold = useHouseholdStore((s) => s.createHousehold);
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<HouseholdProfile>(EMPTY_PROFILE);
  const [ownerName, setOwnerName] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(me?.language ?? 'en');
  const [members, setMembers] = useState<readonly MemberRow[]>([]);
  const [excluded, setExcluded] = useState<readonly string[]>([]);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [confirmReplace, setConfirmReplace] = useState(false);

  const drafts = useMemo(
    () => profileToStarterTasks(profile, { createdBy: 'owner', lang: language, label: (k) => t(`starter.${k}`, { lng: language }) }),
    [profile, language, t],
  );
  const selected = drafts.filter((d) => !excluded.includes(d.templateId ?? ''));
  const err = (key: string) => (errors[key] ? t(`errors.${errors[key]}`, { defaultValue: t('errors.generic') }) : undefined);

  const validateStep = (): boolean => {
    const e: Record<string, string> = {};
    if (step === 0) {
      const n = householdProfileSchema.shape.name.safeParse(profile.name);
      if (!n.success) e.name = n.error.issues[0].message;
      const o = memberDraftSchema.shape.displayName.safeParse(ownerName);
      if (!o.success) e.ownerName = o.error.issues[0].message;
    }
    if (step === 2) {
      members.forEach((m, i) => {
        const r = memberDraftSchema.shape.displayName.safeParse(m.displayName);
        if (!r.success) e[`member.${i}`] = r.error.issues[0].message;
      });
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (validateStep()) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const create = () => {
    const r = createHousehold({
      profile,
      owner: { displayName: ownerName, role: 'owner', language, avatarEmoji: DEFAULT_AVATAR.owner },
      members: members.map((m) => ({ displayName: m.displayName, role: m.role, language: m.language, avatarEmoji: DEFAULT_AVATAR[m.role] })),
      starterTasks: selected,
    });
    if (r.ok) {
      router.replace('/household' as never);
    } else {
      setErrors({ final: 'generic' });
    }
  };

  // Starting over replaces the current household and everyone in it, so ask once more.
  const finish = () => {
    if (existing && !confirmReplace) setConfirmReplace(true);
    else create();
  };

  const updateMember = (key: number, patch: Partial<MemberRow>) =>
    setMembers(members.map((m) => (m.key === key ? { ...m, ...patch } : m)));

  if (!can(role, 'household.create') && existing) {
    return (
      <Screen back title={t('wizard.title')} testID="onboarding-screen">
        <NavTitle title={t('wizard.title')} />
        <EmptyState icon="lock" tone="sand" message={t('wizard.notAllowed')} />
      </Screen>
    );
  }

  const isLast = step === STEPS.length - 1;
  return (
    <Screen
      back
      eyebrow={t('wizard.step', { n: step + 1, total: STEPS.length })}
      title={t(`wizard.${STEPS[step]}`)}
      subtitle={t('wizard.title')}
      testID="onboarding-screen"
      footer={
        <Row>
          {step > 0 ? (
            <View style={{ flex: 1 }}>
              <Button testID="wizard-back" kind="secondary" size="lg" block icon="chev-l" label={t('wizard.back')} onPress={() => {
                setConfirmReplace(false);
                setStep(step - 1);
              }} />
            </View>
          ) : null}
          <View style={{ flex: 2 }}>
            {isLast && confirmReplace ? (
              <Button testID="wizard-replace-confirm" kind="danger" size="lg" block label={t('wizard.replaceConfirm')} icon="alert" onPress={finish} />
            ) : isLast ? (
              <Button testID="wizard-finish" size="lg" block label={t('wizard.finish')} icon="home" onPress={finish} />
            ) : (
              <Button testID="wizard-next" size="lg" block label={t('wizard.next')} icon="arrow-r" onPress={next} />
            )}
          </View>
        </Row>
      }
    >
      <NavTitle title={t('wizard.title')} />
      <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {STEPS.map((k, i) => <View key={k} style={[styles.bar, i <= step && styles.barOn]} />)}
      </View>
      {step === 0 ? (
        <>
          <ProfileForm value={profile} onChange={setProfile} errors={errors.name ? { name: errors.name } : {}} sections={['basics']} />
          <TextField testID="owner-name" label={t('wizard.yourName')} value={ownerName} onChangeText={setOwnerName} error={err('ownerName')} />
          <View style={styles.field}>
            <AppText variant="subhead" weight="semibold" color={ramp.sand[700]}>{t('wizard.yourLanguage')}</AppText>
            <Row wrap>
              {LANGUAGES.map((l) => (
                <Chip key={l.code} testID={`lang-${l.code}`} label={l.nativeName} selected={language === l.code} onPress={() => setLanguage(l.code)} />
              ))}
            </Row>
          </View>
        </>
      ) : null}

      {step === 1 ? <ProfileForm value={profile} onChange={setProfile} sections={['care']} /> : null}

      {step === 2 ? (
        <>
          {members.length === 0 ? <AppText muted>{t('wizard.noMembers')}</AppText> : null}
          {members.map((m, i) => (
            <Card key={m.key} style={styles.field}>
              <TextField testID={`member-name-${i}`} label={t('wizard.memberName')} value={m.displayName}
                onChangeText={(displayName) => updateMember(m.key, { displayName })} error={err(`member.${i}`)} />
              <AppText variant="caption" muted>{t('wizard.memberRole')}</AppText>
              <Row wrap>
                {MEMBER_ROLES.map((r) => (
                  <Chip key={r} testID={`member-role-${i}-${r}`} icon={ROLE_ICON[r]} label={t(`common:roles.${r}`)} selected={m.role === r}
                    onPress={() => updateMember(m.key, { role: r })} />
                ))}
              </Row>
              <AppText variant="caption" muted>{t('wizard.memberLanguage')}</AppText>
              <Row wrap>
                {LANGUAGES.map((l) => (
                  <Chip key={l.code} testID={`member-lang-${i}-${l.code}`} label={l.nativeName} selected={m.language === l.code}
                    onPress={() => updateMember(m.key, { language: l.code })} />
                ))}
              </Row>
              <Button size="sm" kind="dangerSoft" icon="trash" label={t('wizard.remove')} onPress={() => setMembers(members.filter((x) => x.key !== m.key))} />
            </Card>
          ))}
          <Button testID="add-member" kind="secondary" block icon="plus" label={t('wizard.addMember')}
            onPress={() => setMembers([...members, { key: (members.at(-1)?.key ?? 0) + 1, displayName: '', role: 'helper', language }])} />
        </>
      ) : null}

      {step === 3 ? (
        <>
          <AppText muted>{t('wizard.scheduleHint')}</AppText>
          <AppText variant="caption" testID="starter-count">{t('wizard.selected', { count: selected.length })}</AppText>
          <ListGroup>
            {drafts.map((d) => {
              const id = d.templateId ?? d.title;
              const on = !excluded.includes(id);
              return (
                <ListRow
                  key={id}
                  testID={`starter-${id}`}
                  icon={d.icon}
                  title={d.title}
                  subtitle={[d.time, repeatLabel(d.repeat, {
                    daily: t('repeat.daily'), weekdays: t('repeat.weekdays'), dayShort: (n) => t(`dayShort.${n}`),
                    date: (k) => k, monthly: (n) => String(n),
                  })].filter(Boolean).join(' · ')}
                  accessibilityLabel={d.title}
                  right={<Icon name={on ? 'check-circle' : 'x-circle'} size={24} color={on ? colors.success : colors.textMuted} />}
                  onPress={() => setExcluded(on ? [...excluded, id] : excluded.filter((x) => x !== id))}
                />
              );
            })}
          </ListGroup>
          {confirmReplace && existing ? (
            <Card tone="danger" testID="wizard-replace-warning">
              <AppText bold accessibilityRole="alert">{t('wizard.replaceWarn', { name: existing.name })}</AppText>
            </Card>
          ) : null}
          {errors.final ? <AppText color={colors.danger}>{t('errors.generic')}</AppText> : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: radius.xs, backgroundColor: ramp.sand[200] },
  barOn: { backgroundColor: ramp.teal[600] },
  field: { gap: spacing.sm },
});
