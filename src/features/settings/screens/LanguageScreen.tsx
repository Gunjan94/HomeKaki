import { initI18n, useT } from '@/core/i18n';
import { LANGUAGES, type LanguageCode } from '@/core/i18n/languages';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Icon, ListGroup, ListRow, Screen } from '@/core/ui';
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
    <Screen back title={t('language.title')} testID="language-screen">
      <NavTitle title={t('language.title')} />
      <AppText muted>{t('language.hint')}</AppText>
      <ListGroup>
        {LANGUAGES.map((l) => {
          const selected = me?.language === l.code;
          return (
            <ListRow
              key={l.code}
              large
              testID={`language-${l.code}`}
              title={l.nativeName}
              subtitle={l.englishName}
              accessibilityLabel={selected ? `${l.nativeName}, ${t('language.selected')}` : l.nativeName}
              right={selected ? <Icon name="check-circle" size={24} color={colors.primary} /> : undefined}
              onPress={() => pick(l.code)}
            />
          );
        })}
      </ListGroup>
    </Screen>
  );
}
