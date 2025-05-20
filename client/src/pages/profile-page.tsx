
import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useTheme } from "@/hooks/use-theme";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, LogOut, Heart, Calendar, Clock, Info, Bell, Globe, Moon, Sun, Camera, User } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProfilePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [, navigate] = useLocation();
  
  const handleLogout = () => {
    logoutMutation.mutate();
    navigate("/");
  };
  
  const getAvatarText = () => {
    if (user?.fullName) {
      return user.fullName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.username?.substring(0, 2).toUpperCase() || 'U';
  };
  
  // Show loading state
  if (isLoading) {
    return (
      <div className={cn(
        "min-h-screen transition-colors duration-300",
        theme === 'dark' ? "bg-black text-white" : "bg-background text-foreground"
      )}>
        <AppHeader 
          title={t('navigation.profile')} 
          showSearch={false} 
          showBackButton={true}
        />
        
        <div className="container mx-auto px-4 pb-20">
          <div className="mt-6 text-center">
            <Skeleton className="h-24 w-24 rounded-full mx-auto mb-4" />
            <Skeleton className="h-6 w-32 mx-auto mb-2" />
            <Skeleton className="h-4 w-48 mx-auto" />
          </div>
          
          <div className="mt-8 space-y-4">
            <Card className="overflow-hidden">
              <div className="p-4">
                <Skeleton className="h-6 w-40 mb-4" />
                <div className="space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded" />
                  ))}
                </div>
              </div>
            </Card>
            
            <div className="space-y-4 mt-4">
              <Skeleton className="h-12 w-full rounded" />
              <Skeleton className="h-12 w-full rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Not logged in state
  if (!user) {
    return (
      <div className={cn(
        "min-h-screen transition-colors duration-300",
        theme === 'dark' ? "bg-black text-white" : "bg-background text-foreground"
      )}>
        <AppHeader 
          title={t('navigation.profile')} 
          showSearch={false} 
          showBackButton={true}
        />
        
        <div className="container mx-auto px-4 pb-20 flex flex-col items-center justify-center">
          <div className="mt-10 text-center max-w-md mx-auto">
            <Avatar className="h-24 w-24 mx-auto mb-6 bg-muted">
              <User className="h-12 w-12 text-muted-foreground" />
            </Avatar>
            
            <h2 className="text-2xl font-bold mb-2">Sign in to inBonaire</h2>
            <p className="text-muted-foreground mb-8">
              Create an account or sign in to access your profile, favorites, and personalized settings.
            </p>
            
            <div className="space-y-4">
              <Button 
                className="w-full h-12" 
                onClick={() => navigate('/auth')}
              >
                Sign In or Create Account
              </Button>
              
              <Button 
                variant="outline" 
                className="w-full h-12" 
                onClick={() => navigate('/demo-login')}
              >
                Try Demo Account
              </Button>
              
              <div className="pt-4">
                <Button 
                  variant="ghost"
                  className="w-full justify-between text-left h-12 bg-muted/30"
                  onClick={() => toggleTheme()}
                >
                  <div className="flex items-center">
                    {theme === 'dark' ? (
                      <Moon className="h-5 w-5 mr-3 text-orange-500" />
                    ) : (
                      <Sun className="h-5 w-5 mr-3 text-primary" />
                    )}
                    <span>Toggle Dark Mode</span>
                  </div>
                  <span>{theme === 'dark' ? 'ON' : 'OFF'}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Logged in state
  return (
    <div className={cn(
      "min-h-screen transition-colors duration-300",
      theme === 'dark' ? "bg-black text-white" : "bg-background text-foreground"
    )}>
      <AppHeader 
        title={t('navigation.profile')} 
        showSearch={false} 
        showBackButton={true}
      />
      
      <div className="container mx-auto px-4 pb-20">
        <div className="mt-6 text-center">
          <div className="relative">
            <Avatar className="h-24 w-24 mx-auto mb-4 ring-2 ring-primary">
              {user?.profilePicture ? (
                <AvatarImage src={user.profilePicture} alt={user.fullName || user.username} />
              ) : (
                <AvatarFallback className="bg-primary text-white text-2xl">
                  {getAvatarText()}
                </AvatarFallback>
              )}
            </Avatar>
            <Button 
              variant="outline" 
              size="sm"
              className="absolute bottom-4 right-1/2 translate-x-12"
              onClick={() => {
                const element = document.getElementById('photo-upload');
                if (element) element.click();
              }}
            >
              <Camera className="h-4 w-4" />
            </Button>
            <input 
              id="photo-upload" 
              type="file" 
              className="hidden" 
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                
                const formData = new FormData();
                formData.append('profilePicture', file);
                
                try {
                  const response = await fetch('/api/user/profile-picture', {
                    method: 'POST',
                    credentials: 'include',
                    body: formData
                  });
                  
                  if (response.ok) {
                    window.location.reload();
                  }
                } catch (error) {
                  console.error('Error uploading profile picture:', error);
                }
              }}
            />
          </div>
          <h2 className="text-xl font-bold">{user?.fullName || user?.username}</h2>
          <p className={cn("text-sm", theme === 'dark' ? "text-gray-400" : "text-muted-foreground")}>
            {user?.email}
          </p>
        </div>
        
        <div className="mt-8 space-y-4">
          <Card className={cn(
            "overflow-hidden",
            theme === 'dark' ? "bg-gray-900 border-gray-800" : "bg-card"
          )}>
            <div className="p-4">
              <h3 className="text-lg font-semibold mb-4">{t('profile.accountSettings')}</h3>
              <div className="space-y-4">
                <Button
                  variant="ghost"
                  className="w-full justify-between text-left h-12"
                  onClick={() => navigate("/favorites")}
                >
                  <div className="flex items-center">
                    <Heart className="h-5 w-5 mr-3 text-primary" />
                    <span>{t('navigation.favorites')}</span>
                  </div>
                  <span className="text-primary">→</span>
                </Button>

                <Button
                  variant="ghost"
                  className="w-full justify-between text-left h-12"
                  onClick={() => navigate("/theme-settings")}
                >
                  <div className="flex items-center">
                    {theme === 'dark' ? (
                      <Moon className="h-5 w-5 mr-3 text-orange-500" />
                    ) : (
                      <Sun className="h-5 w-5 mr-3 text-primary" />
                    )}
                    <span>Lights-Off</span>
                    {theme === 'dark' && (
                      <span className="ml-2 text-xs bg-orange-500 text-white px-1.5 py-0.5 rounded-full">
                        ON
                      </span>
                    )}
                  </div>
                  <span className="text-primary">→</span>
                </Button>

                <Button
                  variant="ghost"
                  className="w-full justify-between text-left h-12"
                  onClick={() => navigate("/language-settings")}
                >
                  <div className="flex items-center">
                    <Globe className="h-5 w-5 mr-3 text-primary" />
                    <span>{t('profile.language')}</span>
                  </div>
                  <span className="text-primary">→</span>
                </Button>

                <Button
                  variant="ghost"
                  className="w-full justify-between text-left h-12"
                  onClick={() => navigate("/notification-settings")}
                >
                  <div className="flex items-center">
                    <Bell className="h-5 w-5 mr-3 text-primary" />
                    <span>{t('profile.notifications')}</span>
                  </div>
                  <span className="text-primary">→</span>
                </Button>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            <Button 
              variant="destructive" 
              className="w-full h-12" 
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
            >
              <LogOut className="h-5 w-5 mr-2" />
              {logoutMutation.isPending ? t('common.loading') : t('auth.logout')}
            </Button>
            
            <Button
              variant="outline"
              className="w-full h-12 text-destructive border-destructive"
              onClick={() => {
                if (window.confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
                  fetch('/api/account/delete', {
                    method: 'POST',
                    credentials: 'include'
                  }).then(() => {
                    handleLogout();
                  });
                }
              }}
            >
              Delete Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
