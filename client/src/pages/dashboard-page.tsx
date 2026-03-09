import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useFriends } from "@/hooks/use-friends";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  User,
  Heart,
  Calendar,
  Star,
  Trophy,
  Settings,
  LogOut,
  Eye,
  EyeOff,
  Cake,
  MessageSquare,
  Award,
  MapPin,
  Mail,
  Phone,
  Globe,
  Ticket,
  Users,
  ChevronDown,
  ChevronUp,
  Gift,
  Wallet,
  Bell,
  Store,
  Clock,
  MapPinned,
  CheckCircle2,
  XCircle,
  Loader2,
  ExternalLink,
  X,
  CreditCard,
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  ShoppingBag,
  LayoutDashboard
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { TicketDetailsPopup } from "@/components/events/TicketDetailsPopup";
import { OrderHistoryPopup } from "@/components/order-history-popup";
import { format, formatDistanceToNow } from "date-fns";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Notifications Section Component
function NotificationsSection() {
  const [expanded, setExpanded] = useState(false);
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  
  const { user } = useAuth();
  
  const { data: notifications = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/user/notifications"],
    enabled: !!user,
  });
  
  const markReadMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('PATCH', `/api/user/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/notifications"] });
    },
  });
  
  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('PATCH', '/api/user/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/notifications"] });
    },
  });
  
  const unreadCount = notifications.filter(n => !n.isRead).length;
  
  const handleNotificationDismiss = (notification: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }
  };

  const handleNotificationAction = (notification: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }
    if (notification.deepLink) {
      navigate(notification.deepLink);
    }
  };

  const handleNotificationClick = (notification: any) => {
    // Only dismiss on click if there's no deep link (no buttons shown)
    if (!notification.deepLink) {
      handleNotificationDismiss(notification);
    }
  };
  
  const getNotificationIcon = (icon: string) => {
    const iconMap: Record<string, any> = {
      message: MessageSquare,
      order: Store,
      event: Calendar,
      gift: Gift,
      payment: Wallet,
      social: Users,
      review: Star,
      alert: Bell,
      success: CheckCircle2,
      info: Bell,
      bell: Bell,
    };
    return iconMap[icon] || Bell;
  };
  
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Bell className="h-5 w-5" />
          {t('navigation.notifications', 'Notifications')}
          {unreadCount > 0 && (
            <Badge variant="destructive" className="ml-2">{unreadCount}</Badge>
          )}
        </h2>
        {unreadCount > 0 && (
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
          >
            {t('notifications.markAllRead', 'Mark all as read')}
          </Button>
        )}
      </div>
      
      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardDescription>
                  {isLoading ? t('common.loading', 'Loading...') : `${notifications.length} ${t('navigation.notifications', 'notifications')}`}
                </CardDescription>
              </div>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm">
                  {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                </Button>
              </CollapsibleTrigger>
            </div>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg animate-pulse">
                      <div className="w-10 h-10 bg-muted rounded-full"></div>
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-muted rounded w-3/4"></div>
                        <div className="h-3 bg-muted rounded w-1/2"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : notifications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Bell className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">{t('notifications.noNotifications', 'No notifications yet')}</p>
                  <p className="text-xs mt-1">{t('notifications.willAppearHere', "You'll see your notifications here")}</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {notifications.slice(0, 20).map((notification: any) => {
                    const IconComponent = getNotificationIcon(notification.icon);
                    return (
                      <div 
                        key={notification.id}
                        className={cn(
                          "flex flex-col gap-2 p-3 rounded-lg transition-colors",
                          notification.deepLink ? "" : "cursor-pointer",
                          notification.isRead 
                            ? "bg-muted/30 hover:bg-muted/50" 
                            : "bg-primary/5 hover:bg-primary/10 border-l-2 border-primary"
                        )}
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <div className="flex items-start gap-3">
                      <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                        {notification.senderPhoto ? (
                          <Avatar className="h-10 w-10">
                            <AvatarImage 
                              src={notification.senderPhoto} 
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                            <AvatarFallback>{notification.senderName?.charAt(0)}</AvatarFallback>
                          </Avatar>
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <IconComponent className="h-5 w-5 text-primary" />
                          </div>
                        )}
                      </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-sm truncate">{notification.senderName}</p>
                              <Badge variant="secondary" className="text-xs">{notification.type}</Badge>
                              {!notification.isRead && (
                                <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">
                              {notification.details}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {notification.createdAt && formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                            </p>
                          </div>
                        </div>
                        
                        {/* Show action buttons only when there's a deep link */}
                        {notification.deepLink && (
                          <div className="flex gap-2 ml-[52px]">
                            <Button
                              size="sm"
                              variant="default"
                              className="flex-1"
                              onClick={(e) => handleNotificationAction(notification, e)}
                            >
                              <ExternalLink className="h-3 w-3 mr-1" />
                              {t('common.viewAll', 'View')}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1"
                              onClick={(e) => handleNotificationDismiss(notification, e)}
                            >
                              <X className="h-3 w-3 mr-1" />
                              {t('notifications.dismiss', 'Dismiss')}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </div>
  );
}

export default function DashboardPage() {
  const { user, isLoading, logoutMutation } = useAuth();
  const [, navigate] = useLocation();
  const { friends, isLoadingFriends } = useFriends();
  const { toast } = useToast();
  const { t } = useLanguage();

  // Check URL parameters for initial tab
  const urlParams = new URLSearchParams(window.location.search);
  const tabParam = urlParams.get('tab') || 'dashboard';
  // Map old "settings" tab to "personalize" for backward compatibility
  const initialTab = tabParam === 'settings' ? 'personalize' : tabParam;
  const [activeTab, setActiveTab] = useState(initialTab);

  // Redirect to auth page if not logged in
  useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth');
    }
  }, [user, isLoading, navigate]);

  // Personalize settings state
  const [showFavorites, setShowFavorites] = useState<"PUBLIC" | "FRIENDS_ONLY" | "PRIVATE">(() => (user as any)?.profileVisibility || "PUBLIC");
  const [showBirthday, setShowBirthday] = useState(() => (user as any)?.shareBirthday !== false);
  const [showReviews, setShowReviews] = useState(() => (user as any)?.shareReviews !== false);
  const [showWishlist, setShowWishlist] = useState(() => (user as any)?.shareWishlist !== false);
  const [showChallenges, setShowChallenges] = useState(() => (user as any)?.shareChallenges !== false);
  const [showEvents, setShowEvents] = useState(() => (user as any)?.shareConfirmedEvents !== false);

  const updatePrivacyMutation = useMutation({
    mutationFn: async (updates: any) => {
      return apiRequest("PATCH", "/api/user/privacy", updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: t('profile.settingsUpdated', 'Settings updated') });
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('profile.failedToUpdateSettings', 'Failed to update settings'), variant: "destructive" });
    }
  });

  // Wallet settings state
  const [autoReloadEnabled, setAutoReloadEnabled] = useState(false);
  const [autoReloadAmount, setAutoReloadAmount] = useState("50");
  const [transactionNotificationsEnabled, setTransactionNotificationsEnabled] = useState(true);

  // Expandable card states
  const [favoritesExpanded, setFavoritesExpanded] = useState(false);
  const [friendsExpanded, setFriendsExpanded] = useState(false);

  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");

  const withdrawMutation = useMutation({
    mutationFn: async (amount: number) => {
      const res = await apiRequest("POST", "/api/wallet/withdraw", { amount });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: [`/api/wallet/${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/wallet/transactions/${user?.id}`] });
      setShowWithdrawDialog(false);
      setWithdrawAmount("");
      toast({ title: t('wallet.withdrawSuccess', 'Withdrawal successful'), description: `$${data.amount.toFixed(2)} will be transferred to your bank account.` });
    },
    onError: (error: any) => {
      toast({ title: t('wallet.withdrawFailed', 'Withdrawal failed'), description: error.message || 'Please try again', variant: "destructive" });
    }
  });

  const [showAddPaymentMethod, setShowAddPaymentMethod] = useState(false);
  const [pmCardType, setPmCardType] = useState("visa");
  const [pmLast4, setPmLast4] = useState("");
  const [pmCardholderName, setPmCardholderName] = useState("");
  const [pmExpiryMonth, setPmExpiryMonth] = useState("");
  const [pmExpiryYear, setPmExpiryYear] = useState("");
  const [pmNickname, setPmNickname] = useState("");

  const { data: paymentMethods = [], isLoading: loadingPaymentMethods } = useQuery<any[]>({
    queryKey: ["/api/payment-methods"],
    enabled: !!user
  });

  const addPaymentMethodMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/payment-methods", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      setShowAddPaymentMethod(false);
      setPmCardType("visa");
      setPmLast4("");
      setPmCardholderName("");
      setPmExpiryMonth("");
      setPmExpiryYear("");
      setPmNickname("");
      toast({ title: t('wallet.paymentMethodAdded', 'Payment method added successfully') });
    },
    onError: () => {
      toast({ title: t('wallet.failedAddPaymentMethod', 'Failed to add payment method'), variant: "destructive" });
    }
  });

  const deletePaymentMethodMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/payment-methods/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      toast({ title: t('wallet.paymentMethodRemoved', 'Payment method removed') });
    },
    onError: () => {
      toast({ title: t('wallet.failedRemovePaymentMethod', 'Failed to remove payment method'), variant: "destructive" });
    }
  });

  const setDefaultPaymentMethodMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("PATCH", `/api/payment-methods/${id}/default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      toast({ title: t('wallet.defaultPaymentUpdated', 'Default payment method updated') });
    }
  });

  // Popup states
  const [showGiftRequestsPopup, setShowGiftRequestsPopup] = useState(false);
  const [showTicketDetails, setShowTicketDetails] = useState(false);
  const [showOrderHistory, setShowOrderHistory] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [showBookingReminder, setShowBookingReminder] = useState(false);
  const [upcomingBooking, setUpcomingBooking] = useState<any>(null);

  // Fetch user's favorites
  const { data: favorites = [], isLoading: loadingFavorites } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user
  });

  // Fetch user's tickets
  const { data: tickets, isLoading: loadingTickets } = useQuery<any[]>({
    queryKey: ["/api/tickets/my"],
    enabled: !!user
  });

  // Fetch challenges
  const { data: challenges = [], isLoading: loadingChallenges } = useQuery<any[]>({
    queryKey: ["/api/challenges/active"],
    enabled: !!user,
    retry: 1
  });

  // Fetch events
  const { data: allEvents = [], isLoading: loadingEvents } = useQuery<any[]>({
    queryKey: ["/api/events"],
    enabled: !!user
  });

  // Filter for user's ticketed events
  const userEvents = (allEvents || []).filter(event => 
    (tickets || []).some(ticket => ticket.eventId === event.id && ticket.status === 'ACTIVE')
  );

  // Fetch user's orders
  const { data: ordersData, isLoading: loadingOrders } = useQuery<any[]>({
    queryKey: ["/api/orders/my"],
    enabled: !!user
  });

  // Ensure orders is always an array
  const orders = Array.isArray(ordersData) ? ordersData : [];

  // Fetch gift requests (received = pending for me, sent = gifts I sent)
  const { data: pendingGifts = [] } = useQuery<any[]>({
    queryKey: ['/api/gifts/pending'],
    enabled: !!user
  });

  const { data: sentGifts = [] } = useQuery<any[]>({
    queryKey: ['/api/gifts/sent'],
    enabled: !!user
  });

  // Combine into giftRequests object for backward compatibility
  const giftRequests = {
    received: pendingGifts,
    sent: sentGifts.filter((g: any) => g.status === 'PENDING_RECIPIENT')
  };

  // Fetch pool shares
  const { data: poolShares = [] } = useQuery<any[]>({
    queryKey: ['/api/pool-shares'],
    enabled: !!user
  });

  // Fetch user's bookings/reservations
  const { data: bookings = [], isLoading: loadingBookings } = useQuery<any[]>({
    queryKey: ['/api/bookings'],
    enabled: !!user
  });

  const { data: walletData, isLoading: loadingWallet } = useQuery<{ balance: number; hasAutoTopUp: boolean }>({
    queryKey: ['/api/wallet/balance'],
    enabled: !!user
  });

  const { data: transactions = [], isLoading: loadingTransactions } = useQuery<any[]>({
    queryKey: ['/api/wallet/transactions', user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/wallet/transactions/${user?.id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed');
      return res.json();
    },
    enabled: !!user
  });

  const [showAllTransactions, setShowAllTransactions] = useState(false);

  // Check for upcoming bookings within 12 hours and show reminder
  useEffect(() => {
    if (!bookings || bookings.length === 0) return;
    
    const now = new Date();
    const twelveHoursFromNow = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    
    // Find bookings that are within the next 12 hours
    const upcomingWithin12Hours = bookings.filter((booking: any) => {
      if (booking.status === 'CANCELLED') return false;
      
      const bookingDateStr = booking.bookingDate || booking.dateTime;
      if (!bookingDateStr) return false;
      
      // Create full datetime by combining date and time
      const bookingDate = new Date(bookingDateStr);
      if (booking.startTime) {
        const [hours, minutes] = booking.startTime.split(':').map(Number);
        bookingDate.setHours(hours, minutes, 0, 0);
      }
      
      return bookingDate > now && bookingDate <= twelveHoursFromNow;
    });
    
    // Check if we've already shown reminder for this booking (using localStorage)
    if (upcomingWithin12Hours.length > 0) {
      const closestBooking = upcomingWithin12Hours[0];
      const reminderKey = `booking_reminder_shown_${closestBooking.id}`;
      const alreadyShown = localStorage.getItem(reminderKey);
      
      if (!alreadyShown) {
        setUpcomingBooking(closestBooking);
        setShowBookingReminder(true);
        localStorage.setItem(reminderKey, 'true');
      }
    }
  }, [bookings]);

  const acceptGiftMutation = useMutation({
    mutationFn: async (giftId: number) => {
      return apiRequest('POST', `/api/gifts/${giftId}/accept`);
    },
    onSuccess: () => {
      toast({ title: t('dashboard.giftAccepted', 'Gift Accepted'), description: t('dashboard.giftAddedToAccount', 'The gift has been added to your account.') });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('dashboard.failedAcceptGift', 'Failed to accept gift.'), variant: "destructive" });
    },
  });

  const declineGiftMutation = useMutation({
    mutationFn: async (giftId: number) => {
      return apiRequest('POST', `/api/gifts/${giftId}/decline`);
    },
    onSuccess: () => {
      toast({ title: t('dashboard.giftDeclined', 'Gift Declined'), description: t('dashboard.giftHasBeenDeclined', 'The gift has been declined.') });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('dashboard.failedDeclineGift', 'Failed to decline gift.'), variant: "destructive" });
    },
  });

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate('/');
      }
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/3"></div>
            <div className="h-4 bg-muted rounded w-1/2"></div>
          </div>
        </div>
      </div>
    );
  }

  const pendingGiftsCount = giftRequests.received.length + giftRequests.sent.length;
  const activePools = poolShares.filter((p: any) => p.status === 'OPEN' || p.status === 'COLLECTING');

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <div className="container mx-auto px-4 py-6 pb-24 max-w-7xl">
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold mb-2">
                {user ? `${t('business.dashboard.welcome', 'Welcome')}, ${(user as any).displayName || user.fullName || user.username}!` : t('profile.accountSettings', 'Account')}
              </h1>
              <p className="text-muted-foreground">
                {t('profile.manageProfile', 'Manage your profile, preferences, and account settings')}
              </p>
            </div>
            {!isLoading && user?.role === 'SUPERADMIN' && (
              <Button
                onClick={() => navigate('/admin-dashboard')}
                variant="outline"
                className="flex items-center gap-2 border-amber-500 text-amber-600 hover:bg-amber-50"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden sm:inline">Control Center</span>
              </Button>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard">
              <Heart className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('navigation.dashboard', 'Dashboard')}</span>
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages">
              <MessageSquare className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('navigation.messages', 'Messages')}</span>
            </TabsTrigger>
            <TabsTrigger value="profile" data-testid="tab-public-profile">
              <User className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('navigation.profile', 'Profile')}</span>
            </TabsTrigger>
            <TabsTrigger value="inwallet" data-testid="tab-inwallet">
              <Wallet className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('navigation.wallet', 'inWallet')}</span>
            </TabsTrigger>
            <TabsTrigger value="personalize" data-testid="tab-personalize">
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('settings.general', 'Personalize')}</span>
            </TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB - COMPLETELY REDESIGNED */}
          <TabsContent value="dashboard" className="space-y-8">
            {!user ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t('navigation.dashboard', 'Dashboard')}</CardTitle>
                  <CardDescription>
                    {t('auth.signInToAccessProfile', 'Sign in to access your personalized dashboard')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-muted-foreground">
                    {t('dashboard.signInPrompt', 'Access your favorites, orders, bookings, and more by signing in or creating an account.')}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button onClick={() => navigate('/auth')} data-testid="button-login">
                      {t('common.signIn', 'Sign In')}
                    </Button>
                    <Button variant="outline" onClick={() => navigate('/auth')} data-testid="button-register">
                      {t('auth.createAccount', 'Create Account')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                <NotificationsSection />
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
                          <ShoppingBag className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">{t('orders.myOrders', 'Total Orders')}</p>
                          <p className="text-xl font-bold">{loadingOrders ? '—' : orders.length}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-red-100 flex items-center justify-center">
                          <Heart className="h-5 w-5 text-red-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">{t('navigation.favorites', 'Favorites')}</p>
                          <p className="text-xl font-bold">{loadingFavorites ? '—' : favorites.length}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center">
                          <Wallet className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">{t('wallet.balance', 'Wallet Balance')}</p>
                          <p className="text-xl font-bold">
                            {loadingWallet ? '—' : `$${(walletData?.balance ?? 0).toFixed(2)}`}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-purple-100 flex items-center justify-center">
                          <Calendar className="h-5 w-5 text-purple-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">{t('business.dashboard.overview.upcomingBookings', 'Upcoming Bookings')}</p>
                          <p className="text-xl font-bold">
                            {loadingBookings ? '—' : bookings.filter((b: any) => {
                              const d = b.startTime || b.bookingDate || b.dateTime;
                              return d && new Date(d) > new Date() && b.status !== 'CANCELLED';
                            }).length}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>


                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">{t('dashboard.quickLists', 'Quick Lists')}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Favorites Card */}
                    <Collapsible open={favoritesExpanded} onOpenChange={setFavoritesExpanded}>
                      <Card className="hover:shadow-lg transition-shadow" data-testid="favorites-card">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Heart className="h-6 w-6 text-red-500" />
                              <div>
                                <CardTitle className="text-lg">{t('navigation.favorites', 'Favorites')}</CardTitle>
                                <CardDescription className="text-sm">
                                  {loadingFavorites ? t('common.loading', 'Loading...') : `${favorites.length} ${t('profile.savedBusinesses', 'saved businesses')}`}
                                </CardDescription>
                              </div>
                            </div>
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm" data-testid="favorites-toggle">
                                {favoritesExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                              </Button>
                            </CollapsibleTrigger>
                          </div>
                        </CardHeader>
                        <CollapsibleContent>
                          <CardContent className="pt-0">
                            {loadingFavorites ? (
                              <div className="space-y-3">
                                {[1, 2, 3].map((i) => (
                                  <div key={i} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg animate-pulse">
                                    <div className="w-12 h-12 bg-muted rounded"></div>
                                    <div className="flex-1 space-y-2">
                                      <div className="h-4 bg-muted rounded w-3/4"></div>
                                      <div className="h-3 bg-muted rounded w-1/2"></div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : favorites.length === 0 ? (
                              <div className="text-center py-8 text-muted-foreground">
                                <Heart className="h-12 w-12 mx-auto mb-3 opacity-20" />
                                <p className="text-sm">{t('profile.noFavorites', 'No favorites yet')}</p>
                                <p className="text-xs mt-1">{t('profile.startExploring', 'Start exploring and save your favorite businesses!')}</p>
                              </div>
                            ) : (
                              <div className="space-y-2 max-h-80 overflow-y-auto">
                                {favorites.map((fav, idx) => (
                                  <div 
                                    key={idx} 
                                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                                    data-testid={`favorite-item-${idx}`}
                                  >
                                    <div className="flex items-center gap-3 flex-1">
                                      <div className="w-12 h-12 rounded bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                                        {fav.business?.imageUrl ? (
                                          <img 
                                            src={fav.business.imageUrl} 
                                            alt={fav.business?.name}
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                              e.currentTarget.style.display = 'none';
                                              const fallback = e.currentTarget.parentElement?.querySelector('.fallback-icon');
                                              if (fallback) (fallback as HTMLElement).style.display = 'flex';
                                            }}
                                          />
                                        ) : null}
                                        <div className={cn(
                                          "fallback-icon items-center justify-center w-full h-full bg-muted text-muted-foreground",
                                          fav.business?.imageUrl ? "hidden" : "flex"
                                        )}>
                                          <Store className="h-6 w-6" />
                                        </div>
                                      </div>
                                      <div>
                                        <p className="font-medium text-sm">{fav.business?.name || t('common.business', 'Business')}</p>
                                        <div className="flex items-center gap-1 mt-1">
                                          <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                                          <span className="text-xs text-muted-foreground">{fav.business?.avgRating || 'N/A'}</span>
                                        </div>
                                      </div>
                                    </div>
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => navigate(`/businesses/${fav.businessId}`)}
                                      data-testid={`view-favorite-${idx}`}
                                    >
                                      {t('common.view', 'View')}
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>

                    {/* Friends Card */}
                    <Collapsible open={friendsExpanded} onOpenChange={setFriendsExpanded}>
                      <Card className="hover:shadow-lg transition-shadow" data-testid="friends-card">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Users className="h-6 w-6 text-red-500" />
                              <div>
                                <CardTitle className="text-lg">{t('profile.friends', 'Friends')}</CardTitle>
                                <CardDescription className="text-sm">
                                  {isLoadingFriends ? t('common.loading', 'Loading...') : `${friends.length} ${t('profile.friends', 'friends')}`}
                                </CardDescription>
                              </div>
                            </div>
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm" data-testid="friends-toggle">
                                {friendsExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                              </Button>
                            </CollapsibleTrigger>
                          </div>
                        </CardHeader>
                        <CollapsibleContent>
                          <CardContent className="pt-0">
                            {isLoadingFriends ? (
                              <div className="space-y-3">
                                {[1, 2, 3].map((i) => (
                                  <div key={i} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg animate-pulse">
                                    <div className="w-10 h-10 bg-muted rounded-full"></div>
                                    <div className="flex-1 space-y-2">
                                      <div className="h-4 bg-muted rounded w-2/3"></div>
                                      <div className="h-3 bg-muted rounded w-1/2"></div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : friends.length === 0 ? (
                              <div className="text-center py-8 text-muted-foreground">
                                <Users className="h-12 w-12 mx-auto mb-3 opacity-20" />
                                <p className="text-sm">{t('profile.noFriends', 'No friends yet')}</p>
                                <p className="text-xs mt-1">{t('profile.connectWithOthers', 'Connect with others to share experiences!')}</p>
                              </div>
                            ) : (
                              <div className="space-y-2 max-h-80 overflow-y-auto">
                                {friends.map((friend: any, idx: number) => (
                                  <div 
                                    key={idx} 
                                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                                    data-testid={`friend-item-${idx}`}
                                  >
                                    <div className="flex items-center gap-3 flex-1">
                                      <Avatar className="h-10 w-10">
                                        <AvatarImage src={friend.profilePicture} />
                                        <AvatarFallback>
                                          {friend.fullName?.[0]?.toUpperCase() || friend.username?.[0]?.toUpperCase() || 'U'}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div>
                                        <p className="font-medium text-sm">{friend.fullName || friend.username}</p>
                                        <p className="text-xs text-muted-foreground">@{friend.username}</p>
                                      </div>
                                    </div>
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => navigate('/chat')}
                                      data-testid={`message-friend-${idx}`}
                                    >
                                      {t('messages.sendMessage', 'Message')}
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>
                  </div>
                </div>

                {/* MY RESERVATIONS & APPOINTMENTS SECTION */}
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    {t('orders.myBookings', 'My Bookings & Appointments')}
                  </h2>
                  <Card className="hover:shadow-lg transition-shadow">
                    <CardContent className="pt-6">
                      {loadingBookings ? (
                        <div className="space-y-3">
                          {[1, 2, 3].map((i) => (
                            <div key={i} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg animate-pulse">
                              <div className="w-12 h-12 bg-muted rounded"></div>
                              <div className="flex-1 space-y-2">
                                <div className="h-4 bg-muted rounded w-3/4"></div>
                                <div className="h-3 bg-muted rounded w-1/2"></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : bookings.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Calendar className="h-12 w-12 mx-auto mb-3 opacity-20" />
                          <p className="text-sm">{t('orders.noBookings', 'No upcoming bookings')}</p>
                          <p className="text-xs mt-1">{t('orders.bookServicePrompt', 'Book a service or make a reservation!')}</p>
                        </div>
                      ) : (
                        <div className="space-y-3 max-h-[500px] overflow-y-auto">
                          {bookings.map((booking: any) => {
                            const bookingDate = booking.startTime || booking.bookingDate || booking.dateTime;
                            const formattedDate = bookingDate ? format(new Date(bookingDate), 'EEEE, MMM d, yyyy') : t('orders.dateTBD', 'Date TBD');
                            const formattedTime = bookingDate ? format(new Date(bookingDate), 'h:mm a') : t('orders.timeTBD', 'Time TBD');
                            const statusColor = booking.status === 'CONFIRMED' ? 'default' : 
                                               booking.status === 'PENDING' ? 'secondary' : 
                                               booking.status === 'CANCELLED' ? 'destructive' : 
                                               booking.status === 'COMPLETED' ? 'outline' : 'outline';
                            const isPast = bookingDate ? new Date(bookingDate) < new Date() : false;
                            const canCancel = !isPast && booking.status !== 'CANCELLED' && booking.status !== 'COMPLETED';
                            
                            return (
                              <div 
                                key={booking.id} 
                                className={cn(
                                  "p-4 rounded-lg border transition-colors",
                                  isPast ? "bg-muted/30 opacity-75" : "bg-muted/50 hover:bg-muted"
                                )}
                                data-testid={`booking-item-${booking.id}`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-3 flex-1 min-w-0">
                                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                                      <Calendar className="h-5 w-5 text-primary" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-sm truncate">{booking.businessName || t('orders.appointment', 'Appointment')}</p>
                                      {booking.serviceName && (
                                        <p className="text-xs text-primary font-medium mt-0.5">{booking.serviceName}</p>
                                      )}
                                      <div className="flex items-center gap-2 mt-1">
                                        <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                                        <span className="text-xs text-muted-foreground">
                                          {formattedDate} at {formattedTime}
                                        </span>
                                      </div>
                                      {booking.staffName && (
                                        <div className="flex items-center gap-2 mt-1">
                                          <User className="h-3 w-3 text-muted-foreground shrink-0" />
                                          <span className="text-xs text-muted-foreground">
                                            {t('orders.withStaff', 'with')} {booking.staffName}
                                          </span>
                                        </div>
                                      )}
                                      {booking.totalAmount && Number(booking.totalAmount) > 0 && (
                                        <p className="text-xs font-medium text-green-600 mt-1">
                                          ${Number(booking.totalAmount).toFixed(2)}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex flex-col items-end gap-2 shrink-0">
                                    <Badge variant={statusColor}>
                                      {booking.status === 'CONFIRMED' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                      {booking.status === 'CANCELLED' && <XCircle className="h-3 w-3 mr-1" />}
                                      {booking.status}
                                    </Badge>
                                    <div className="flex gap-1">
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        className="h-7 text-xs px-2"
                                        onClick={() => navigate(`/businesses/${booking.businessId}`)}
                                      >
                                        {t('common.view', 'View')}
                                      </Button>
                                      {canCancel && (
                                        <Button 
                                          size="sm" 
                                          variant="ghost"
                                          className="h-7 text-xs px-2 text-destructive hover:text-destructive"
                                          onClick={async () => {
                                            try {
                                              await apiRequest("POST", `/api/bookings/${booking.id}/cancel`, { reason: "Cancelled by customer" });
                                              queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
                                            } catch (err) {
                                              console.error('Failed to cancel booking:', err);
                                            }
                                          }}
                                        >
                                          {t('common.cancel', 'Cancel')}
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* SECTION 2: QUICK ACTIONS */}
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">{t('dashboard.quickActions', 'Quick Actions')}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Gift & Invite Requests Card */}
                    <Card 
                      className="hover:shadow-lg transition-shadow cursor-pointer"
                      onClick={() => setShowGiftRequestsPopup(true)}
                      data-testid="gift-requests-card"
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <Gift className="h-6 w-6 text-red-500" />
                              {pendingGiftsCount > 0 && (
                                <Badge 
                                  className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs"
                                  data-testid="gift-badge-count"
                                >
                                  {pendingGiftsCount}
                                </Badge>
                              )}
                            </div>
                            <div>
                              <CardTitle className="text-lg">{t('dashboard.giftInviteRequests', 'Gift & Invite Requests')}</CardTitle>
                              <CardDescription className="text-sm">
                                {pendingGiftsCount} {t('common.pending', 'pending')} {pendingGiftsCount === 1 ? t('common.request', 'request') : t('common.requests', 'requests')}
                              </CardDescription>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{t('dashboard.receivedGifts', 'Received Gifts')}</span>
                            <Badge variant="secondary">{giftRequests.received.length}</Badge>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{t('dashboard.sentInvites', 'Sent Invites')}</span>
                            <Badge variant="secondary">{giftRequests.sent.length}</Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Pool Share Card */}
                    <Card className="hover:shadow-lg transition-shadow" data-testid="pool-share-card">
                      <CardHeader>
                        <div className="flex items-center gap-3">
                          <Wallet className="h-6 w-6 text-red-500" />
                          <div>
                            <CardTitle className="text-lg">{t('wallet.poolShare', 'Pool Share')}</CardTitle>
                            <CardDescription className="text-sm">
                              {activePools.length} {t('common.active', 'active')} {activePools.length === 1 ? t('wallet.pool', 'pool') : t('wallet.pools', 'pools')}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {activePools.length === 0 ? (
                          <div className="text-center py-4 text-muted-foreground">
                            <Wallet className="h-10 w-10 mx-auto mb-2 opacity-20" />
                            <p className="text-sm">{t('wallet.noActivePools', 'No active pools')}</p>
                            <p className="text-xs mt-1">{t('wallet.createPoolPrompt', 'Create a pool to split payments with friends!')}</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {activePools.map((pool: any) => {
                              const total = parseFloat(pool.totalAmount || 0);
                              const collected = parseFloat(pool.collectedAmount || 0);
                              const progressPercent = total > 0 ? (collected / total) * 100 : 0;
                              return (
                                <div 
                                  key={pool.id}
                                  className="p-3 bg-muted/50 rounded-lg space-y-2"
                                  data-testid={`pool-item-${pool.id}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <p className="font-medium text-sm">{pool.businessName || `Pool #${pool.poolCode?.slice(-6) || pool.id}`}</p>
                                    <Badge variant="default" className="text-xs">{pool.status}</Badge>
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>{pool.participants?.length || 0} {t('wallet.participants', 'participants')}</span>
                                    <span>${collected.toFixed(2)} / ${total.toFixed(2)}</span>
                                  </div>
                                  <Progress value={progressPercent} className="h-2" />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Order History Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Store className="h-5 w-5" />
                      {t('orders.orderHistory', 'Order History')}
                    </CardTitle>
                    <CardDescription>{t('orders.viewFilterOrders', 'View and filter your past orders by month and year')}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      variant="default" 
                      className="w-full"
                      onClick={() => setShowOrderHistory(true)}
                      data-testid="open-order-history"
                    >
                      {t('orders.viewOrderHistory', 'View Order History')}
                    </Button>
                  </CardContent>
                </Card>

                {/* Order History Popup */}
                <OrderHistoryPopup 
                  open={showOrderHistory} 
                  onOpenChange={setShowOrderHistory} 
                />

                {/* SECTION 4: CHALLENGES */}
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">{t('dashboard.activeChallenges', 'Active Challenges')}</h2>
                  {loadingChallenges ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[1, 2, 3, 4].map((i) => (
                        <Card key={i} className="animate-pulse">
                          <div className="h-32 bg-muted rounded-t-lg"></div>
                          <CardContent className="pt-4">
                            <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                            <div className="h-3 bg-muted rounded w-1/2"></div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : challenges.length === 0 ? (
                    <Card>
                      <CardContent className="text-center py-12">
                        <Trophy className="h-16 w-16 mx-auto mb-4 opacity-20" />
                        <p className="text-muted-foreground">{t('dashboard.noActiveChallenges', 'No active challenges')}</p>
                        <p className="text-sm text-muted-foreground mt-1">{t('dashboard.browseChallengesPrompt', 'Check out the Challenges page to join new adventures!')}</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/challenges')}
                        >
                          {t('dashboard.browseChallenges', 'Browse Challenges')}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {challenges.slice(0, 4).map((challenge, idx) => {
                        // Use real progress if available, otherwise default to 0
                        const progress = challenge.progress ?? challenge.progressPercentage ?? 0;
                        return (
                          <Card 
                            key={challenge.id || idx}
                            className="hover:shadow-lg transition-shadow cursor-pointer overflow-hidden"
                            data-testid={`challenge-card-${challenge.id || idx}`}
                          >
                            <div className="relative h-32 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                              <Trophy className="h-12 w-12 text-primary opacity-80" />
                              {challenge.imageUrl && (
                                <img 
                                  src={challenge.imageUrl} 
                                  alt={challenge.title}
                                  className="absolute inset-0 w-full h-full object-cover"
                                />
                              )}
                            </div>
                            <CardContent className="pt-4">
                              <h3 className="font-semibold text-sm mb-2 line-clamp-2">{challenge.title}</h3>
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-muted-foreground">{t('common.progress', 'Progress')}</span>
                                  <span className="font-medium">{progress}%</span>
                                </div>
                                <Progress value={progress} className="h-2" />
                                <Badge variant="secondary" className="w-full justify-center text-xs">
                                  {progress === 100 ? t('common.completed', 'Completed') : t('common.inProgress', 'In Progress')}
                                </Badge>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* SECTION 4: MY TICKETS */}
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">{t('dashboard.myTickets', 'My Tickets')}</h2>
                  {loadingTickets ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[1, 2, 3, 4].map((i) => (
                        <Card key={i} className="animate-pulse">
                          <div className="h-40 bg-muted rounded-t-lg"></div>
                          <CardContent className="pt-4">
                            <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                            <div className="h-3 bg-muted rounded w-1/2"></div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : !tickets || tickets.length === 0 ? (
                    <Card>
                      <CardContent className="text-center py-12">
                        <Ticket className="h-16 w-16 mx-auto mb-4 opacity-20" />
                        <p className="text-muted-foreground">{t('dashboard.noTickets', 'No tickets purchased yet')}</p>
                        <p className="text-sm text-muted-foreground mt-1">{t('dashboard.purchaseTicketsPrompt', 'Purchase event tickets to see them here!')}</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/events')}
                        >
                          {t('dashboard.browseEvents', 'Browse Events')}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {tickets.map((ticket, idx) => {
                        const statusVariant = 
                          ticket.status === 'ACTIVE' ? 'default' : 
                          ticket.status === 'USED' ? 'secondary' : 
                          'destructive';

                        return (
                          <Card 
                            key={idx}
                            className="hover:shadow-lg transition-shadow cursor-pointer overflow-hidden"
                            onClick={() => {
                              setSelectedTicket(ticket);
                              setShowTicketDetails(true);
                            }}
                            data-testid={`ticket-card-${idx}`}
                          >
                            <div className="relative h-40">
                              {ticket.event?.imageUrl ? (
                                <img 
                                  src={ticket.event.imageUrl} 
                                  alt={ticket.event.title || 'Event'}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                                  <Ticket className="h-12 w-12 text-primary opacity-80" />
                                </div>
                              )}
                              <div className="absolute top-2 right-2 bg-background/90 rounded-full p-2">
                                <Ticket className="h-5 w-5 text-primary" />
                              </div>
                              <Badge 
                                variant={statusVariant}
                                className="absolute bottom-2 left-2"
                                data-testid={`ticket-status-${idx}`}
                              >
                                {ticket.status}
                              </Badge>
                            </div>
                            <CardContent className="pt-4 space-y-2">
                              <h3 className="font-semibold text-sm line-clamp-2">
                                {ticket.event?.title || t('dashboard.eventTicket', 'Event Ticket')}
                              </h3>
                              {ticket.event?.startDate && (
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <Calendar className="h-3 w-3" />
                                  <span>{format(new Date(ticket.event.startDate), 'MMM d, yyyy')}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span className="font-medium">#{ticket.ticketNumber}</span>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* SECTION 5: UPCOMING EVENTS */}
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">{t('dashboard.upcomingEvents', 'Upcoming Events')}</h2>
                  {loadingEvents ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[1, 2, 3, 4].map((i) => (
                        <Card key={i} className="animate-pulse">
                          <div className="h-40 bg-muted rounded-t-lg"></div>
                          <CardContent className="pt-4">
                            <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                            <div className="h-3 bg-muted rounded w-1/2"></div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : userEvents.length === 0 ? (
                    <Card>
                      <CardContent className="text-center py-12">
                        <Calendar className="h-16 w-16 mx-auto mb-4 opacity-20" />
                        <p className="text-muted-foreground">{t('dashboard.noUpcomingEvents', 'No upcoming events')}</p>
                        <p className="text-sm text-muted-foreground mt-1">{t('dashboard.discoverEvents', 'Discover exciting events happening in Bonaire!')}</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/events')}
                        >
                          {t('dashboard.browseEvents', 'Browse Events')}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {userEvents.map((event, idx) => {
                        const eventDate = new Date(event.startDate);
                        const isUpcoming = eventDate > new Date();
                        const statusBadge = isUpcoming ? 'UPCOMING' : 'LIVE';
                        const statusVariant = isUpcoming ? 'secondary' : 'default';

                        return (
                          <Card 
                            key={idx}
                            className="hover:shadow-lg transition-shadow cursor-pointer overflow-hidden"
                            data-testid={`event-card-${idx}`}
                          >
                            <div className="relative h-40">
                              {event.imageUrl ? (
                                <img 
                                  src={event.imageUrl} 
                                  alt={event.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                                  <Calendar className="h-12 w-12 text-primary opacity-80" />
                                </div>
                              )}
                              <Badge 
                                variant={statusVariant}
                                className="absolute top-2 right-2"
                                data-testid={`event-status-${idx}`}
                              >
                                {statusBadge}
                              </Badge>
                            </div>
                            <CardContent className="pt-4 space-y-2">
                              <h3 className="font-semibold text-sm line-clamp-2">{event.title}</h3>
                              <div className="space-y-1 text-xs text-muted-foreground">
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-3 w-3" />
                                  <span>{format(eventDate, 'MMM d, yyyy')}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Clock className="h-3 w-3" />
                                  <span>{format(eventDate, 'h:mm a')}</span>
                                </div>
                                {event.location && (
                                  <div className="flex items-center gap-2">
                                    <MapPinned className="h-3 w-3" />
                                    <span className="line-clamp-1">{event.location}</span>
                                  </div>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </TabsContent>

          {/* PROFILE TAB - Keep existing */}
          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.publicProfile', 'Your Public Profile')}</CardTitle>
                <CardDescription>
                  {t('profile.howOthersSee', 'This is how other users see your profile')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-col items-center text-center space-y-4">
                  <Avatar className="h-24 w-24">
                    <AvatarImage src={user?.profilePicture || undefined} />
                    <AvatarFallback className="text-2xl">
                      {user?.username?.[0]?.toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-xl font-bold">{user?.fullName || user?.username || t('profile.guestUser', 'Guest User')}</h3>
                    <p className="text-muted-foreground">@{user?.username || 'guest'}</p>
                    {user && (
                      <p className="text-sm text-muted-foreground mt-1">
                        ID: #{user.id || '000000'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    <span>{t('profile.location', 'Kralendijk, Bonaire')}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* PERSONALIZE TAB - Merged with Settings */}
          <TabsContent value="personalize" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.profileVisibility', 'Profile Visibility')}</CardTitle>
                <CardDescription>
                  {t('profile.controlVisibility', 'Control what information is visible on your public profile')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="favorites-visibility">{t('profile.favoritesVisibility', 'Favorites Visibility')}</Label>
                      <p className="text-sm text-muted-foreground">{t('profile.whoCanSeeFavorites', 'Who can see your favorite businesses')}</p>
                    </div>
                    <select 
                      id="favorites-visibility"
                      value={showFavorites}
                      onChange={(e) => {
                        const val = e.target.value as any;
                        setShowFavorites(val);
                        updatePrivacyMutation.mutate({ profileVisibility: val });
                      }}
                      className="border rounded-md px-3 py-2 text-sm"
                      data-testid="select-favorites-visibility"
                    >
                      <option value="PUBLIC">{t('common.public', 'Public')}</option>
                      <option value="FRIENDS_ONLY">{t('profile.friendsOnly', 'Friends Only')}</option>
                      <option value="PRIVATE">{t('common.private', 'Private')}</option>
                    </select>
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-birthday">{t('profile.showBirthday', 'Show Birthday')}</Label>
                      <p className="text-sm text-muted-foreground">{t('profile.displayBirthday', 'Display your birthday to friends')}</p>
                    </div>
                    <Switch
                      id="show-birthday"
                      checked={showBirthday}
                      onCheckedChange={(val) => {
                        setShowBirthday(val);
                        updatePrivacyMutation.mutate({ shareBirthday: val });
                      }}
                      data-testid="switch-show-birthday"
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-reviews">{t('profile.showReviews', 'Show Reviews')}</Label>
                      <p className="text-sm text-muted-foreground">{t('profile.displayReviews', 'Display your reviews on your profile')}</p>
                    </div>
                    <Switch
                      id="show-reviews"
                      checked={showReviews}
                      onCheckedChange={(val) => {
                        setShowReviews(val);
                        updatePrivacyMutation.mutate({ shareReviews: val });
                      }}
                      data-testid="switch-show-reviews"
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-challenges">{t('profile.showChallenges', 'Show Challenges')}</Label>
                      <p className="text-sm text-muted-foreground">{t('profile.displayChallenges', 'Display your challenge progress')}</p>
                    </div>
                    <Switch
                      id="show-challenges"
                      checked={showChallenges}
                      onCheckedChange={(val) => {
                        setShowChallenges(val);
                        updatePrivacyMutation.mutate({ shareChallenges: val });
                      }}
                      data-testid="switch-show-challenges"
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-events">{t('profile.showEvents', 'Show Events')}</Label>
                      <p className="text-sm text-muted-foreground">{t('profile.displayEvents', "Display events you're attending")}</p>
                    </div>
                    <Switch
                      id="show-events"
                      checked={showEvents}
                      onCheckedChange={(val) => {
                        setShowEvents(val);
                        updatePrivacyMutation.mutate({ shareConfirmedEvents: val });
                      }}
                      data-testid="switch-show-events"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('profile.accountSettings', 'Account Settings')}</CardTitle>
                <CardDescription>
                  {t('profile.managePreferences', 'Manage your account preferences and security')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="email">{t('profile.email', 'Email')}</Label>
                    <Input
                      id="email"
                      type="email"
                      value={user?.email || ''}
                      disabled
                      className="mt-1"
                      data-testid="input-email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="username">{t('profile.username', 'Username')}</Label>
                    <Input
                      id="username"
                      value={user?.username || ''}
                      disabled
                      className="mt-1"
                      data-testid="input-username"
                    />
                  </div>
                  <Separator />
                  <Button
                    variant="destructive"
                    onClick={handleLogout}
                    data-testid="button-logout"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    {t('common.signOut', 'Sign Out')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* INWALLET TAB - New */}
          <TabsContent value="inwallet" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('wallet.inWalletAccount', 'inWallet Account')}</CardTitle>
                <CardDescription>
                  {t('wallet.manageBalance', 'Manage your inWallet balance and payment methods')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{t('wallet.availableBalance', 'Available Balance')}</p>
                      <h2 className="text-3xl font-bold">
                        {loadingWallet ? (
                          <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        ) : (
                          `$${(walletData?.balance ?? 0).toFixed(2)}`
                        )}
                      </h2>
                    </div>
                    <Wallet className="h-12 w-12 text-primary opacity-80" />
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" data-testid="button-add-funds" onClick={() => { navigate('/profile?tab=wallet'); toast({ title: t('wallet.addFunds', 'Add Funds'), description: t('wallet.navigateToWallet', 'Navigate to your wallet to add funds.') }); }}>
                      {t('wallet.addFunds', 'Add Funds')}
                    </Button>
                    {(user?.role === 'BUSINESS' || user?.role === 'SUPERADMIN' || user?.role === 'ADMIN') && (
                      <Button variant="outline" className="flex-1" data-testid="button-withdraw" onClick={() => setShowWithdrawDialog(true)}>
                        {t('wallet.withdraw', 'Withdraw')}
                      </Button>
                    )}
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="font-semibold">{t('wallet.transactionHistory', 'Transaction History')}</h3>
                  {loadingTransactions ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : transactions.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Wallet className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm">{t('wallet.noTransactions', 'No transactions yet')}</p>
                      <p className="text-xs mt-1">{t('wallet.transactionHistoryAppear', 'Your transaction history will appear here')}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(showAllTransactions ? transactions : transactions.slice(0, 10)).map((tx: any) => {
                        const isCredit = tx.type === 'CREDIT' || tx.type === 'TOP_UP' || tx.type === 'REFUND' || tx.type === 'credit' || tx.type === 'top_up' || tx.type === 'refund';
                        return (
                          <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg border">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "h-9 w-9 rounded-full flex items-center justify-center",
                                isCredit ? "bg-green-100" : "bg-red-100"
                              )}>
                                {isCredit ? (
                                  <ArrowDownRight className="h-4 w-4 text-green-600" />
                                ) : (
                                  <ArrowUpRight className="h-4 w-4 text-red-600" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{tx.description || tx.type}</p>
                                <p className="text-xs text-muted-foreground">
                                  {tx.createdAt && formatDistanceToNow(new Date(tx.createdAt), { addSuffix: true })}
                                </p>
                              </div>
                            </div>
                            <span className={cn(
                              "text-sm font-semibold",
                              isCredit ? "text-green-600" : "text-red-600"
                            )}>
                              {isCredit ? '+' : '-'}${Math.abs(tx.amount).toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                      {!showAllTransactions && transactions.length > 10 && (
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => setShowAllTransactions(true)}
                        >
                          {t('common.viewAll', 'View All')} ({transactions.length} {t('wallet.transactions', 'transactions')})
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{t('wallet.paymentMethods', 'Payment Methods')}</h3>
                    <Button variant="outline" size="sm" data-testid="button-add-payment-method" onClick={() => setShowAddPaymentMethod(true)}>
                      <Plus className="h-4 w-4 mr-1" />
                      {t('common.add', 'Add')}
                    </Button>
                  </div>
                  {loadingPaymentMethods ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : paymentMethods.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <CreditCard className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm">{t('wallet.noPaymentMethods', 'No payment methods added')}</p>
                      <p className="text-xs mt-1">{t('wallet.addCardPrompt', 'Add a credit or debit card to use with inWallet')}</p>
                      <Button variant="outline" className="mt-4" onClick={() => setShowAddPaymentMethod(true)}>
                        <Plus className="h-4 w-4 mr-1" />
                        {t('wallet.addPaymentMethod', 'Add Payment Method')}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {paymentMethods.map((pm: any) => (
                        <div key={pm.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            <CreditCard className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="text-sm font-medium">
                                {pm.nickname || `${(pm.cardType || 'card').charAt(0).toUpperCase() + (pm.cardType || 'card').slice(1)} ****${pm.last4}`}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {pm.expiryMonth && pm.expiryYear ? `${t('wallet.expires', 'Expires')} ${pm.expiryMonth}/${pm.expiryYear}` : pm.cardType}
                              </p>
                            </div>
                            {pm.isDefault && <Badge variant="secondary" className="text-xs">{t('common.default', 'Default')}</Badge>}
                          </div>
                          <div className="flex items-center gap-1">
                            {!pm.isDefault && (
                              <Button variant="ghost" size="sm" className="text-xs" onClick={() => setDefaultPaymentMethodMutation.mutate(pm.id)}>
                                {t('wallet.setDefault', 'Set Default')}
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deletePaymentMethodMutation.mutate(pm.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="font-semibold">{t('wallet.walletSettings', 'Wallet Settings')}</h3>
                  <div className="space-y-3">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="auto-reload">{t('wallet.autoReload', 'Auto-Reload')}</Label>
                          <p className="text-sm text-muted-foreground">{t('wallet.autoReloadDesc', 'Automatically add funds when balance is low')}</p>
                        </div>
                        <Switch
                          id="auto-reload"
                          checked={autoReloadEnabled}
                          onCheckedChange={setAutoReloadEnabled}
                          data-testid="switch-auto-reload"
                        />
                      </div>
                      {autoReloadEnabled && (
                        <div className="pl-4 border-l-2 border-primary/20 space-y-2">
                          <Label htmlFor="auto-reload-amount">{t('wallet.reloadAmount', 'Reload Amount (Max $200)')}</Label>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">$</span>
                            <Input
                              id="auto-reload-amount"
                              type="number"
                              min="10"
                              max="200"
                              step="10"
                              value={autoReloadAmount}
                              onChange={(e) => {
                                const value = Math.min(200, Math.max(10, parseInt(e.target.value) || 10));
                                setAutoReloadAmount(value.toString());
                              }}
                              className="w-24"
                              data-testid="input-auto-reload-amount"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {t('wallet.autoReloadExplain', `When your balance drops below $10, we'll automatically add $${autoReloadAmount} to your wallet.`)}
                          </p>
                        </div>
                      )}
                    </div>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="notifications">{t('wallet.transactionNotifications', 'Transaction Notifications')}</Label>
                          <p className="text-sm text-muted-foreground">{t('wallet.getNotified', 'Get notified for all transactions')}</p>
                        </div>
                        <Switch
                          id="notifications"
                          checked={transactionNotificationsEnabled}
                          onCheckedChange={setTransactionNotificationsEnabled}
                          data-testid="switch-notifications"
                        />
                      </div>
                      {transactionNotificationsEnabled && (
                        <div className="pl-4 border-l-2 border-primary/20 space-y-2">
                          <p className="text-sm text-muted-foreground">
                            <Bell className="h-4 w-4 inline mr-1" />
                            {t('wallet.notificationsSentVia', 'Notifications are sent via:')}
                          </p>
                          <ul className="text-xs text-muted-foreground space-y-1 ml-5">
                            <li>• {t('wallet.pushNotifications', 'Push notifications on your device')}</li>
                            <li>• {t('wallet.inAppNotifications', 'In-app notification bell (top right)')}</li>
                            <li>• {t('wallet.transactionAppears', 'Each transaction appears in your Transaction History above')}</li>
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MESSAGES TAB - Keep existing */}
          <TabsContent value="messages" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('navigation.messages', 'Messages')}</CardTitle>
                <CardDescription>
                  {t('messages.viewConversations', 'View and manage your conversations')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12">
                  <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground">{t('messages.noMessages', 'No messages yet')}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('messages.startConversation', 'Start a conversation with your friends!')}
                  </p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => navigate('/chat')}
                    data-testid="button-go-to-chat"
                  >
                    {t('messages.goToChat', 'Go to Chat')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Gift & Invite Requests Popup */}
      <Dialog open={showGiftRequestsPopup} onOpenChange={setShowGiftRequestsPopup}>
        <DialogContent className="max-w-2xl" data-testid="gift-requests-popup">
          <DialogHeader>
            <DialogTitle>{t('dashboard.giftInviteRequests', 'Gift & Invite Requests')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Received Gifts */}
            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Gift className="h-5 w-5 text-primary" />
                {t('dashboard.receivedGifts', 'Received Gifts')}
              </h3>
              {giftRequests.received.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">{t('dashboard.noReceivedGifts', 'No received gifts')}</p>
              ) : (
                <div className="space-y-3">
                  {giftRequests.received.map((gift: any) => (
                    <div 
                      key={gift.id}
                      className="p-4 border rounded-lg space-y-3"
                      data-testid={`received-gift-${gift.id}`}
                    >
                      <div>
                        <p className="font-medium text-sm">{t('dashboard.giftOrder', 'Gift Order')} #{gift.giftCode?.slice(-6) || gift.id}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('orders.total', 'Total')}: ${parseFloat(gift.total || 0).toFixed(2)}
                        </p>
                        <Badge variant="secondary" className="mt-2 text-xs">{gift.status || t('common.pending', 'Pending')}</Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" data-testid={`accept-gift-${gift.id}`} onClick={() => acceptGiftMutation.mutate(gift.id)} disabled={acceptGiftMutation.isPending}>
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          {t('common.accept', 'Accept')}
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" data-testid={`decline-gift-${gift.id}`} onClick={() => declineGiftMutation.mutate(gift.id)} disabled={declineGiftMutation.isPending}>
                          <XCircle className="h-4 w-4 mr-1" />
                          {t('common.decline', 'Decline')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Sent Invites */}
            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                {t('dashboard.sentInvites', 'Sent Invites')}
              </h3>
              {giftRequests.sent.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">{t('dashboard.noSentInvites', 'No sent invites')}</p>
              ) : (
                <div className="space-y-3">
                  {giftRequests.sent.map((invite: any) => (
                    <div 
                      key={invite.id}
                      className="p-4 border rounded-lg"
                      data-testid={`sent-invite-${invite.id}`}
                    >
                      <div>
                        <p className="font-medium text-sm">{t('dashboard.giftOrder', 'Gift Order')} #{invite.giftCode?.slice(-6) || invite.id}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('orders.total', 'Total')}: ${parseFloat(invite.total || 0).toFixed(2)}
                        </p>
                        <Badge variant="outline" className="mt-2 text-xs">{invite.status || t('common.pending', 'Pending')}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Booking Reminder Popup */}
      <Dialog open={showBookingReminder} onOpenChange={setShowBookingReminder}>
        <DialogContent className="max-w-md" data-testid="booking-reminder-popup">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              {t('dashboard.upcomingReservationReminder', 'Upcoming Reservation Reminder')}
            </DialogTitle>
          </DialogHeader>
          {upcomingBooking && (
            <div className="space-y-4">
              <div className="p-4 bg-primary/10 rounded-lg space-y-3">
                <div className="flex items-center gap-3">
                  <Calendar className="h-8 w-8 text-primary" />
                  <div>
                    <p className="font-medium">{upcomingBooking.businessName || t('dashboard.restaurantReservation', 'Restaurant Reservation')}</p>
                    <p className="text-sm text-muted-foreground">
                      {upcomingBooking.bookingDate || upcomingBooking.dateTime 
                        ? format(new Date(upcomingBooking.bookingDate || upcomingBooking.dateTime), 'EEEE, MMM d, yyyy') 
                        : t('orders.dateTBD', 'Date TBD')}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{upcomingBooking.startTime || t('orders.timeTBD', 'Time TBD')}</span>
                  </div>
                  {upcomingBooking.partySize && (
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span>{upcomingBooking.partySize} {t('orders.guests', 'guests')}</span>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                {t('dashboard.reservationReminder', "Your reservation is coming up soon! Don't forget to arrive on time.")}
              </p>
              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setShowBookingReminder(false)}
                >
                  {t('notifications.dismiss', 'Dismiss')}
                </Button>
                <Button 
                  className="flex-1"
                  onClick={() => {
                    setShowBookingReminder(false);
                    navigate(`/businesses/${upcomingBooking.businessId}`);
                  }}
                >
                  {t('dashboard.viewRestaurant', 'View Restaurant')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Ticket Details Popup */}
      <TicketDetailsPopup
        open={showTicketDetails}
        onOpenChange={setShowTicketDetails}
        ticket={selectedTicket}
      />

      {/* Add Payment Method Dialog */}
      <Dialog open={showAddPaymentMethod} onOpenChange={setShowAddPaymentMethod}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('wallet.addPaymentMethod', 'Add Payment Method')}</DialogTitle>
            <DialogDescription>{t('wallet.addCardPrompt', 'Add a credit or debit card to your inWallet')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t('wallet.cardType', 'Card Type')}</Label>
              <Select value={pmCardType} onValueChange={setPmCardType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="visa">Visa</SelectItem>
                  <SelectItem value="mastercard">Mastercard</SelectItem>
                  <SelectItem value="amex">American Express</SelectItem>
                  <SelectItem value="discover">Discover</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('wallet.cardholderName', 'Cardholder Name')}</Label>
              <Input
                value={pmCardholderName}
                onChange={(e) => setPmCardholderName(e.target.value)}
                placeholder={t('wallet.nameOnCard', 'Name on card')}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('wallet.last4Digits', 'Last 4 Digits')}</Label>
              <Input
                value={pmLast4}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPmLast4(val);
                }}
                placeholder="1234"
                maxLength={4}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('wallet.expiryMonth', 'Expiry Month')}</Label>
                <Select value={pmExpiryMonth} onValueChange={setPmExpiryMonth}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('wallet.month', 'Month')} />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => {
                      const month = String(i + 1).padStart(2, '0');
                      return <SelectItem key={month} value={month}>{month}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t('wallet.expiryYear', 'Expiry Year')}</Label>
                <Select value={pmExpiryYear} onValueChange={setPmExpiryYear}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('wallet.year', 'Year')} />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) => {
                      const year = String(new Date().getFullYear() + i);
                      return <SelectItem key={year} value={year}>{year}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('wallet.nickname', 'Nickname (optional)')}</Label>
              <Input
                value={pmNickname}
                onChange={(e) => setPmNickname(e.target.value)}
                placeholder={t('wallet.nicknamePlaceholder', 'e.g., Personal Card')}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddPaymentMethod(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button
              disabled={!pmLast4 || pmLast4.length !== 4 || !pmCardholderName || !pmExpiryMonth || !pmExpiryYear || addPaymentMethodMutation.isPending}
              onClick={() => {
                addPaymentMethodMutation.mutate({
                  cardType: pmCardType,
                  last4: pmLast4,
                  cardholderName: pmCardholderName,
                  expiryMonth: pmExpiryMonth,
                  expiryYear: pmExpiryYear,
                  nickname: pmNickname || undefined,
                  isDefault: paymentMethods.length === 0
                });
              }}
            >
              {addPaymentMethodMutation.isPending ? t('common.adding', 'Adding...') : t('wallet.addCard', 'Add Card')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showWithdrawDialog} onOpenChange={setShowWithdrawDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('wallet.withdrawFunds', 'Withdraw Funds')}</DialogTitle>
            <DialogDescription>
              {t('wallet.withdrawDescription', 'Transfer funds from your inWallet to your bank account.')}
              {user?.role !== 'SUPERADMIN' && (
                <span className="block mt-1 text-xs">{t('wallet.minimumWithdraw', 'Minimum withdrawal: $50.00')}</span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('wallet.amount', 'Amount')}</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                <Input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={user?.role === 'SUPERADMIN' ? '0.00' : '50.00'}
                  className="pl-7"
                  min={user?.role === 'SUPERADMIN' ? 0.01 : 50}
                  step="0.01"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {t('wallet.currentBalance', 'Current balance')}: ${(walletData?.balance ?? 0).toFixed(2)}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowWithdrawDialog(false); setWithdrawAmount(""); }}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              disabled={
                !withdrawAmount ||
                parseFloat(withdrawAmount) <= 0 ||
                (user?.role !== 'SUPERADMIN' && parseFloat(withdrawAmount) < 50) ||
                parseFloat(withdrawAmount) > (walletData?.balance ?? 0) ||
                withdrawMutation.isPending
              }
              onClick={() => withdrawMutation.mutate(parseFloat(withdrawAmount))}
            >
              {withdrawMutation.isPending ? t('common.processing', 'Processing...') : t('wallet.confirmWithdraw', 'Confirm Withdrawal')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}