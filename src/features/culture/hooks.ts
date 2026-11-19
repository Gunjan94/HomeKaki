import type { TOptions } from 'i18next';
import { useMemo } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import type { CultureId } from '@/core/session/types';

import { effectivePacks } from './domain/packs';
import type { PackId, Translate } from './domain/types';
import { useCultureStore, type AcceptBy, type Actor } from './store';

const NONE: readonly CultureId[] = [];

export function useHouseholdCultures(): readonly PackId[] {
  return useSession((s) => s.household?.cultures ?? NONE);
}

export function useEnabledPacks(): PackId[] {
  const cultures = useHouseholdCultures();
  const enabled = useCultureStore((s) => s.enabledPacks);
  return useMemo(() => effectivePacks(enabled, cultures), [enabled, cultures]);
}

export function useCanConfigure(): boolean {
  return can(useCurrentRole(), 'culture.configure');
}

/**
 * The culture namespace as a plain `Translate` for the pure domain functions. `lang` is the language the
 * text actually comes out in: untranslated languages fall back to English, and generated tasks must say so.
 */
export function useCultureT(): { t: Translate; lang: string } {
  const { t, i18n } = useT('culture');
  const tr = useMemo<Translate>(() => (key, opts) => String(t(key, (opts ?? {}) as TOptions)), [t]);
  const bundle = i18n.getResourceBundle(i18n.language, 'culture') as object | undefined;
  return { t: tr, lang: bundle && Object.keys(bundle).length > 0 ? i18n.language : 'en' };
}

export function useActor(): Actor {
  const me = useCurrentMember();
  return useMemo(() => ({ id: me?.id ?? '', role: me?.role ?? 'viewer' }), [me?.id, me?.role]);
}

export function useAcceptBy(): AcceptBy {
  const { t, lang } = useCultureT();
  const { id: memberId, role } = useActor();
  return useMemo(() => ({ memberId, role, lang, t }), [memberId, role, lang, t]);
}
