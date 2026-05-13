import React, { createContext, useContext, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useLanguage } from './use-language';
import { useToast } from './use-toast';

// Supported languages for translation
export const TRANSLATION_LANGUAGES = {
  'en': { name: 'English', nativeName: 'English', flag: '🇺🇸' },
  'es': { name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  'nl': { name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱' },
  'pt': { name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹' },
  'fr': { name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  'de': { name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
  'it': { name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹' },
  'zh': { name: 'Chinese', nativeName: '中文', flag: '🇨🇳' },
  'ja': { name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  'ko': { name: 'Korean', nativeName: '한국어', flag: '🇰🇷' },
  'ar': { name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦' },
  'ru': { name: 'Russian', nativeName: 'Русский', flag: '🇷🇺' },
  'hi': { name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
  'th': { name: 'Thai', nativeName: 'ไทย', flag: '🇹🇭' },
  'vi': { name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳' },
  'tr': { name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷' },
  'pl': { name: 'Polish', nativeName: 'Polski', flag: '🇵🇱' },
  'sv': { name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪' },
  'da': { name: 'Danish', nativeName: 'Dansk', flag: '🇩🇰' },
  'no': { name: 'Norwegian', nativeName: 'Norsk', flag: '🇳🇴' }
};

interface TranslationContextType {
  translationEnabled: boolean;
  toggleTranslation: () => void;
  translateText: (text: string, targetLang?: string) => Promise<string>;
  getSupportedLanguages: () => typeof TRANSLATION_LANGUAGES;
  isTranslating: boolean;
  translationStats: {
    cacheSize: number;
    supportedLanguages: string[];
  } | null;
}

const TranslationContext = createContext<TranslationContextType | null>(null);

export function TranslationProvider({ children }: { children: React.ReactNode }) {
  const [translationEnabled, setTranslationEnabled] = useState(true);
  const [isTranslating, setIsTranslating] = useState(false);
  const { language: currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get translation cache stats
  const { data: translationStats } = useQuery({
    queryKey: ['/api/translation/stats'],
    queryFn: () => apiRequest('GET', '/api/translation/stats').then(res => res.json()),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Translation mutation
  const translateMutation = useMutation({
    mutationFn: async ({ text, targetLang, context }: { 
      text: string; 
      targetLang: string; 
      context?: string; 
    }) => {
      const res = await apiRequest('POST', '/api/translation/translate', {
        text,
        targetLanguage: targetLang,
        context
      });
      return res.json();
    },
    onError: (error: any) => {
      toast({
        title: "Translation Failed",
        description: error.message || "Unable to translate content. Please try again.",
        variant: "destructive",
      });
    },
  });

  const toggleTranslation = () => {
    setTranslationEnabled(!translationEnabled);
    
    // Clear cached queries when toggling translation
    queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
    queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
    queryClient.invalidateQueries({ queryKey: ['/api/events'] });
    
    toast({
      title: translationEnabled ? "Translation Disabled" : "Translation Enabled",
      description: translationEnabled 
        ? "Content will show in original language" 
        : "Content will be automatically translated",
    });
  };

  const translateText = async (text: string, targetLang?: string): Promise<string> => {
    if (!translationEnabled || !text?.trim()) {
      return text;
    }

    const targetLanguage = targetLang || currentLanguage;
    
    if (targetLanguage === 'en') {
      return text; // No translation needed for English
    }

    try {
      setIsTranslating(true);
      const result = await translateMutation.mutateAsync({
        text,
        targetLang: targetLanguage,
      });
      return result.translatedText || text;
    } catch (error) {
      console.error('Translation error:', error);
      return text; // Return original text on error
    } finally {
      setIsTranslating(false);
    }
  };

  const getSupportedLanguages = () => TRANSLATION_LANGUAGES;

  // Load translation preference from localStorage
  useEffect(() => {
    const savedPreference = localStorage.getItem('translationEnabled');
    if (savedPreference !== null) {
      setTranslationEnabled(JSON.parse(savedPreference));
    }
  }, []);

  // Save translation preference to localStorage
  useEffect(() => {
    localStorage.setItem('translationEnabled', JSON.stringify(translationEnabled));
  }, [translationEnabled]);

  return (
    <TranslationContext.Provider
      value={{
        translationEnabled,
        toggleTranslation,
        translateText,
        getSupportedLanguages,
        isTranslating: isTranslating || translateMutation.isPending,
        translationStats,
      }}
    >
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }
  return context;
}

export default useTranslation;