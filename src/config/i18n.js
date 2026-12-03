import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';

// Dec 2026: the site speaks English everywhere by default. A language picked before
// that date is reset once; people can still choose another one in Settings.
try {
  if (!localStorage.getItem('nothi-lang-en-2026-12')) {
    localStorage.setItem('digilab-lang', 'en');
    localStorage.setItem('nothi-lang-en-2026-12', '1');
  }
} catch { /* private mode */ }

i18n
  .use(LanguageDetector)
  .use(resourcesToBackend((language, namespace) => import(`../locales/${language}.json`)))
  .use(initReactI18next)
  .init({
    fallbackLng: 'en',
    supportedLngs: ['en', 'fr', 'es'],
    detection: {
      order: ['localStorage'],
      lookupLocalStorage: 'digilab-lang',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  });

// Set document direction for RTL languages
const rtlLanguages = ['ar'];
const updateDirection = (lng) => {
  const dir = rtlLanguages.includes(lng) ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('dir', dir);
  // Dates and numbers follow the site language, not the browser's
  document.documentElement.setAttribute('lang', (lng || 'en').split('-')[0]);
};

const currentLang = localStorage.getItem('digilab-lang') || 'en';
updateDirection(currentLang);

i18n.on('languageChanged', (lng) => {
  localStorage.setItem('digilab-lang', lng);
  updateDirection(lng);
});

export const languages = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
];

export default i18n;
