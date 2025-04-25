import { useEffect } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useTheme } from "@/hooks/use-theme";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Moon, Sun } from "lucide-react";

export default function ThemeSettingsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  
  // Redirect to auth if not signed in
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);
  
  const isDarkMode = theme === 'dark';
  
  return (
    <div className="min-h-screen bg-background transition-colors duration-300 pb-16">
      <AppHeader 
        title="Display Settings" 
        showBackButton 
        showSearch={false} 
      />
      
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>Display Settings</CardTitle>
            <CardDescription>
              Customize how inBonaire appears on your device
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="flex items-center justify-between space-x-2">
                <div className="flex items-center space-x-4">
                  {isDarkMode ? (
                    <Moon className="h-5 w-5 text-primary" />
                  ) : (
                    <Sun className="h-5 w-5 text-primary" />
                  )}
                  <div>
                    <Label htmlFor="lights-off" className="text-base">Lights-Off</Label>
                    <p className="text-sm text-muted-foreground">
                      Use dark mode for a more comfortable viewing experience at night
                    </p>
                  </div>
                </div>
                <Switch
                  id="lights-off"
                  checked={isDarkMode}
                  onCheckedChange={toggleTheme}
                />
              </div>
              
              <div className="rounded-lg overflow-hidden bg-gradient-to-r from-background to-primary/10 p-4 border">
                <h3 className="text-sm font-medium mb-2">Theme Preview</h3>
                <div className="flex space-x-3">
                  <div className="h-12 w-12 rounded-md bg-primary flex items-center justify-center text-primary-foreground">
                    A
                  </div>
                  <div className="h-12 w-12 rounded-md bg-secondary flex items-center justify-center text-secondary-foreground">
                    B
                  </div>
                  <div className="h-12 w-12 rounded-md bg-background border flex items-center justify-center">
                    C
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}