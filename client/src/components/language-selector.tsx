import React from 'react';
import { useLanguage } from '@/hooks/use-language';
import { Language } from '@/lib/i18n/translations';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Check, Globe } from "lucide-react";

interface LanguageSelectorProps {
  variant?: 'dropdown' | 'buttons' | 'minimal';
  buttonClassName?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'dropdown',
  buttonClassName = ''
}) => {
  const { language, setLanguage, languages, t } = useLanguage();
  
  // Get current language object
  const currentLanguage = languages.find(lang => lang.code === language);
  
  // Handle language change
  const handleChangeLanguage = (code: Language) => {
    setLanguage(code);
  };
  
  // Dropdown variant
  if (variant === 'dropdown') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="outline" 
            size="sm" 
            className={`flex items-center gap-2 ${buttonClassName}`}
          >
            <Globe className="h-4 w-4" />
            <span className="mr-1">{currentLanguage?.flag}</span>
            <span>{currentLanguage?.nativeName}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {languages.map((lang) => (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => handleChangeLanguage(lang.code)}
              className="flex items-center gap-2"
            >
              <span className="mr-1">{lang.flag}</span>
              <span>{lang.nativeName}</span>
              {language === lang.code && (
                <Check className="h-4 w-4 ml-auto" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  
  // Buttons variant
  if (variant === 'buttons') {
    return (
      <div className="flex flex-wrap gap-2">
        {languages.map((lang) => (
          <Button
            key={lang.code}
            variant={language === lang.code ? "default" : "outline"}
            size="sm"
            onClick={() => handleChangeLanguage(lang.code)}
            className="flex items-center gap-1"
          >
            <span>{lang.flag}</span>
            <span>{lang.nativeName}</span>
          </Button>
        ))}
      </div>
    );
  }
  
  // Minimal variant (just flag icons)
  return (
    <div className="flex gap-2">
      {languages.map((lang) => (
        <Button
          key={lang.code}
          variant={language === lang.code ? "default" : "ghost"}
          size="icon"
          onClick={() => handleChangeLanguage(lang.code)}
          className={`w-8 h-8 rounded-full flex items-center justify-center ${buttonClassName}`}
          title={lang.name}
        >
          <span className="text-lg">{lang.flag}</span>
        </Button>
      ))}
    </div>
  );
};