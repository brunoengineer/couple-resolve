import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@shared/types.ts';

import en from './en.json';
import ptBR from './pt-BR.json';

/** Portuguese devices get pt-BR; everything else gets English. */
export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'pt' ? 'pt-BR' : 'en';
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, 'pt-BR': { translation: ptBR } },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
