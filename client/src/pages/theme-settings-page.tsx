import { useState } from "react";
import { useTheme } from "@/hooks/use-theme-minimal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AppHeader } from "@/components/app-header";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { SunMoon, Moon, ArrowLeft, Sunset, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/use-language";

export default function ThemeSettingsPage() {
  const { theme, actualTheme, setTheme, sunTimes, locationError, isLoadingSunTimes } = useTheme();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const isDarkMode = actualTheme === 'dark';
  const isSunsetMode = theme === 'sunset';

  // Local state to track the animation
  const [isAnimating, setIsAnimating] = useState(false);

  const handleThemeSelect = (newTheme: 'light' | 'dark' | 'sunset') => {
    setIsAnimating(true);
    setTheme(newTheme);
    
    // Reset animation state after transition completes
    setTimeout(() => {
      setIsAnimating(false);
    }, 300);
  };

  // Format sun times for display
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className={cn("min-h-screen transition-colors duration-300", 
      isDarkMode ? "bg-background text-white" : "bg-background text-foreground")}>
      <AppHeader title={t('settings.themeSettings')} showBackButton />
      
      <main className="container mx-auto px-4 pb-20 pt-4">
        <div className="mb-4">
          <CustomBreadcrumbs
            items={[
              { label: t('navigation.profile'), href: '/profile' },
              { label: t('settings.themeSettings') }
            ]}
          />
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          className="mb-4 pl-0"
          onClick={() => navigate('/profile')}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.back')}
        </Button>
        
        <h1 className={cn("text-2xl font-bold mb-6", 
          isDarkMode ? "text-white" : "text-gray-900")}>
          {t('settings.appearance')}
        </h1>
        
        <Card className={cn("p-6 mb-6", 
          isDarkMode ? "bg-gray-900 border-gray-800" : "bg-white")}>
          <div className="flex flex-col space-y-6">
            <div>
              <h2 className={cn("text-lg font-semibold mb-1", 
                isDarkMode ? "text-white" : "text-gray-900")}>
                {t('settings.themeMode')}
              </h2>
              <p className={cn("text-sm mb-4", 
                isDarkMode ? "text-gray-400" : "text-gray-500")}>
                {t('settings.autoLightingDesc')}
              </p>
              
              {/* Theme Showcase */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                {/* Light Mode */}
                <div 
                  className={cn(
                    "relative rounded-lg border p-3 flex flex-col items-center cursor-pointer transition-all",
                    theme === 'light' 
                      ? "border-orange-500 bg-orange-50 dark:bg-orange-900/20" 
                      : "border-gray-200 dark:border-gray-700",
                    isAnimating && theme === 'light' && "scale-105"
                  )}
                  onClick={() => handleThemeSelect('light')}
                >
                  <div className="h-16 w-full bg-white rounded mb-2 shadow-sm flex items-center justify-center">
                    <SunMoon className="h-6 w-6 text-amber-500" />
                  </div>
                  <span className={cn(
                    "font-medium text-sm", 
                    theme === 'light' ? "text-orange-600 dark:text-orange-400" : ""
                  )}>
                    {t('settings.light')}
                  </span>
                  {theme === 'light' && (
                    <div className="absolute -top-2 -right-2 bg-orange-500 text-white text-[10px] rounded-full px-1.5 py-0.5">
                      {t('settings.active')}
                    </div>
                  )}
                </div>
                
                {/* Dark Mode */}
                <div 
                  className={cn(
                    "relative rounded-lg border p-3 flex flex-col items-center cursor-pointer transition-all",
                    theme === 'dark' 
                      ? "border-orange-500 bg-black" 
                      : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800",
                    isAnimating && theme === 'dark' && "scale-105"
                  )}
                  onClick={() => handleThemeSelect('dark')}
                >
                  <div className="h-16 w-full bg-gray-900 rounded mb-2 shadow-sm flex items-center justify-center">
                    <Moon className="h-6 w-6 text-amber-500" />
                  </div>
                  <span className={cn(
                    "font-medium text-sm", 
                    theme === 'dark' ? "text-orange-500" : "dark:text-gray-300"
                  )}>
                    {t('settings.dark')}
                  </span>
                  {theme === 'dark' && (
                    <div className="absolute -top-2 -right-2 bg-orange-500 text-white text-[10px] rounded-full px-1.5 py-0.5">
                      {t('settings.active')}
                    </div>
                  )}
                </div>
                
                {/* Sunset/Auto Mode */}
                <div 
                  className={cn(
                    "relative rounded-lg border p-3 flex flex-col items-center cursor-pointer transition-all",
                    theme === 'sunset' 
                      ? "border-orange-500 bg-gradient-to-b from-orange-100 to-purple-100 dark:from-orange-900/20 dark:to-purple-900/20" 
                      : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800",
                    isAnimating && theme === 'sunset' && "scale-105"
                  )}
                  onClick={() => handleThemeSelect('sunset')}
                >
                  <div className="h-16 w-full bg-gradient-to-b from-orange-400 to-purple-600 rounded mb-2 shadow-sm flex items-center justify-center">
                    {isLoadingSunTimes ? (
                      <Loader2 className="h-6 w-6 text-white animate-spin" />
                    ) : (
                      <Sunset className="h-6 w-6 text-white" />
                    )}
                  </div>
                  <span className={cn(
                    "font-medium text-sm", 
                    theme === 'sunset' ? "text-orange-500" : "dark:text-gray-300"
                  )}>
                    {t('settings.auto')}
                  </span>
                  {theme === 'sunset' && (
                    <div className="absolute -top-2 -right-2 bg-orange-500 text-white text-[10px] rounded-full px-1.5 py-0.5">
                      {t('settings.active')}
                    </div>
                  )}
                </div>
              </div>
              
              {/* Sunset Mode Info */}
              {theme === 'sunset' && (
                <div className={cn(
                  "mb-4 p-3 rounded-lg",
                  isDarkMode ? "bg-gray-800" : "bg-gray-100"
                )}>
                  <div className="flex items-center gap-2 mb-2">
                    <Sunset className="h-4 w-4 text-orange-500" />
                    <span className="font-medium text-sm">{t('settings.autoLighting')}</span>
                  </div>
                  {isLoadingSunTimes ? (
                    <p className="text-sm text-muted-foreground">
                      Getting your location for sunset times...
                    </p>
                  ) : locationError ? (
                    <p className="text-sm text-red-500">{locationError}</p>
                  ) : sunTimes ? (
                    <div className="text-sm text-muted-foreground">
                      <p>Sunrise: {formatTime(sunTimes.sunrise)} • Sunset: {formatTime(sunTimes.sunset)}</p>
                      <p className="mt-1">Currently: {isDarkMode ? 'Dark mode (after sunset)' : 'Light mode (before sunset)'}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Switches to dark mode at sunset and light mode at sunrise based on your location.
                    </p>
                  )}
                </div>
              )}
              
              {/* Quick Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label 
                    htmlFor="lights-off-toggle"
                    className={cn(
                      "text-base font-medium cursor-pointer",
                      isDarkMode ? "text-white" : "text-gray-900"
                    )}
                  >
                    {t('settings.darkMode')}
                  </Label>
                  <p className={cn(
                    "text-sm", 
                    isDarkMode ? "text-gray-400" : "text-gray-500"
                  )}>
                    {theme === 'sunset' 
                      ? "Managed automatically by sunset time" 
                      : "Switch to dark mode for comfortable night-time browsing"}
                  </p>
                </div>
                <Switch
                  id="lights-off-toggle"
                  checked={isDarkMode}
                  onCheckedChange={(checked) => handleThemeSelect(checked ? 'dark' : 'light')}
                  disabled={theme === 'sunset'}
                  className="data-[state=checked]:bg-orange-500 disabled:opacity-50"
                />
              </div>
            </div>
            
            <div className="pt-4 border-t border-gray-100 dark:border-gray-800">
              <p className={cn(
                "text-sm", 
                isDarkMode ? "text-gray-400" : "text-gray-500"
              )}>
                Your theme preference will be saved and applied across all your sessions.
              </p>
            </div>
          </div>
        </Card>
        
        <Card className={cn("p-6", 
          isDarkMode ? "bg-gray-900 border-gray-800" : "bg-white")}>
          <h2 className={cn("text-lg font-semibold mb-1", 
            isDarkMode ? "text-white" : "text-gray-900")}>
            About Dark Mode
          </h2>
          <p className={cn("text-sm mb-4", 
            isDarkMode ? "text-gray-400" : "text-gray-500")}>
            Dark mode uses a black background with orange primary accents and red secondary accents to reduce eye strain, especially in low-light conditions.
          </p>
          
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="flex flex-col items-center">
              <div className="h-12 w-12 rounded-full mb-2 border border-gray-300 dark:border-gray-700" style={{backgroundColor: '#00040A'}}></div>
              <span className="text-xs text-center">Background<br/>#00040A</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-12 w-12 rounded-full bg-orange-500 mb-2"></div>
              <span className="text-xs text-center">Primary<br/>#FFA500</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-12 w-12 rounded-full bg-red-600 mb-2"></div>
              <span className="text-xs text-center">Secondary<br/>#FF0000</span>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}