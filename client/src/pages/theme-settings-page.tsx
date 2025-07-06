import { useState } from "react";
import { useTheme } from "@/hooks/use-theme-minimal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AppHeader } from "@/components/app-header";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { SunMoon, Moon, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

export default function ThemeSettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const isDarkMode = theme === 'dark';

  // Local state to track the animation
  const [isAnimating, setIsAnimating] = useState(false);

  const handleToggle = () => {
    setIsAnimating(true);
    toggleTheme();
    
    // Reset animation state after transition completes
    setTimeout(() => {
      setIsAnimating(false);
    }, 300); // Match the transition duration
  };

  return (
    <div className={cn("min-h-screen transition-colors duration-300", 
      isDarkMode ? "bg-background text-white" : "bg-background text-foreground")}>
      <AppHeader title="Theme Settings" showBackButton />
      
      <main className="container mx-auto px-4 pb-20 pt-4">
        <div className="mb-4">
          <CustomBreadcrumbs
            items={[
              { label: 'Profile', href: '/profile' },
              { label: 'Theme Settings' }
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
          Back to Profile
        </Button>
        
        <h1 className={cn("text-2xl font-bold mb-6", 
          isDarkMode ? "text-white" : "text-gray-900")}>
          Appearance
        </h1>
        
        <Card className={cn("p-6 mb-6", 
          isDarkMode ? "bg-gray-900 border-gray-800" : "bg-white")}>
          <div className="flex flex-col space-y-6">
            <div>
              <h2 className={cn("text-lg font-semibold mb-1", 
                isDarkMode ? "text-white" : "text-gray-900")}>
                Theme Mode
              </h2>
              <p className={cn("text-sm mb-4", 
                isDarkMode ? "text-gray-400" : "text-gray-500")}>
                Light mode is the primary theme. Switch to dark mode for low-light conditions.
              </p>
              
              {/* Theme Showcase */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div 
                  className={cn(
                    "relative rounded-lg border p-4 flex flex-col items-center cursor-pointer transition-all",
                    !isDarkMode 
                      ? "border-orange-500 bg-orange-50 dark:bg-orange-900/20" 
                      : "border-gray-200 dark:border-gray-700",
                    isAnimating && !isDarkMode && "scale-105"
                  )}
                  onClick={() => {
                    if (isDarkMode) handleToggle();
                  }}
                >
                  <div className="h-24 w-full bg-white rounded mb-2 shadow-sm flex items-center justify-center">
                    <SunMoon className="h-8 w-8 text-amber-500" />
                  </div>
                  <span className={cn(
                    "font-medium", 
                    !isDarkMode ? "text-orange-600 dark:text-orange-400" : ""
                  )}>
                    Light Mode
                  </span>
                  {!isDarkMode && (
                    <div className="absolute -top-2 -right-2 bg-orange-500 text-white text-xs rounded-full px-2 py-1">
                      Active
                    </div>
                  )}
                </div>
                
                <div 
                  className={cn(
                    "relative rounded-lg border p-4 flex flex-col items-center cursor-pointer transition-all",
                    isDarkMode 
                      ? "border-orange-500 bg-black" 
                      : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800",
                    isAnimating && isDarkMode && "scale-105"
                  )}
                  onClick={() => {
                    if (!isDarkMode) handleToggle();
                  }}
                >
                  <div className="h-24 w-full bg-gray-900 rounded mb-2 shadow-sm flex items-center justify-center">
                    <Moon className="h-8 w-8 text-amber-500" />
                  </div>
                  <span className={cn(
                    "font-medium", 
                    isDarkMode ? "text-orange-500" : "dark:text-gray-300"
                  )}>
                    Dark Mode
                  </span>
                  {isDarkMode && (
                    <div className="absolute -top-2 -right-2 bg-orange-500 text-white text-xs rounded-full px-2 py-1">
                      Active
                    </div>
                  )}
                </div>
              </div>
              
              {/* "Lights-Off" Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label 
                    htmlFor="lights-off-toggle"
                    className={cn(
                      "text-base font-medium cursor-pointer",
                      isDarkMode ? "text-white" : "text-gray-900"
                    )}
                  >
                    Lights-Off
                  </Label>
                  <p className={cn(
                    "text-sm", 
                    isDarkMode ? "text-gray-400" : "text-gray-500"
                  )}>
                    Switch to dark mode for a comfortable night-time browsing
                  </p>
                </div>
                <Switch
                  id="lights-off-toggle"
                  checked={isDarkMode}
                  onCheckedChange={handleToggle}
                  className="data-[state=checked]:bg-orange-500"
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