import { useState } from "react";
import { useTheme } from "@/hooks/use-theme-minimal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AppHeader } from "@/components/app-header";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { SunMoon, Moon, ArrowLeft, Sunset, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/use-language";

export default function ThemeSettingsPage() {
  const { theme, actualTheme, setTheme, schedule, setSchedule } = useTheme();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const isDarkMode = actualTheme === 'dark';
  const isSunsetMode = actualTheme === 'sunset';

  // Local state to track the animation
  const [isAnimating, setIsAnimating] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [localSchedule, setLocalSchedule] = useState(schedule);

  const formatHour = (hour: number) => {
    return `${hour.toString().padStart(2, '0')}:00`;
  };

  // Validate schedule: lightStart < sunsetStart < darkStart
  const isScheduleValid = () => {
    return localSchedule.lightStart < localSchedule.sunsetStart && 
           localSchedule.sunsetStart < localSchedule.darkStart;
  };

  const getScheduleError = () => {
    if (localSchedule.lightStart >= localSchedule.sunsetStart) {
      return "Light mode must start before Sunset mode";
    }
    if (localSchedule.sunsetStart >= localSchedule.darkStart) {
      return "Sunset mode must start before Dark mode";
    }
    return null;
  };

  const handleSaveSchedule = () => {
    if (!isScheduleValid()) return;
    setSchedule(localSchedule);
    setEditingSchedule(false);
  };

  const handleThemeSelect = (newTheme: 'light' | 'dark' | 'sunset' | 'automatic') => {
    setIsAnimating(true);
    setTheme(newTheme);
    
    // Reset animation state after transition completes
    setTimeout(() => {
      setIsAnimating(false);
    }, 300);
  };

  return (
    <div className={cn("min-h-screen transition-colors duration-300", 
      isDarkMode ? "bg-background text-white" : "bg-background text-foreground")}>
      <AppHeader title={t('settings.themeSettings')} showBackButton />
      
      <main className="container mx-auto px-4 pb-nav-safe pt-4">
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
              
              {/* Theme Showcase - 4 options */}
              <div className="grid grid-cols-2 gap-3 mb-6">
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
                
                {/* Sunset Mode */}
                <div 
                  className={cn(
                    "relative rounded-lg border p-3 flex flex-col items-center cursor-pointer transition-all",
                    theme === 'sunset' 
                      ? "border-orange-500 bg-gradient-to-b from-orange-100 to-amber-100" 
                      : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800",
                    isAnimating && theme === 'sunset' && "scale-105"
                  )}
                  onClick={() => handleThemeSelect('sunset')}
                >
                  <div className="h-16 w-full bg-gradient-to-b from-orange-300 to-amber-400 rounded mb-2 shadow-sm flex items-center justify-center">
                    <Sunset className="h-6 w-6 text-white" />
                  </div>
                  <span className={cn(
                    "font-medium text-sm", 
                    theme === 'sunset' ? "text-orange-500" : "dark:text-gray-300"
                  )}>
                    Sunset
                  </span>
                  {theme === 'sunset' && (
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
                
                {/* Automatic Mode */}
                <div 
                  className={cn(
                    "relative rounded-lg border p-3 flex flex-col items-center cursor-pointer transition-all",
                    theme === 'automatic' 
                      ? "border-orange-500 bg-gradient-to-b from-blue-100 to-purple-100 dark:from-blue-900/20 dark:to-purple-900/20" 
                      : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800",
                    isAnimating && theme === 'automatic' && "scale-105"
                  )}
                  onClick={() => handleThemeSelect('automatic')}
                >
                  <div className="h-16 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-slate-800 rounded mb-2 shadow-sm flex items-center justify-center">
                    <Clock className="h-6 w-6 text-white" />
                  </div>
                  <span className={cn(
                    "font-medium text-sm", 
                    theme === 'automatic' ? "text-orange-500" : "dark:text-gray-300"
                  )}>
                    {t('settings.auto')}
                  </span>
                  {theme === 'automatic' && (
                    <div className="absolute -top-2 -right-2 bg-orange-500 text-white text-[10px] rounded-full px-1.5 py-0.5">
                      {t('settings.active')}
                    </div>
                  )}
                </div>
              </div>
              
              {/* Automatic Mode Info with Customizable Schedule */}
              {theme === 'automatic' && (
                <div className={cn(
                  "mb-4 p-3 rounded-lg",
                  isDarkMode ? "bg-gray-800" : "bg-gray-100"
                )}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-500" />
                      <span className="font-medium text-sm">{t('settings.autoLighting')}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLocalSchedule(schedule);
                        setEditingSchedule(!editingSchedule);
                      }}
                      className="text-xs h-7"
                    >
                      {editingSchedule ? 'Cancel' : 'Customize'}
                    </Button>
                  </div>
                  
                  {editingSchedule ? (
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-sm font-medium">Light mode starts at:</label>
                          <select
                            value={localSchedule.lightStart}
                            onChange={(e) => setLocalSchedule({...localSchedule, lightStart: parseInt(e.target.value)})}
                            className={cn(
                              "px-2 py-1 rounded border text-sm",
                              isDarkMode ? "bg-gray-700 border-gray-600" : "bg-white border-gray-300"
                            )}
                          >
                            {Array.from({length: 24}, (_, i) => (
                              <option key={i} value={i}>{formatHour(i)}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center justify-between">
                          <label className="text-sm font-medium">Sunset mode starts at:</label>
                          <select
                            value={localSchedule.sunsetStart}
                            onChange={(e) => setLocalSchedule({...localSchedule, sunsetStart: parseInt(e.target.value)})}
                            className={cn(
                              "px-2 py-1 rounded border text-sm",
                              isDarkMode ? "bg-gray-700 border-gray-600" : "bg-white border-gray-300"
                            )}
                          >
                            {Array.from({length: 24}, (_, i) => (
                              <option key={i} value={i}>{formatHour(i)}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center justify-between">
                          <label className="text-sm font-medium">Dark mode starts at:</label>
                          <select
                            value={localSchedule.darkStart}
                            onChange={(e) => setLocalSchedule({...localSchedule, darkStart: parseInt(e.target.value)})}
                            className={cn(
                              "px-2 py-1 rounded border text-sm",
                              isDarkMode ? "bg-gray-700 border-gray-600" : "bg-white border-gray-300"
                            )}
                          >
                            {Array.from({length: 24}, (_, i) => (
                              <option key={i} value={i}>{formatHour(i)}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {getScheduleError() && (
                        <p className="text-xs text-red-500">{getScheduleError()}</p>
                      )}
                      <Button
                        size="sm"
                        onClick={handleSaveSchedule}
                        disabled={!isScheduleValid()}
                        className="w-full bg-[#FFA600] hover:bg-[#E69500] text-white disabled:opacity-50"
                      >
                        Save Schedule
                      </Button>
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p><span className="font-medium">{formatHour(schedule.lightStart)} - {formatHour(schedule.sunsetStart)}:</span> Light mode</p>
                      <p><span className="font-medium">{formatHour(schedule.sunsetStart)} - {formatHour(schedule.darkStart)}:</span> Sunset mode</p>
                      <p><span className="font-medium">{formatHour(schedule.darkStart)} - {formatHour(schedule.lightStart)}:</span> Dark mode</p>
                      <p className="mt-2 text-xs">Currently showing: <span className="font-medium capitalize">{actualTheme}</span> mode</p>
                    </div>
                  )}
                </div>
              )}
              
              {/* Sunset Mode Info */}
              {theme === 'sunset' && (
                <div className={cn(
                  "mb-4 p-3 rounded-lg",
                  "bg-gradient-to-r from-orange-50 to-amber-50"
                )}>
                  <div className="flex items-center gap-2 mb-2">
                    <Sunset className="h-4 w-4 text-orange-500" />
                    <span className="font-medium text-sm">Sunset Mode</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Warm golden hour colors that are easy on the eyes. Perfect for evening browsing.
                  </p>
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
                    {theme === 'automatic' 
                      ? "Managed automatically by time of day" 
                      : "Switch to dark mode for comfortable night-time browsing"}
                  </p>
                </div>
                <Switch
                  id="lights-off-toggle"
                  checked={isDarkMode}
                  onCheckedChange={(checked) => handleThemeSelect(checked ? 'dark' : 'light')}
                  disabled={theme === 'automatic'}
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
            About Theme Modes
          </h2>
          <p className={cn("text-sm mb-4", 
            isDarkMode ? "text-gray-400" : "text-gray-500")}>
            Choose from light, sunset, dark, or automatic modes to customize your viewing experience.
          </p>
          
          <div className="grid grid-cols-4 gap-2 mb-4">
            <div className="flex flex-col items-center">
              <div className="h-10 w-10 rounded-full mb-2 bg-white border border-gray-300"></div>
              <span className="text-xs text-center">Light</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-10 w-10 rounded-full mb-2 bg-gradient-to-b from-orange-300 to-amber-400"></div>
              <span className="text-xs text-center">Sunset</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-10 w-10 rounded-full mb-2" style={{backgroundColor: '#070C1F'}}></div>
              <span className="text-xs text-center">Dark</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-10 w-10 rounded-full mb-2 bg-gradient-to-r from-amber-400 via-orange-500 to-slate-800"></div>
              <span className="text-xs text-center">Auto</span>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
