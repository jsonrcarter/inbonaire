import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { 
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Globe } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function LanguageSettingsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { language, setLanguage, languages, t } = useLanguage();
  
  // Redirect to auth if not signed in
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);
  
  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <AppHeader 
        title={t("profile.language")} 
        showBackButton 
        showSearch={false} 
      />
      
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("languages.selectLanguage")}</CardTitle>
            <CardDescription>
              {t("profile.language")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {languages.map((lang) => (
                <div key={lang.code}>
                  <Button
                    variant={language === lang.code ? "default" : "outline"}
                    className="w-full justify-start h-12 mb-2"
                    onClick={() => setLanguage(lang.code)}
                  >
                    <div className="flex items-center w-full">
                      <span className="text-lg mr-2">{lang.flag}</span>
                      <div className="flex-1">
                        <div className="font-medium">{lang.nativeName}</div>
                        <div className="text-xs text-muted-foreground">{lang.name}</div>
                      </div>
                      {language === lang.code && (
                        <Check className="h-5 w-5" />
                      )}
                    </div>
                  </Button>
                  {lang.code !== languages[languages.length - 1].code && (
                    <Separator className="my-1" />
                  )}
                </div>
              ))}
            </div>
            
            <div className="mt-6 flex items-center text-sm text-muted-foreground">
              <Globe className="h-4 w-4 mr-2" />
              <p>{t("profile.language")}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}