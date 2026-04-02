import { useState, useEffect, useCallback } from "react";
import { Search, ArrowLeft, Bell, User, Home, MapPin, Heart, Settings, HelpCircle, LogOut, LayoutDashboard, MessageCircle, Globe, Check, Wallet, ShoppingBag, Calendar, Gift, CreditCard, Star, AlertCircle, CheckCircle, Info, Users, BellOff, Trophy, Palette, Tag, Eye, EyeOff } from "lucide-react";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/hooks/use-theme-minimal";
import { cn } from "@/lib/utils";
import { useLanguage } from '@/hooks/use-language';
import { useWebSocket } from "@/hooks/use-websocket";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import { useViewMode } from "@/contexts/view-mode-context";

interface AppHeaderProps {
  title?: string;
  showBackButton?: boolean;
  showSearch?: boolean;
  onSearch?: (query: string) => void;
  rightContent?: React.ReactNode;
}

function getNotificationIcon(type: string) {
  switch (type) {
    case 'message': return <MessageCircle className="h-4 w-4 text-blue-500" />;
    case 'order': return <ShoppingBag className="h-4 w-4 text-orange-500" />;
    case 'event': return <Calendar className="h-4 w-4 text-purple-500" />;
    case 'gift': return <Gift className="h-4 w-4 text-pink-500" />;
    case 'payment': return <CreditCard className="h-4 w-4 text-green-500" />;
    case 'social': return <Users className="h-4 w-4 text-blue-400" />;
    case 'review': return <Star className="h-4 w-4 text-yellow-500" />;
    case 'alert': return <AlertCircle className="h-4 w-4 text-red-500" />;
    case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
    case 'info': return <Info className="h-4 w-4 text-blue-400" />;
    default: return <Bell className="h-4 w-4 text-muted-foreground" />;
  }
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
  const { viewMode, toggleViewMode, isConsumerMode } = useViewMode();
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const displayName = isSuperAdmin && !isConsumerMode
    ? 'Inbonaire'
    : ((user as any)?.displayName || user?.username);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const queryClient = useQueryClient();

  // Fetch unread messages count
  const fetchUnreadCount = useCallback(async () => {
    if (!user) return;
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
    if (!user) return;
    fetchUnreadCount();
    const unsubscribe = subscribe('NEW_MESSAGE', () => {
      fetchUnreadCount();
    });
    return () => { unsubscribe(); };
  }, [user, subscribe, fetchUnreadCount]);

  // Fetch all notifications
  const { data: allNotifications } = useQuery({
    queryKey: ['/api/user/notifications'],
    enabled: !!user,
    refetchInterval: 60000,
  });

  const notifications: any[] = Array.isArray(allNotifications) ? allNotifications : [];
  const unreadNotificationsCount = notifications.filter((n: any) => !n.isRead).length;
  const latestTen = notifications.slice(0, 10);

  // Mark single notification as read
  const markReadMutation = useMutation({
    mutationFn: (id: number) => apiRequest('PATCH', `/api/user/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/user/notifications'] }),
  });

  // Mark all notifications as read
  const markAllReadMutation = useMutation({
    mutationFn: () => apiRequest('PATCH', '/api/user/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/user/notifications'] }),
  });

  const handleNotifClick = (notif: any) => {
    if (!notif.isRead) markReadMutation.mutate(notif.id);
    setNotifOpen(false);
    if (notif.deepLink) navigate(notif.deepLink);
  };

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

          {/* Notifications bell with dropdown */}
          {user && (
            <Popover open={notifOpen} onOpenChange={setNotifOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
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
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0" sideOffset={8}>
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    <span className="font-semibold text-sm">Notifications</span>
                    {unreadNotificationsCount > 0 && (
                      <Badge variant="destructive" className="h-5 text-xs px-1.5">
                        {unreadNotificationsCount}
                      </Badge>
                    )}
                  </div>
                  {unreadNotificationsCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs h-7 px-2 text-muted-foreground hover:text-foreground"
                      onClick={() => markAllReadMutation.mutate()}
                      disabled={markAllReadMutation.isPending}
                    >
                      Mark all read
                    </Button>
                  )}
                </div>

                {/* Notification list */}
                <ScrollArea className="max-h-[500px]">
                  {latestTen.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                      <BellOff className="h-8 w-8 text-muted-foreground/40 mb-2" />
                      <p className="text-sm text-muted-foreground">No notifications yet</p>
                    </div>
                  ) : (
                    <div className="divide-y">
                      {latestTen.map((notif: any) => (
                        <button
                          key={notif.id}
                          className={cn(
                            "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                            !notif.isRead && "bg-primary/5"
                          )}
                          onClick={() => handleNotifClick(notif)}
                        >
                          {/* Icon */}
                          <div className={cn(
                            "mt-0.5 flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center",
                            !notif.isRead ? "bg-primary/10" : "bg-muted"
                          )}>
                            {notif.senderPhoto ? (
                              <img src={notif.senderPhoto} className="h-8 w-8 rounded-full object-cover" alt="" />
                            ) : (
                              getNotificationIcon(notif.type)
                            )}
                          </div>
                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <p className={cn(
                              "text-sm leading-snug line-clamp-2",
                              !notif.isRead ? "font-medium" : "text-muted-foreground"
                            )}>
                              {notif.senderName && (
                                <span className="font-semibold text-foreground">{notif.senderName} </span>
                              )}
                              {notif.details}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {notif.createdAt
                                ? formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })
                                : ''}
                            </p>
                          </div>
                          {/* Unread dot */}
                          {!notif.isRead && (
                            <div className="mt-2 flex-shrink-0 h-2 w-2 rounded-full bg-primary" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </PopoverContent>
            </Popover>
          )}

          {/* Messages button - show for all authenticated users */}
          {!!user && (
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

          <ThemeToggle />

          {/* View mode toggle — visible to user ID 1 (superadmin) only */}
          {isSuperAdmin && user?.id === 1 && (
            <Button
              variant={isConsumerMode ? "default" : "outline"}
              size="icon"
              onClick={toggleViewMode}
              className={cn(
                "h-8 w-8 transition-all",
                isConsumerMode
                  ? "bg-orange-500 hover:bg-orange-600 text-white border-orange-500"
                  : "border-primary text-primary hover:bg-primary/10"
              )}
              data-testid="button-view-mode-toggle"
              title={isConsumerMode ? "Switch to Admin Mode" : "Switch to Consumer Mode"}
            >
              {isConsumerMode ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </Button>
          )}

          {/* Profile avatar — triggers the combined nav + profile dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="p-0 h-8 w-8 rounded-full"
                data-testid="button-profile-avatar"
              >
                <Avatar className="h-8 w-8">
                  {user ? (
                    <>
                      <AvatarImage src={user.profilePicture || undefined} alt={displayName} />
                      <AvatarFallback>{displayName?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                    </>
                  ) : (
                    <AvatarFallback><User className="h-4 w-4" /></AvatarFallback>
                  )}
                </Avatar>
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-64">
              {/* Profile header — tapping goes to dashboard */}
              {user && (
                <>
                  <div
                    className="flex flex-col items-center gap-2 px-4 py-4 cursor-pointer hover:bg-muted/40 rounded-t-md transition-colors"
                    onClick={() => user.role === 'BUSINESS' ? navigate('/business-dashboard') : navigate('/profile?tab=dashboard')}
                    data-testid="dropdown-profile-header"
                  >
                    <Avatar className="h-16 w-16 ring-2 ring-primary/20">
                      <AvatarImage src={user.profilePicture || undefined} alt={displayName} />
                      <AvatarFallback className="text-xl">{displayName?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                    </Avatar>
                    <div className="text-center">
                      <p className="font-semibold text-sm leading-tight">
                        {displayName}
                      </p>
                      {isSuperAdmin && isConsumerMode ? (
                        <p className="text-xs text-muted-foreground">Customer</p>
                      ) : isSuperAdmin ? (
                        <p className="text-xs text-muted-foreground">Platform Administrator</p>
                      ) : (user as any).displayName ? (
                        <p className="text-xs text-muted-foreground">@{user.username}</p>
                      ) : null}
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                </>
              )}

              {/* Navigation items */}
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

              {/* Community */}
              <DropdownMenuItem onClick={() => navigate('/trading')}>
                <Search className="h-4 w-4 mr-2" />
                {t('navigation.trading', 'Marketplace')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/events?tab=challenges')}>
                <Trophy className="h-4 w-4 mr-2" />
                {t('navigation.challenges', 'Challenges')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/leaderboard')}>
                <Star className="h-4 w-4 mr-2" />
                {t('navigation.leaderboard', 'Leaderboard')}
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem onClick={() => user ? navigate('/settings/location') : setShowLocationModal(true)}>
                <MapPin className="h-4 w-4 mr-2" />
                {t('navigation.locationSettings', 'Location')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => user ? navigate('/settings/language') : setShowLanguageModal(true)}>
                <Globe className="h-4 w-4 mr-2" />
                {t('navigation.language', 'Language')}
              </DropdownMenuItem>
              {user && (
                <DropdownMenuItem onClick={() => navigate('/settings/notifications')}>
                  <Bell className="h-4 w-4 mr-2" />
                  {t('navigation.notificationSettings', 'Notifications')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => navigate('/settings/theme')}>
                <Palette className="h-4 w-4 mr-2" />
                {t('navigation.themeSettings', 'Theme')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/pricing')}>
                <Tag className="h-4 w-4 mr-2" />
                {t('navigation.pricing', 'Plans & Pricing')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/profile?tab=settings')}>
                <HelpCircle className="h-4 w-4 mr-2" />
                {t('navigation.helpSupport', 'Help & Support')}
              </DropdownMenuItem>

              {user && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => user.role === 'BUSINESS' ? navigate('/business-dashboard') : navigate('/profile?tab=dashboard')}>
                    <LayoutDashboard className="h-4 w-4 mr-2" />
                    {t('navigation.dashboard')}
                  </DropdownMenuItem>
                  {!(user.id === 1 || user.email === 'info@inbonaire.com' || user.username === 'inBonaire') && (
                  <DropdownMenuItem onClick={() => navigate('/wishlist')}>
                    <Heart className="h-4 w-4 mr-2" />
                    {t('navigation.favorites')}
                  </DropdownMenuItem>
                  )}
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
              {t('location.selectedLocation', 'Bonaire, Caribbean Netherlands')}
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
              { code: 'pap', name: 'Papiamento', flag: '🇧🇶' },
              { code: 'zh', name: 'Mandarin Chinese', flag: '🇨🇳' }
            ].map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setLanguage(lang.code as 'en' | 'nl' | 'es' | 'pap' | 'zh');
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