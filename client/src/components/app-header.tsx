import { useState, useEffect } from "react";
import { Search, ArrowLeft, Menu, Bell, User, Home, MapPin, Heart, Settings, HelpCircle, LogOut, LayoutDashboard, MessageCircle, Globe, Check, Wallet } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const { t, language, setLanguage } = useLanguage();
  const [hasNewMessages, setHasNewMessages] = useState(true);
  const [isVibrating, setIsVibrating] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLocation] = useState("Bonaire");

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
          {/* Messages button - only show if authenticated AND not a business user */}
          {user && user.role !== 'BUSINESS' && (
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
              <DropdownMenuItem onClick={() => user ? navigate('/settings/location') : setShowLocationModal(true)}>
                <MapPin className="h-4 w-4 mr-2" />
                {t('navigation.locationSettings', 'Location')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => user ? navigate('/settings/language') : setShowLanguageModal(true)}>
                <Globe className="h-4 w-4 mr-2" />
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
            user.role === 'BUSINESS' ? (
              /* Business user - show dropdown with limited options */
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="p-0 h-8 w-8 rounded-full"
                    data-testid="button-profile-avatar-business"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.profilePicture || undefined} alt={(user as any).displayName || user.username} />
                      <AvatarFallback>{((user as any).displayName || user.username)?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  {/* Business Info - FIRST */}
                  <div className="px-3 py-3 border-b">
                    <p className="font-semibold text-sm">{(user as any).fullName || user.username}</p>
                    <p className="text-xs text-muted-foreground">Business Account</p>
                    {user.profileNumber && (
                      <p className="text-xs font-mono text-primary mt-1">#{user.profileNumber}</p>
                    )}
                  </div>
                  
                  {/* Language Settings */}
                  <DropdownMenuItem onClick={() => navigate('/settings/language')}>
                    <Globe className="h-4 w-4 mr-2" />
                    {t('navigation.language', 'Language')}
                  </DropdownMenuItem>
                  
                  <DropdownMenuSeparator />
                  
                  {/* Log Out - LAST */}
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
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              /* Consumer/SuperAdmin user - dropdown with quick links, click navigates to profile */
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="p-0 h-8 w-8 rounded-full"
                    data-testid="button-profile-avatar"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.profilePicture || undefined} alt={(user as any).displayName || user.username} />
                      <AvatarFallback>{((user as any).displayName || user.username)?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  {/* User Info Header */}
                  <div 
                    className="px-3 py-3 border-b cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => navigate('/profile?tab=myprofile')}
                  >
                    <p className="font-semibold text-sm">{(user as any).displayName || user.fullName || user.username}</p>
                    <p className="text-xs text-muted-foreground">@{user.username}</p>
                    {user.profileNumber && (
                      <p className="text-xs font-mono text-primary mt-1">#{user.profileNumber}</p>
                    )}
                  </div>
                  
                  {/* Quick Navigation */}
                  <DropdownMenuItem onClick={() => navigate('/profile?tab=myprofile')}>
                    <User className="h-4 w-4 mr-2" />
                    My Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/profile?tab=dashboard')}>
                    <LayoutDashboard className="h-4 w-4 mr-2" />
                    Dashboard
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/profile?tab=wallet')}>
                    <Wallet className="h-4 w-4 mr-2" />
                    Wallet
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/profile?tab=settings')}>
                    <Settings className="h-4 w-4 mr-2" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/profile?tab=messages')}>
                    <MessageCircle className="h-4 w-4 mr-2" />
                    Messages
                  </DropdownMenuItem>
                  
                  <DropdownMenuSeparator />
                  
                  {/* Log Out */}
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
                </DropdownMenuContent>
              </DropdownMenu>
            )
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

      {/* Location Modal for logged-out users */}
      <Dialog open={showLocationModal} onOpenChange={setShowLocationModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              {t('navigation.locationSettings', 'Location')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              {t('location.currentlyServing', 'inBonaire currently serves the beautiful island of Bonaire.')}
            </p>
            <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/30">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🇧🇶</span>
                <div>
                  <p className="font-medium">Bonaire</p>
                  <p className="text-xs text-muted-foreground">Caribbean Netherlands</p>
                </div>
              </div>
              <Check className="h-5 w-5 text-green-500" />
            </div>
            <p className="text-xs text-muted-foreground text-center">
              {t('location.moreLocations', 'More locations coming soon!')}
            </p>
          </div>
          <Button className="w-full" onClick={() => setShowLocationModal(false)}>
            {t('common.close', 'Close')}
          </Button>
        </DialogContent>
      </Dialog>

      {/* Language Modal for logged-out users */}
      <Dialog open={showLanguageModal} onOpenChange={setShowLanguageModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              {t('navigation.language', 'Language')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-4">
            {[
              { code: 'en', name: 'English', flag: '🇺🇸' },
              { code: 'nl', name: 'Nederlands', flag: '🇳🇱' },
              { code: 'es', name: 'Español', flag: '🇪🇸' },
              { code: 'pap', name: 'Papiamento', flag: '🇧🇶' }
            ].map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setLanguage(lang.code as 'en' | 'nl' | 'es' | 'pap');
                  setShowLanguageModal(false);
                }}
                className={cn(
                  "flex items-center justify-between w-full p-3 border rounded-lg transition-colors",
                  language === lang.code 
                    ? "bg-primary/10 border-primary" 
                    : "bg-muted/30 hover:bg-muted/50"
                )}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{lang.flag}</span>
                  <span className="font-medium">{lang.name}</span>
                </div>
                {language === lang.code && (
                  <Check className="h-5 w-5 text-primary" />
                )}
              </button>
            ))}
          </div>
          <Button variant="outline" className="w-full" onClick={() => setShowLanguageModal(false)}>
            {t('common.close', 'Close')}
          </Button>
        </DialogContent>
      </Dialog>
    </header>
  );
}