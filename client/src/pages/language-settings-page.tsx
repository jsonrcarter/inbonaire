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
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Globe, Info, AlertCircle } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function LanguageSettingsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { language, setLanguage, languages, t, isRTL, formatDate, formatCurrency } = useLanguage();
  const [currentTab, setCurrentTab] = useState("language");
  
  // Sample date and currency for preview
  const today = new Date();
  const samplePrice = 24.99;
  
  // Redirect to auth if not signed in
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);
  
  return (
    <div className={`min-h-screen bg-background pb-16 ${isRTL ? 'rtl' : 'ltr'}`}>
      <AppHeader 
        title={t("profile.language")} 
        showBackButton 
        showSearch={false} 
      />
      
      <div className="container mx-auto px-4 py-6">
        <Tabs defaultValue="language" onValueChange={setCurrentTab} value={currentTab}>
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="language">{t("profile.language")}</TabsTrigger>
            <TabsTrigger value="preview">{t("languages.preview", "Preview")}</TabsTrigger>
          </TabsList>
          
          <TabsContent value="language">
            <Card>
              <CardHeader>
                <CardTitle>{t("languages.selectLanguage")}</CardTitle>
                <CardDescription>
                  {t("languages.selectDescription", "Choose your preferred language for the application")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {languages.map((lang) => (
                    <div key={lang.code}>
                      <Button
                        variant={language === lang.code ? "default" : "outline"}
                        className="w-full justify-start h-12 mb-2"
                        onClick={() => {
                          setLanguage(lang.code);
                          // Briefly show the preview after changing language
                          setCurrentTab("preview");
                          setTimeout(() => setCurrentTab("language"), 2000);
                        }}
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
              </CardContent>
              <CardFooter className="flex flex-col items-start text-sm text-muted-foreground">
                <div className="flex items-center mb-2">
                  <Info className="h-4 w-4 mr-2" />
                  <p>{t("languages.appSupportInfo", "All application content will be displayed in your selected language when available.")}</p>
                </div>
                <Alert className="mt-4 w-full border bg-background">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>{t("languages.missingTranslationTitle", "Translation Notice")}</AlertTitle>
                  <AlertDescription>
                    {t("languages.missingTranslationDesc", "If translations are missing, English will be shown as a fallback. Help us improve by reporting any missing translations.")}
                  </AlertDescription>
                </Alert>
              </CardFooter>
            </Card>
          </TabsContent>
          
          <TabsContent value="preview">
            <Card>
              <CardHeader>
                <CardTitle>{t("languages.previewTitle", "Language Preview")}</CardTitle>
                <CardDescription>
                  {t("languages.previewDesc", "See how content will appear in your selected language")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">{t("languages.dateFormat", "Date Format")}</h3>
                    <p className="text-lg">{formatDate(today)}</p>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">{t("languages.currencyFormat", "Currency Format")}</h3>
                    <p className="text-lg">{formatCurrency(samplePrice)}</p>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">{t("languages.textDirection", "Text Direction")}</h3>
                    <p className="text-lg">{isRTL ? t("languages.rtl", "Right to Left (RTL)") : t("languages.ltr", "Left to Right (LTR)")}</p>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">{t("languages.commonPhrases", "Common Phrases")}</h3>
                    <ul className="space-y-2">
                      <li><strong>{t("common.loading")}</strong></li>
                      <li><strong>{t("common.viewAll")}</strong></li>
                      <li><strong>{t("common.cancel")}</strong></li>
                      <li><strong>{t("common.save")}</strong></li>
                      <li><strong>{t("auth.login")}</strong></li>
                    </ul>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button 
                  className="w-full" 
                  onClick={() => setCurrentTab("language")}
                >
                  {t("languages.backToSelection", "Back to Language Selection")}
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}