import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTranslation, TRANSLATION_LANGUAGES } from '@/hooks/use-translation';
import { useLanguage } from '@/hooks/use-language';
import { 
  Languages, 
  Globe, 
  Loader2, 
  Check, 
  Info,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TranslationToggleProps {
  className?: string;
  showLanguageSelector?: boolean;
  compact?: boolean;
}

export default function TranslationToggle({ 
  className, 
  showLanguageSelector = true,
  compact = false 
}: TranslationToggleProps) {
  const { 
    translationEnabled, 
    toggleTranslation, 
    isTranslating, 
    translationStats 
  } = useTranslation();
  
  const { language: currentLanguage, setLanguage: changeLanguage } = useLanguage();

  const currentLangInfo = TRANSLATION_LANGUAGES[currentLanguage as keyof typeof TRANSLATION_LANGUAGES];

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <Button
          variant={translationEnabled ? "default" : "outline"}
          size="sm"
          onClick={toggleTranslation}
          disabled={isTranslating}
          className="flex items-center gap-2"
        >
          {isTranslating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Languages className="h-4 w-4" />
          )}
          {translationEnabled ? "Auto-Translate ON" : "Auto-Translate OFF"}
        </Button>
        
        {showLanguageSelector && (
          <Select value={currentLanguage} onValueChange={changeLanguage}>
            <SelectTrigger className="w-auto">
              <SelectValue>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{currentLangInfo?.flag || '🌍'}</span>
                  <span className="hidden sm:inline">{currentLangInfo?.nativeName || 'Language'}</span>
                </div>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(TRANSLATION_LANGUAGES).map(([code, lang]) => (
                <SelectItem key={code} value={code}>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{lang.flag}</span>
                    <span>{lang.nativeName}</span>
                    <span className="text-muted-foreground">({lang.name})</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Globe className="h-5 w-5" />
          Instant Translation
          {translationEnabled && (
            <Badge variant="default" className="ml-auto">
              <Sparkles className="h-3 w-3 mr-1" />
              Active
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Translation Toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="font-medium">Auto-Translate Content</p>
            <p className="text-sm text-muted-foreground">
              Automatically translate business descriptions and content
            </p>
          </div>
          <Switch
            checked={translationEnabled}
            onCheckedChange={toggleTranslation}
            disabled={isTranslating}
          />
        </div>

        {/* Language Selector */}
        {showLanguageSelector && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Display Language</label>
            <Select value={currentLanguage} onValueChange={changeLanguage}>
              <SelectTrigger>
                <SelectValue>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{currentLangInfo?.flag || '🌍'}</span>
                    <span>{currentLangInfo?.nativeName || 'Language'}</span>
                    <span className="text-muted-foreground">({currentLangInfo?.name || 'Unknown'})</span>
                  </div>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {Object.entries(TRANSLATION_LANGUAGES).map(([code, lang]) => (
                  <SelectItem key={code} value={code}>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{lang.flag}</span>
                      <span>{lang.nativeName}</span>
                      <span className="text-muted-foreground">({lang.name})</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Translation Status */}
        {translationEnabled && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              {isTranslating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-primary">Translating content...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 text-green-500" />
                  <span className="text-green-600">Ready to translate</span>
                </>
              )}
            </div>

            {translationStats && (
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-muted-foreground">Cache Size</p>
                  <p className="font-medium">{translationStats.cacheSize} items</p>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">Languages</p>
                  <p className="font-medium">{translationStats.supportedLanguages?.length || 0} active</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Information Note */}
        <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
          <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-blue-700 dark:text-blue-300">
            <p className="font-medium mb-1">AI-Powered Translation</p>
            <p>
              Business descriptions are translated using advanced AI to maintain context and tone. 
              Business names and proper nouns are preserved in their original language.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}