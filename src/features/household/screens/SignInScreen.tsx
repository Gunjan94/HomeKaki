import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { i18n, useT } from '@/core/i18n';
import { isLanguageCode } from '@/core/i18n/languages';
import { useSession } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, Screen, SectionHeader, TextField } from '@/core/ui';
import { NavTitle } from '../components/NavTitle';
import { isWellFormedCode } from '../domain/invite';
import { DEMO_OTP, memberByPhone, useHouseholdStore, type SignInMethod } from '../store';

/**
 * A1 — DEMO sign-in only. No auth provider is called: every button signs into the local demo
 * household. Real Apple / Google / email and phone-OTP sign-in land with Supabase Auth later,
 * and invite codes will then go through `accept_invite()` in the database.
 */
export function SignInScreen() {
  const { t } = useT('household');
  const params = useLocalSearchParams<{ code?: string }>();
  const members = useSession((s) => s.members);
  const recordSignIn = useHouseholdStore((s) => s.recordSignIn);
  const acceptInvite = useHouseholdStore((s) => s.acceptInvite);
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [code, setCode] = useState(typeof params.code === 'string' ? params.code : '');
  const [error, setError] = useState<{ field: 'phone' | 'otp' | 'code'; message: string } | null>(null);

  const done = () => router.replace('/(tabs)' as never);

  const familySignIn = (method: SignInMethod) => {
    const owner = members.find((m) => m.role === 'owner') ?? members[0];
    if (!owner) return;
    recordSignIn(method, owner.id);
    done();
  };

  const sendOtp = () => {
    if (!memberByPhone(members, phone)) {
      setError({ field: 'phone', message: t('errors.phoneUnknown') });
      return;
    }
    setError(null);
    setOtpSent(true);
  };

  const verifyOtp = () => {
    const member = memberByPhone(members, phone);
    if (!member || otp.trim() !== DEMO_OTP) {
      setError({ field: 'otp', message: t('errors.otpInvalid') });
      return;
    }
    recordSignIn('phoneOtp', member.id);
    done();
  };

  const join = () => {
    const lang = isLanguageCode(i18n.language) ? i18n.language : 'en';
    const id = isWellFormedCode(code) ? acceptInvite(code, lang) : null;
    if (!id) {
      setError({ field: 'code', message: t('errors.codeInvalid') });
      return;
    }
    const joined = useSession.getState().members.find((m) => m.id === id);
    router.replace((joined?.role === 'helper' ? '/household/tour' : '/(tabs)') as never);
  };

  const errorFor = (field: 'phone' | 'otp' | 'code') => (error?.field === field ? error.message : undefined);

  return (
    <Screen title={t('signIn.title')} testID="sign-in-screen">
      <NavTitle title={t('signIn.title')} />
      <Card tone="warning">
        <AppText variant="caption" testID="sign-in-demo-note">{t('signIn.demoNote')}</AppText>
      </Card>

      <SectionHeader title={t('signIn.family')} />
      <Button testID="sign-in-apple" icon="🍎" label={t('signIn.apple')} onPress={() => familySignIn('apple')} />
      <Button testID="sign-in-google" kind="secondary" icon="🌐" label={t('signIn.google')} onPress={() => familySignIn('google')} />
      <Button testID="sign-in-email" kind="secondary" icon="✉️" label={t('signIn.email')} onPress={() => familySignIn('email')} />

      <SectionHeader title={t('signIn.helper')} />
      <Card>
        <TextField testID="sign-in-phone" label={t('signIn.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad"
          placeholder="+65 8111 2222" error={errorFor('phone')} />
        {otpSent ? (
          <>
            <AppText testID="sign-in-otp-hint" color={colors.info}>{t('signIn.codeSent', { code: DEMO_OTP })}</AppText>
            <TextField testID="sign-in-otp" label={t('signIn.otp')} value={otp} onChangeText={setOtp} keyboardType="number-pad" error={errorFor('otp')} />
            <Button testID="sign-in-verify" label={t('signIn.verify')} onPress={verifyOtp} />
          </>
        ) : (
          <Button testID="sign-in-send-otp" label={t('signIn.sendCode')} icon="📱" onPress={sendOtp} />
        )}
      </Card>

      <SectionHeader title={t('signIn.join')} />
      <Card>
        <AppText variant="caption" muted>{t('signIn.joinHint')}</AppText>
        <TextField testID="sign-in-code" label={t('signIn.inviteCode')} value={code} onChangeText={setCode} placeholder="ABCD-2345" error={errorFor('code')} />
        <Button testID="sign-in-join" icon="🔳" label={t('signIn.joinButton')} onPress={join} />
      </Card>
    </Screen>
  );
}
