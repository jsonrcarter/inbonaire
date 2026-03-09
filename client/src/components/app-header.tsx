import { useState, useEffect, useCallback } from "react";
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
import { useWebSocket } from "@/hooks/use-websocket";
import { useQuery } from "@tanstack/react-query";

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
  const { subscribe } = useWebSocket();
  const [hasNewMessages, setHasNewMessages] = useState(false);

  // Fetch unread messages count
  const fetchUnreadCount = useCallback(async () => {
    if (!user || user.role === 'BUSINESS') return;
    try {
      const res = await fetch('/api/messages/unread-count');
      if (res.ok) {
        const data = await res.json();
        setHasNewMessages(data.count > 0);
      }
    } catch (error) {
      console.warn('Error fetching unread count:', error);
    }
  }, [user]);

  // WebSocket listener for new messages
  useEffect(() => {
    if (!user || user.role === 'BUSINESS') return;
    
    // Initial fetch
    fetchUnreadCount();

    // Subscribe to NEW_MESSAGE events
    const unsubscribe = subscribe('NEW_MESSAGE', () => {
      fetchUnreadCount();
    });

    return () => {
      unsubscribe();
    };
  }, [user, subscribe, fetchUnreadCount]);

  // Fetch unread notifications count
  const { data: unreadNotifications } = useQuery({
    queryKey: ['/api/user/notifications', { unread: true }],
    enabled: !!user,
  });

  const unreadNotificationsCount = Array.isArray(unreadNotifications) 
    ? unreadNotifications.filter((n: any) => !n.readAt).length 
    : 0;

  const [isVibrating, setIsVibrating] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLocation] = useState("Bonaire");
  const [showVerificationResent, setShowVerificationResent] = useState(false);

  const resendVerification = async () => {
    try {
      const res = await fetch('/api/verify-email/resend', { method: 'POST' });
      if (res.ok) {
        setShowVerificationResent(true);
        setTimeout(() => setShowVerificationResent(false), 5000);
      }
    } catch (error) {
      console.error('Error resending verification:', error);
    }
  };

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
      {user && user.emailVerified === false && (
        <div className="bg-amber-100 dark:bg-amber-900/30 border-b border-amber-200 dark:border-amber-800 py-2 px-4 text-center">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            Please verify your email — check your inbox.{" "}
            <button 
              onClick={resendVerification}
              disabled={showVerificationResent}
              className="font-bold underline hover:no-underline disabled:opacity-50"
            >
              {showVerificationResent ? "Sent!" : "Resend link"}
            </button>
          </p>
        </div>
      )}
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

        {/* Right Section - Search + Messages + Menu button + Theme toggle + Profile thumbnail */}
        <div className="flex items-center space-x-2">
          {/* Search button - always visible */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/search')}
            className="text-foreground hover:bg-accent h-8 w-8 p-0"
            data-testid="button-search"
          >
            <Search className="h-4 w-4" />
          </Button>

          {/* Notifications button - show for all logged in users */}
          {user && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/profile?tab=notifications')}
              className="text-foreground hover:bg-accent h-8 w-8 p-0 relative"
              data-testid="button-notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotificationsCount > 0 && (
                <Badge 
                  className="absolute -top-1 -right-1 h-4 min-w-[1rem] flex items-center justify-center p-0 px-1 bg-red-500 text-white border-white border-[1px]"
                  variant="destructive"
                >
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </Badge>
              )}
            </Button>
          )}

          {/* Messages button - only show if authenticated AND not a business user */}
          {user && user.role !== 'BUSINESS' && (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => navigate('/chat')}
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
              <DropdownMenuItem onClick={() => navigate('/profile?tab=settings')}>
                <HelpCircle className="h-4 w-4 mr-2" />
                {t('navigation.helpSupport', 'Help & Support')}
              </DropdownMenuItem>

              {/* Items only for logged-in users */}
              {user && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/profile?tab=dashboard')}>
                    <LayoutDashboard className="h-4 w-4 mr-2" />
                    {t('navigation.dashboard')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/wishlist')}>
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
              /* Business user - direct navigation to business dashboard */
              <Button
                variant="ghost"
                size="sm"
                className="p-0 h-8 w-8 rounded-full"
                onClick={() => navigate('/business-dashboard')}
                data-testid="button-profile-avatar-business"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user.profilePicture || undefined} alt={(user as any).displayName || user.username} />
                  <AvatarFallback>{((user as any).displayName || user.username)?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                </Avatar>
              </Button>
            ) : (
              /* Consumer/SuperAdmin user - direct navigation to dashboard */
              <Button
                variant="ghost"
                size="sm"
                className="p-0 h-8 w-8 rounded-full"
                onClick={() => navigate('/profile?tab=dashboard')}
                data-testid="button-profile-avatar"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user.profilePicture || undefined} alt={(user as any).displayName || user.username} />
                  <AvatarFallback>{((user as any).displayName || user.username)?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                </Avatar>
              </Button>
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