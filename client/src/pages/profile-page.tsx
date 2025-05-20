
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useTheme } from "@/hooks/use-theme";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, LogOut, Heart, Calendar, Clock, Info, Bell, Globe, Moon, Sun, Camera } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
  const { user, logoutMutation } = useAuth();
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [, navigate] = useLocation();
  
  // If not logged in, redirect to auth page
  React.useEffect(() => {
    if (!user) {
      // Show temporary message before redirecting
      const timer = setTimeout(() => {
        navigate('/auth');
      }, 1500);
      
      return () => clearTimeout(timer);
    }
  }, [user, navigate]);
  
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
              onClick={() => document.getElementById('photo-upload').click()}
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
