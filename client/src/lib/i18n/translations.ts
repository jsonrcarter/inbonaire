import enTranslations from './en.json';
import nlTranslations from './nl.json';
import esTranslations from './es.json';
import papTranslations from './pap.json';
import zhTranslations from './zh.json';
import { devWarn } from '@/lib/debug-log';

// Define available languages
export type Language = 'en' | 'nl' | 'es' | 'pap' | 'zh';

// Define language option interface for the language selection dropdown
export interface LanguageOption {
  code: Language;
  name: string; 
  nativeName: string;
  flag: string; // Flag emoji or character
}

// Define available languages with metadata
export const languages: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'pap', name: 'Papiamentu', nativeName: 'Papiamentu', flag: '🇨🇼' },
  { code: 'zh', name: 'Mandarin Chinese', nativeName: '中文 (普通话)', flag: '🇨🇳' }
];

// Load translations based on language code
export const translations = {
  en: enTranslations,
  nl: nlTranslations,
  es: esTranslations,
  pap: papTranslations,
  zh: zhTranslations
};

// Get the default language from local storage or use browser's language
export const getDefaultLanguage = (): Language => {
  // Try to get from localStorage first
  const savedLanguage = localStorage.getItem('language') as Language;
  if (savedLanguage && Object.keys(translations).includes(savedLanguage)) {
    return savedLanguage;
  }
  
  // If no saved language, try to use browser's language
  const browserLang = navigator.language.split('-')[0];
  if (browserLang && Object.keys(translations).includes(browserLang as Language)) {
    return browserLang as Language;
  }
  
  // Default to English if nothing matches
  return 'en';
};

// Type for nested translation paths
export type TranslationPath = string;

// Get a translation using a path like "common.loading" from the current language
export const getTranslation = (path: TranslationPath, lang: Language): string => {
  const keys = path.split('.');
  let result: any = translations[lang];
  
  for (const key of keys) {
    if (result && result[key] !== undefined) {
      result = result[key];
    } else {
      devWarn(`Translation not found: ${path} in language ${lang}`);
      
      // Try to fall back to English
      if (lang !== 'en') {
        let fallback: any = translations['en'];
        let fallbackFound = true;
        
        for (const fbKey of keys) {
          if (fallback && fallback[fbKey] !== undefined) {
            fallback = fallback[fbKey];
          } else {
            fallbackFound = false;
            break;
          }
        }
        
        if (fallbackFound) {
          return fallback;
        }
      }
      
      // If all else fails, return the key itself
      return keys[keys.length - 1];
    }
  }
  
  return result;
};