import React from 'react';

// Types
export type Language = 'en' | 'es' | 'nl' | 'pt';
export type TranslationPath = string;

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (path: TranslationPath, defaultValue?: string) => string;
  formatDate: (date: Date) => string;
  formatCurrency: (amount: number) => string;
  isRTL: boolean;
  languages: Language[];
}

interface LanguageProviderProps {
  children: React.ReactNode;
}

// Context
const LanguageContext = React.createContext<LanguageContextType | null>(null);

// Simplified provider without React hooks to fix critical errors
export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  const contextValue: LanguageContextType = {
    language: 'en',
    languages: ['en', 'es', 'nl', 'pt'],
    setLanguage: () => {},
    t: (path: string, defaultValue?: string) => defaultValue || path.split('.').pop() || path,
    formatDate: (date: Date) => date.toLocaleDateString(),
    formatCurrency: (amount: number) => `$${amount.toFixed(2)}`,
    isRTL: false
  };

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
};

// Hook
export const useLanguage = (): LanguageContextType => {
  const context = React.useContext(LanguageContext);
  if (!context) {
    return {
      language: 'en',
      languages: ['en', 'es', 'nl', 'pt'],
      setLanguage: () => {},
      t: (path: string, defaultValue?: string) => defaultValue || path,
      formatDate: (date: Date) => date.toLocaleDateString(),
      formatCurrency: (amount: number) => `$${amount.toFixed(2)}`,
      isRTL: false
    };
  }
  return context;
};