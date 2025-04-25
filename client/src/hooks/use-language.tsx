import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  Language,
  getDefaultLanguage,
  getTranslation,
  TranslationPath,
  LanguageOption,
  languages
} from '@/lib/i18n/translations';

// Define context shape
interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (path: TranslationPath) => string;
  languages: LanguageOption[];
}

// Create context with default values
const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  t: (path) => path,
  languages: []
});

// Props for the LanguageProvider component
interface LanguageProviderProps {
  children: ReactNode;
}

// Provider component
export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  // Initialize with default language
  const [language, setLanguageState] = useState<Language>(getDefaultLanguage());
  
  // Translation function
  const t = (path: TranslationPath): string => getTranslation(path, language);
  
  // Set language and save to localStorage
  const setLanguage = (newLanguage: Language) => {
    localStorage.setItem('language', newLanguage);
    setLanguageState(newLanguage);
    
    // Update HTML lang attribute for accessibility
    document.documentElement.setAttribute('lang', newLanguage);
  };
  
  // Set initial HTML lang attribute
  useEffect(() => {
    document.documentElement.setAttribute('lang', language);
  }, []);
  
  // Provide context value
  const contextValue: LanguageContextType = {
    language,
    setLanguage,
    t,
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