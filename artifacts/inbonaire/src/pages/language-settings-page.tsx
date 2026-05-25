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
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Globe } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function LanguageSettingsPage() {
  const [, navigate] = useLocation();
  const { user, isLoading } = useAuth();
  const { language, setLanguage, languages, t, isRTL, formatDate, formatCurrency } = useLanguage();
  const [currentTab, setCurrentTab] = useState("language");
  
  // Sample date and currency for preview
  const today = new Date();
  const samplePrice = 24.99;
  
  // Redirect to auth if not signed in (wait for loading to complete first)
  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/auth");
    }
  }, [user, isLoading, navigate]);
  
  return (
    <div className={`min-h-screen bg-background pb-nav-safe ${isRTL ? 'rtl' : 'ltr'}`}>
      <AppHeader 
        title={t("profile.language")} 
        showBackButton 
        showSearch={false} 
      />
      
      <div className="container mx-auto px-4 py-6">
        <Tabs defaultValue="language" onValueChange={setCurrentTab} value={currentTab}>
          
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
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}