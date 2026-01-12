import { useState, useEffect } from "react";
import { Search, ArrowLeft, Menu, Bell, User, Home, MapPin, Heart, Settings, HelpCircle, LogOut, LayoutDashboard, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/hooks/use-theme-minimal";
import { cn } from "@/lib/utils";
import { useLanguage } from '@/hooks/use-language';

interface AppHeaderProps {
  title?: string;
  showBackButton?: boolean;
  showSearch?: boolean;
  onSearch?: (query: string) => void;
  rightContent?: React.ReactNode;
}

export function AppHeader({ 
  title, 
  showBackButton = false, 
  showSearch = false, 
  onSearch,
  rightContent 
}: AppHeaderProps) {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { user, logoutMutation } = useAuth();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [hasNewMessages, setHasNewMessages] = useState(true); // Demo: set to true to show notification
  const [isVibrating, setIsVibrating] = useState(false);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    try {
      onSearch?.(query);
    } catch (error) {
      console.warn('Search handler error:', error);
    }
  };

  const handleBack = () => {
    window.history.back();
  };

  useEffect(() => {
    if (onSearch) {
      onSearch(searchQuery);
    }
  }, [searchQuery, onSearch]);

  // Vibration animation for new messages - every 12 seconds
  useEffect(() => {
    if (!hasNewMessages) return;
    
    const vibrationInterval = setInterval(() => {
      setIsVibrating(true);
      setTimeout(() => setIsVibrating(false), 500); // Vibrate for 500ms
    }, 12000); // Every 12 seconds
    
    // Initial vibration
    setIsVibrating(true);
    setTimeout(() => setIsVibrating(false), 500);
    
    return () => clearInterval(vibrationInterval);
  }, [hasNewMessages]);

  return (
    <header className={cn(
      "sticky top-0 z-50 w-full border-b transition-colors",
      "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
      "border-border"
    )}>
      {/* Row 1 - App Logo left, Country flag + Light toggle + Profile thumbnail right */}
      <div className="container mx-auto px-4 h-14 flex items-center justify-between">
        {/* Left Section - App Logo */}
        <div className="flex items-center space-x-2">
          {showBackButton && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleBack}
              className="text-foreground hover:bg-accent"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}

          <button 
            onClick={() => navigate('/food')}
            className="flex items-center space-x-2 cursor-pointer hover:opacity-80 transition-opacity"
            data-testid="button-home-logo"
          >
            <img 
              src="/assets/Inbonaire-02 3d.png" 
              alt="inBonaire" 
              className="h-8 w-8"
            />
            <span className={cn(
              "text-lg font-bold",
              "text-foreground"
            )}>
              inBonaire
            </span>
          </button>
        </div>

        {/* Right Section - Messages + Menu button + Theme toggle + Profile thumbnail */}
        <div className="flex items-center space-x-2">
          {/* Messages button - only show if authenticated */}
          {user && (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => navigate('/dashboard?tab=messages')}
              className={cn(
                "text-foreground hover:bg-accent h-8 w-8 p-0 relative",
                isVibrating && "animate-shake"
              )}
              data-testid="button-messages"
            >
              <MessageCircle className="h-4 w-4" />
              {hasNewMessages && (
                <span className="absolute -top-0.5 -right-0.5 h-2 w-2 bg-red-500 rounded-full" data-testid="indicator-new-messages" />
              )}
            </Button>
          )}

          {/* Menu button */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm"
                className="text-foreground hover:bg-accent h-8 w-8 p-0"
              >
                <Menu className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {/* Navigation items for all users */}
              <DropdownMenuItem onClick={() => navigate('/')}>
                <Home className="h-4 w-4 mr-2" />
                {t('navigation.home')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/food')}>
                <Search className="h-4 w-4 mr-2" />
                {t('navigation.foodRestaurants', 'Food & Restaurants')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/shopping')}>
                <Search className="h-4 w-4 mr-2" />
                {t('navigation.shopping')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/services')}>
                <Search className="h-4 w-4 mr-2" />
                {t('navigation.services')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/events')}>
                <Search className="h-4 w-4 mr-2" />
                {t('navigation.events')}
              </DropdownMenuItem>

              <DropdownMenuSeparator />
              
              {/* Location and Language for all users */}
              <DropdownMenuItem onClick={() => navigate('/location-settings')}>
                <MapPin className="h-4 w-4 mr-2" />
                {t('navigation.locationSettings', 'Location')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/settings/language')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 mr-2">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
                {t('navigation.language', 'Language')}
              </DropdownMenuItem>

              {/* Help & Support - available to all users */}
              <DropdownMenuItem onClick={() => navigate('/help')}>
                <HelpCircle className="h-4 w-4 mr-2" />
                {t('navigation.helpSupport', 'Help & Support')}
              </DropdownMenuItem>

              {/* Items only for logged-in users */}
              {user && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                    <LayoutDashboard className="h-4 w-4 mr-2" />
                    {t('navigation.dashboard')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/favorites')}>
                    <Heart className="h-4 w-4 mr-2" />
                    {t('navigation.favorites')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/profile')}>
                    <Settings className="h-4 w-4 mr-2" />
                    {t('navigation.settings')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    className="text-red-600 cursor-pointer"
                    onClick={() => {
                      logoutMutation.mutate(undefined, {
                        onSuccess: () => navigate('/auth')
                      });
                    }}
                    disabled={logoutMutation.isPending}
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    {logoutMutation.isPending ? 'Signing out...' : t('auth.logout', 'Sign Out')}
                  </DropdownMenuItem>
                </>
              )}

              {/* Login option for logged-out users */}
              {!user && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/auth')}>
                    <User className="h-4 w-4 mr-2" />
                    {t('auth.login', 'Sign In')}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <ThemeToggle />
          {user ? (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-8 w-8 rounded-full"
              onClick={() => navigate('/profile')}
              data-testid="button-profile-avatar"
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={user.profilePicture || undefined} alt={(user as any).displayName || user.username} />
                <AvatarFallback>{((user as any).displayName || user.username)?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
              </Avatar>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-8 w-8 rounded-full"
              onClick={() => navigate('/auth')}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback>
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            </Button>
          )}
        </div>
      </div>




    </header>
  );
}