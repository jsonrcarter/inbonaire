import { translations } from './translations';
import { devWarn } from '@/lib/debug-log';

// Utility to recursively find all translation keys in the English translations
export function getAllTranslationKeys(obj: any, prefix = ''): string[] {
  let keys: string[] = [];
  
  for (const key in obj) {
    const currentPath = prefix ? `${prefix}.${key}` : key;
    
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      keys = [...keys, ...getAllTranslationKeys(obj[key], currentPath)];
    } else {
      keys.push(currentPath);
    }
  }
  
  return keys;
}

// Utility to check if a translation path exists in a language
export function hasTranslation(path: string, lang: string): boolean {
  const keys = path.split('.');
  let current: any = translations[lang as keyof typeof translations];
  
  for (const key of keys) {
    if (!current || !current[key]) {
      return false;
    }
    current = current[key];
  }
  
  return true;
}

// Utility to find missing translations
export function findMissingTranslations(sourceLang = 'en'): Record<string, string[]> {
  const sourceKeys = getAllTranslationKeys(translations[sourceLang as keyof typeof translations]);
  const langs = Object.keys(translations);
  const result: Record<string, string[]> = {};
  
  langs.forEach(lang => {
    if (lang === sourceLang) return;
    
    const missingKeys = sourceKeys.filter(key => !hasTranslation(key, lang));
    if (missingKeys.length > 0) {
      result[lang] = missingKeys;
    }
  });
  
  return result;
}

// Function to log missing translations during development
export function logMissingTranslations(): void {
  if (import.meta.env.DEV) {
    const missing = findMissingTranslations();
    const totalMissing = Object.values(missing).reduce((sum, arr) => sum + arr.length, 0);
    
    if (totalMissing > 0) {
      devWarn(`🌐 Missing ${totalMissing} translations across ${Object.keys(missing).length} languages.`);
      // eslint-disable-next-line no-console -- intentional dev-only debug aid inside DEV-gated block
      console.table(
        Object.entries(missing).map(([lang, keys]) => ({
          Language: lang,
          'Missing Keys': keys.length,
          'Sample Keys': keys.slice(0, 3).join(', ') + (keys.length > 3 ? '...' : '')
        }))
      );
    }
  }
}

// Format functions for dates and numbers based on locale
export function formatDate(date: Date, lang: string): string {
  const localeMap: Record<string, string> = {
    en: 'en-US',
    nl: 'nl-NL',
    es: 'es-ES',
    pap: 'pap-CW' // Fallback to Curaçao locale for Papiamentu
  };
  
  const locale = localeMap[lang] || 'en-US';
  
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(date);
}

export function formatCurrency(amount: number, lang: string): string {
  const currencyMap: Record<string, string> = {
    en: 'USD',
    nl: 'EUR',
    es: 'USD',
    pap: 'USD'
  };
  
  const localeMap: Record<string, string> = {
    en: 'en-US',
    nl: 'nl-NL',
    es: 'es-ES',
    pap: 'nl-NL' // Fallback to Dutch for Papiamentu
  };
  
  const currency = currencyMap[lang] || 'USD';
  const locale = localeMap[lang] || 'en-US';
  
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency
  }).format(amount);
}