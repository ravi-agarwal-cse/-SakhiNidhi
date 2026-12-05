import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import hi from './hi.json';
import sat from './sat.json';
import ho from './ho.json';
import mun from './mun.json';

export const LANGUAGE_CODES = Object.freeze(['hi', 'en', 'sat', 'ho', 'mun']);
export const LANGUAGE_CONFIG = Object.freeze({
  hi: { label: 'हिन्दी', nativeName: 'हिन्दी', script: 'Devanagari', speechLocale: 'hi-IN' },
  en: { label: 'EN', nativeName: 'English', script: 'Latin', speechLocale: 'en-IN' },
  sat: { label: 'ᱥᱟᱱᱛᱟᱲᱤ', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', script: 'Ol Chiki', speechLocale: 'sat-IN' },
  ho: { label: 'ᱦᱳ (Ho)', nativeName: 'Ho', script: 'Confirm with language reviewers', speechLocale: 'ho-IN' },
  mun: { label: 'ᱢᱩᱱᱰᱟᱨᱤ', nativeName: 'Mundari', script: 'Confirm with language reviewers', speechLocale: 'mun-IN' }
});

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  sat: { translation: sat },
  ho: { translation: ho },
  mun: { translation: mun }
};

function getLanguageStorage() {
  // Access the standard global binding first. This keeps browser and WebView
  // behavior aligned with callers that read `localStorage` directly, while
  // still tolerating restricted/private browsing contexts.
  try {
    if (typeof localStorage !== 'undefined') {
      const storage = localStorage;
      if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
        return storage;
      }
    }
  } catch {
    // Fall through to the guarded globalThis lookup below.
  }

  try {
    const storage = globalThis.window?.localStorage ?? globalThis.localStorage;
    return storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function'
      ? storage
      : null;
  } catch {
    return null;
  }
}

function readSavedLanguage() {
  try {
    const value = getLanguageStorage()?.getItem('sakhinidhi_lang') ?? null;
    return LANGUAGE_CODES.includes(value) ? value : 'hi';
  } catch {
    return 'hi';
  }
}

function applyLanguageDocumentState(language) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const code = LANGUAGE_CODES.includes(language) ? language : 'hi';
  const classes = LANGUAGE_CODES.map(item => `lang-${item}`);
  document.documentElement.classList.remove(...classes);
  document.documentElement.classList.add(`lang-${code}`);
  document.documentElement.lang = code;
  if (document.body?.classList) {
    document.body.classList.remove(...classes);
    document.body.classList.add(`lang-${code}`);
  }
}

const savedLang = readSavedLanguage();

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: savedLang,
    supportedLngs: LANGUAGE_CODES,
    fallbackLng: ['hi', 'en'],
    load: 'currentOnly',
    interpolation: { escapeValue: false },
    react: { useSuspense: false }
  });

applyLanguageDocumentState(savedLang);
i18n.on('languageChanged', applyLanguageDocumentState);

/** Change language immediately and persist it on this browser/device. */
export function changeAppLanguage(language) {
  const code = LANGUAGE_CODES.includes(language) ? language : 'hi';

  // Persist synchronously so navigation, reloads, and existing callers that do
  // not await this function all observe the selected language immediately.
  try {
    const storage = getLanguageStorage();
    if (storage) storage.setItem('sakhinidhi_lang', code);
  } catch (error) {
    console.warn('Could not persist language preference:', error);
  }

  applyLanguageDocumentState(code);
  return i18n.changeLanguage(code).then(() => code);
}

export function getSavedAppLanguage() {
  return readSavedLanguage();
}

export default i18n;
