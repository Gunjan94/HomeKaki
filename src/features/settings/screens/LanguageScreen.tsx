import { initI18n, useT } from '@/core/i18n';
import { LANGUAGES, type LanguageCode } from '@/core/i18n/languages';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { AppText, Card, ListRow, Pill, Screen } from '@/core/ui';
import { NavTitle } from '@/features/household/components/NavTitle';

/** A5 — each person picks their own app language; it never changes anyone else's. */
export function LanguageScreen() {
  const { t } = useT('settings');
  const me = useCurrentMember();
  const setLanguage = useSession((s) => s.setLanguage);
  const pick = (code: LanguageCode) => {
    if (!me) return;
    setLanguage(me.id, code);
    initI18n(code);
  };
  return (
    <Screen title={t('language.title')} testID="language-screen">
      <NavTitle title={t('language.title')} />
      <AppText muted>{t('language.hint')}</AppText>
      <Card>
        {LANGUAGES.map((l) => (
          <ListRow
            key={l.code}
            testID={`language-${l.code}`}
            title={l.nativeName}
            subtitle={l.englishName}
            right={me?.language === l.code ? <Pill label="✓" tone="success" /> : undefined}
            onPress={() => pick(l.code)}
          />
        ))}
      </Card>
    </Screen>
  );
}
