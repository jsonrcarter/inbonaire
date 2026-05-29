import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import {
  Language,
  getDefaultLanguage,
  getTranslation,
  TranslationPath,
  LanguageOption,
  languages
} from '@/lib/i18n/translations';
import { apiRequest } from '@/lib/queryClient';
import { formatDate, formatCurrency, logMissingTranslations } from '@/lib/i18n/validation';

// Translation cache for dynamic translations
const dynamicTranslationCache = new Map<string, string>();

// Define context shape with enhanced functionalities
interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (path: TranslationPath, defaultValue?: string) => string;
  translateText: (text: string) => string;
  translateAsync: (text: string) => Promise<string>;
  formatDate: (date: Date) => string;
  formatCurrency: (amount: number) => string;
  isRTL: boolean;
  languages: LanguageOption[];
}

// Create context with default values
const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  t: (path, defaultValue) => defaultValue || path,
  translateText: (text) => text,
  translateAsync: async (text) => text,
  formatDate: () => '',
  formatCurrency: () => '',
  isRTL: false,
  languages: []
});

// Props for the LanguageProvider component
interface LanguageProviderProps {
  children: ReactNode;
}

// RTL languages
const rtlLanguages: Language[] = []; // Add RTL languages like Arabic or Hebrew when needed

// Pending translations for batching - each entry captures its target language
let pendingTranslations: { text: string; targetLanguage: string; resolve: (value: string) => void }[] = [];
let batchTimeout: ReturnType<typeof setTimeout> | null = null;

// Batch translate function to optimize API calls
async function batchTranslate(texts: string[], targetLanguage: string): Promise<string[]> {
  if (targetLanguage === 'en') {
    return texts;
  }
  
  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts, targetLanguage, sourceLanguage: 'en' })
    });
    
    if (!response.ok) {
      console.error('Translation API error:', response.statusText);
      return texts;
    }
    
    const data = await response.json();
    return data.translations || texts;
  } catch (error) {
    console.error('Translation failed:', error);
    return texts;
  }
}

// Process pending translations grouped by target language
async function processPendingTranslations() {
  if (pendingTranslations.length === 0) return;
  
  const toProcess = [...pendingTranslations];
  pendingTranslations = [];
  
  // Group by target language to handle rapid language switches correctly
  const groupedByLanguage = new Map<string, typeof toProcess>();
  toProcess.forEach(pending => {
    const group = groupedByLanguage.get(pending.targetLanguage) || [];
    group.push(pending);
    groupedByLanguage.set(pending.targetLanguage, group);
  });
  
  const langEntries = Array.from(groupedByLanguage.entries());
  for (const [targetLanguage, group] of langEntries) {
    const texts = group.map((p: { text: string; targetLanguage: string; resolve: (value: string) => void }) => p.text);
    const translations = await batchTranslate(texts, targetLanguage);
    
    group.forEach((pending: { text: string; targetLanguage: string; resolve: (value: string) => void }, index: number) => {
      const translation = translations[index] || pending.text;
      const cacheKey = `${pending.text}:en:${targetLanguage}`;
      dynamicTranslationCache.set(cacheKey, translation);
      pending.resolve(translation);
    });
  }
}

// Provider component
export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  // Initialize with default language
  const [language, setLanguageState] = useState<Language>(getDefaultLanguage());
  const [isRTL, setIsRTL] = useState<boolean>(rtlLanguages.includes(language));
  const languageRef = useRef(language);
  
  // Keep ref in sync with state
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Enhanced translation function with default value option
  const t = (path: TranslationPath, defaultValue?: string): string => {
    const translation = getTranslation(path, language);
    // If the translation returns the last key segment, it means it wasn't found
    if (translation === path.split('.').pop() && defaultValue) {
      return defaultValue;
    }
    return translation;
  };

  // Synchronous translate that returns cached value or original
  const translateText = useCallback((text: string): string => {
    if (language === 'en' || !text) return text;
    
    const cacheKey = `${text}:en:${language}`;
    const cached = dynamicTranslationCache.get(cacheKey);
    
    if (cached) return cached;
    
    // Trigger async translation in background
    translateAsync(text);
    
    return text; // Return original while translation loads
  }, [language]);

  // Async translate that batches requests
  const translateAsync = useCallback((text: string): Promise<string> => {
    const currentLang = languageRef.current;
    if (currentLang === 'en' || !text) {
      return Promise.resolve(text);
    }
    
    const cacheKey = `${text}:en:${currentLang}`;
    const cached = dynamicTranslationCache.get(cacheKey);
    
    if (cached) {
      return Promise.resolve(cached);
    }
    
    return new Promise((resolve) => {
      // Capture target language at time of request to handle rapid switches
      pendingTranslations.push({ text, targetLanguage: currentLang, resolve });
      
      // Debounce batch processing
      if (batchTimeout) clearTimeout(batchTimeout);
      batchTimeout = setTimeout(() => {
        processPendingTranslations();
      }, 50); // 50ms debounce to batch multiple translations
    });
  }, []);

  // Date formatter based on current language
  const formatDateWithLang = (date: Date): string => {
    return formatDate(date, language);
  };

  // Currency formatter based on current language
  const formatCurrencyWithLang = (amount: number): string => {
    return formatCurrency(amount, language);
  };

  // Set language and save to localStorage + DB
  const setLanguage = (newLanguage: Language) => {
    localStorage.setItem('language', newLanguage);
    setLanguageState(newLanguage);
    setIsRTL(rtlLanguages.includes(newLanguage));

    // Persist to DB (fire-and-forget, failure is non-critical)
    apiRequest('PATCH', '/api/user/profile', { preferredLanguage: newLanguage }).catch((err: unknown) => {
      console.error('[use-language] Failed to sync language preference to server:', err);
    });

    // Update HTML lang attribute for accessibility
    document.documentElement.setAttribute('lang', newLanguage);

    // Set RTL attribute on HTML for RTL languages
    if (rtlLanguages.includes(newLanguage)) {
      document.documentElement.setAttribute('dir', 'rtl');
      document.body.classList.add('rtl');
    } else {
      document.documentElement.setAttribute('dir', 'ltr');
      document.body.classList.remove('rtl');
    }
  };

  // Set initial HTML lang and dir attributes
  useEffect(() => {
    document.documentElement.setAttribute('lang', language);

    // Set RTL direction if needed
    if (rtlLanguages.includes(language)) {
      document.documentElement.setAttribute('dir', 'rtl');
      document.body.classList.add('rtl');
    } else {
      document.documentElement.setAttribute('dir', 'ltr');
      document.body.classList.remove('rtl');
    }

    // Log missing translations in development mode
    if (import.meta.env.DEV) {
      logMissingTranslations();
    }
  }, [language]);

  useEffect(() => {
    const savedLanguage = localStorage.getItem('language');
    if (savedLanguage && languages.some(lang => lang.code === savedLanguage) && savedLanguage !== language) {
      setLanguage(savedLanguage as Language);
    }
  }, [language]);

  // Initialize language from DB on mount (fallback to localStorage)
  useEffect(() => {
    fetch('/api/user', { credentials: 'include' })
      .then(res => res.ok ? res.json() : null)
      .then(user => {
        if (user && user.preferredLanguage && languages.some(lang => lang.code === user.preferredLanguage)) {
          const dbLang = user.preferredLanguage as Language;
          if (dbLang !== languageRef.current) {
            localStorage.setItem('language', dbLang);
            setLanguageState(dbLang);
            setIsRTL(rtlLanguages.includes(dbLang));
            document.documentElement.setAttribute('lang', dbLang);
            if (rtlLanguages.includes(dbLang)) {
              document.documentElement.setAttribute('dir', 'rtl');
              document.body.classList.add('rtl');
            } else {
              document.documentElement.setAttribute('dir', 'ltr');
              document.body.classList.remove('rtl');
            }
          }
        }
      })
      .catch(() => {});
  }, []);

  // Provide context value
  const contextValue: LanguageContextType = {
    language,
    setLanguage,
    t,
    translateText,
    translateAsync,
    formatDate: formatDateWithLang,
    formatCurrency: formatCurrencyWithLang,
    isRTL,
    languages
  };

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
};

// Custom hook for using the language context
export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);

  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }

  return context;
};