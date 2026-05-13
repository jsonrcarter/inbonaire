import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguage } from '@/hooks/use-language';
import { findMissingTranslations, getAllTranslationKeys } from '@/lib/i18n/validation';
import { Language, translations } from '@/lib/i18n/translations';

export function TranslationDebugger() {
  const [isOpen, setIsOpen] = useState(false);
  const [missingTranslations, setMissingTranslations] = useState<Record<string, string[]>>({});
  const [totalMissing, setTotalMissing] = useState(0);
  const { language, languages } = useLanguage();

  useEffect(() => {
    if (isOpen) {
      const missing = findMissingTranslations();
      setMissingTranslations(missing);
      setTotalMissing(Object.values(missing).reduce((sum, arr) => sum + arr.length, 0));
    }
  }, [isOpen, language]);

  // Only show in development mode
  if (import.meta.env.PROD) {
    return null;
  }

  return (
    <>
      <Button 
        size="sm" 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-50 bg-yellow-500 hover:bg-yellow-600 text-black"
      >
        🌐 {totalMissing > 0 ? `${totalMissing} Missing Translations` : 'Check Translations'}
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl h-[80vh]">
          <DialogHeader>
            <DialogTitle>Translation Debugger</DialogTitle>
            <DialogDescription>
              Check for missing translations and ensure all languages have complete coverage.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="missing">
            <TabsList className="grid grid-cols-2">
              <TabsTrigger value="missing">Missing Translations</TabsTrigger>
              <TabsTrigger value="all">All Translation Keys</TabsTrigger>
            </TabsList>

            <TabsContent value="missing" className="h-[calc(80vh-12rem)]">
              {Object.keys(missingTranslations).length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-green-500 font-semibold">All translations are complete! 🎉</p>
                </div>
              ) : (
                <ScrollArea className="h-full">
                  {Object.entries(missingTranslations).map(([lang, keys]) => (
                    <div key={lang} className="mb-6">
                      <h3 className="text-lg font-semibold mb-2 flex items-center">
                        {languages.find(l => l.code === lang)?.flag} {languages.find(l => l.code === lang)?.name} 
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                          ({keys.length} missing)
                        </span>
                      </h3>
                      <ul className="space-y-1">
                        {keys.map(key => (
                          <li key={key} className="text-sm py-1 border-b border-border">
                            <code className="bg-muted px-1 py-0.5 rounded">{key}</code>
                            <div className="text-xs text-muted-foreground mt-1">
                              English: <span className="text-primary">{getNestedValue(translations.en, key)}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </ScrollArea>
              )}
            </TabsContent>

            <TabsContent value="all" className="h-[calc(80vh-12rem)]">
              <ScrollArea className="h-full">
                <div className="space-y-2">
                  {getAllTranslationKeys(translations.en).map(key => (
                    <div key={key} className="text-sm py-2 border-b border-border">
                      <code className="bg-muted px-1 py-0.5 rounded">{key}</code>
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        {languages.map(lang => (
                          <div key={lang.code} className="text-xs flex items-start gap-1">
                            <span className="flex-shrink-0">{lang.flag}</span>
                            <span className={hasTranslation(key, lang.code) ? 'text-green-500' : 'text-red-500'}>
                              {hasTranslation(key, lang.code) 
                                ? getNestedValue(translations[lang.code as keyof typeof translations], key) 
                                : 'Missing'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Helper function to get a nested value from an object using a dot-notation path
function getNestedValue(obj: any, path: string): string {
  const keys = path.split('.');
  let current = obj;
  
  for (const key of keys) {
    if (current && typeof current === 'object' && key in current) {
      current = current[key as keyof typeof current];
    } else {
      return 'undefined';
    }
  }
  
  return typeof current === 'string' ? current : JSON.stringify(current);
}

// Check if a translation exists for a given key and language
function hasTranslation(key: string, lang: string): boolean {
  const keys = key.split('.');
  let current: any = translations[lang as keyof typeof translations];
  
  for (const k of keys) {
    if (!current || typeof current !== 'object') {
      return false;
    }
    // Safe access with any type
    current = current[k as keyof typeof current];
    if (current === undefined) {
      return false;
    }
  }
  
  return true;
}