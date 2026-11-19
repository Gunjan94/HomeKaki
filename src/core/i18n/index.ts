/* eslint-disable import/no-named-as-default-member -- i18next's documented API is the default instance */
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import { DEFAULT_LANGUAGE, type LanguageCode } from './languages';
import { NAMESPACES, resources, type Namespace } from './resources';

let initialised = false;

export function initI18n(language: LanguageCode = DEFAULT_LANGUAGE): typeof i18n {
  if (!initialised) {
    void i18n.use(initReactI18next).init({
      resources,
      lng: language,
      fallbackLng: 'en',
      ns: [...NAMESPACES],
      defaultNS: 'common',
      interpolation: { escapeValue: false },
      returnNull: false,
      initAsync: false,
    });
    initialised = true;
  } else if (i18n.language !== language) {
    void i18n.changeLanguage(language);
  }
  return i18n;
}

/** Typed-ish translation hook scoped to a namespace (falls back to `common`). */
export function useT(ns: Namespace = 'common') {
  return useTranslation([ns, 'common']);
}

export { i18n };
