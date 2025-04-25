import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useTheme } from "@/hooks/use-theme";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Settings, LogOut, Heart, Calendar, Clock, Info, Bell, Globe, Moon, Sun } from "lucide-react";
import { useLocation } from "wouter";

export default function ProfilePage() {
  const { user, logoutMutation } = useAuth();
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [, navigate] = useLocation();
  
  const handleLogout = () => {
    logoutMutation.mutate();
    navigate("/");
  };
  
  // Create avatar fallback from user's name or username
  const getAvatarText = () => {
    if (user?.fullName) {
      return user.fullName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.username.substring(0, 2).toUpperCase() || 'U';
  };
  
  return (
    <div className="min-h-screen bg-background transition-colors duration-300 pb-20">
      <AppHeader title={t('navigation.profile')} showSearch={false} showBackButton={true} />
      
      <div className="container mx-auto px-4 pb-20">
        <div className="mt-6 text-center">
          <Avatar className="h-24 w-24 mx-auto mb-4">
            <AvatarFallback className="bg-primary text-white text-2xl">
              {getAvatarText()}
            </AvatarFallback>
          </Avatar>
          <h2 className="text-xl font-bold">{user?.fullName || user?.username}</h2>
          <p className="text-muted-foreground">{user?.email}</p>
        </div>
        
        <div className="mt-8 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{t('profile.accountSettings')}</CardTitle>
            </CardHeader>
            <CardContent className="pb-2">
              <div className="space-y-4">
                <div className="flex items-center justify-between cursor-pointer" onClick={() => navigate("/favorites")}>
                  <div className="flex items-center">
                    <Heart className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('navigation.favorites')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
                
                <div className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center">
                    <Clock className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('profile.personalInfo')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
                
                <div className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center">
                    <Calendar className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('events.upcoming')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{t('navigation.settings')}</CardTitle>
            </CardHeader>
            <CardContent className="pb-2">
              <div className="space-y-4">
                <div className="flex items-center justify-between cursor-pointer" onClick={() => navigate("/notification-settings")}>
                  <div className="flex items-center">
                    <Bell className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('profile.notifications')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>

                <div className="flex items-center justify-between cursor-pointer" onClick={() => navigate("/language-settings")}>
                  <div className="flex items-center">
                    <Globe className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('profile.language')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
                
                <div className="flex items-center justify-between cursor-pointer" onClick={() => navigate("/theme-settings")}>
                  <div className="flex items-center">
                    {theme === 'dark' ? (
                      <Moon className="h-5 w-5 mr-3 text-orange-500" />
                    ) : (
                      <Sun className="h-5 w-5 mr-3 text-muted-foreground" />
                    )}
                    <span>Lights-Off</span>
                    {theme === 'dark' && <span className="ml-2 text-xs bg-orange-500 text-white px-1.5 py-0.5 rounded-full">ON</span>}
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
                
                <div className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center">
                    <Settings className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('profile.preferences')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
                
                <div className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center">
                    <Info className="h-5 w-5 mr-3 text-muted-foreground" />
                    <span>{t('profile.help')}</span>
                  </div>
                  <span className="text-muted-foreground">→</span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Button 
            variant="destructive" 
            className="w-full mt-6" 
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
          >
            <LogOut className="h-4 w-4 mr-2" />
            {logoutMutation.isPending ? t('common.loading') : t('auth.logout')}
          </Button>
        </div>
      </div>
    </div>
  );
}
