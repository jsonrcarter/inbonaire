import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  Language,
  getDefaultLanguage,
  getTranslation,
  TranslationPath,
  LanguageOption,
  languages
} from '@/lib/i18n/translations';
import { formatDate, formatCurrency, logMissingTranslations } from '@/lib/i18n/validation';

// Define context shape with enhanced functionalities
interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (path: TranslationPath, defaultValue?: string) => string;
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

// Provider component
export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  // Initialize with default language
  const [language, setLanguageState] = useState<Language>(getDefaultLanguage());
  const [isRTL, setIsRTL] = useState<boolean>(rtlLanguages.includes(language));

  // Enhanced translation function with default value option
  const t = (path: TranslationPath, defaultValue?: string): string => {
    const translation = getTranslation(path, language);
    // If the translation returns the last key segment, it means it wasn't found
    if (translation === path.split('.').pop() && defaultValue) {
      return defaultValue;
    }
    return translation;
  };

  // Date formatter based on current language
  const formatDateWithLang = (date: Date): string => {
    return formatDate(date, language);
  };

  // Currency formatter based on current language
  const formatCurrencyWithLang = (amount: number): string => {
    return formatCurrency(amount, language);
  };

  // Set language and save to localStorage
  const setLanguage = (newLanguage: Language) => {
    localStorage.setItem('language', newLanguage);
    setLanguageState(newLanguage);
    setIsRTL(rtlLanguages.includes(newLanguage));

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
    if (savedLanguage && savedLanguage !== language) {
      setLanguage(savedLanguage);
    }
  }, []);

  // Apply user's preferred language from profile  
  useEffect(() => {
    if (user?.preferredLanguage && user.preferredLanguage !== language) {
      setLanguage(user.preferredLanguage);
    }
  }, [user?.preferredLanguage]);

  // Provide context value
  const contextValue: LanguageContextType = {
    language,
    setLanguage,
    t,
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