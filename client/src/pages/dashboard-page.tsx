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
  Database,
  Shield,
  ExternalLink,
  X,
  CreditCard,
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  ShoppingBag
} from "lucide-react";
import { cn } from "@/lib/utils";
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
          Notifications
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
            Mark all as read
          </Button>
        )}
      </div>
      
      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardDescription>
                  {isLoading ? "Loading..." : `${notifications.length} notifications`}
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
                  <p className="text-sm">No notifications yet</p>
                  <p className="text-xs mt-1">You'll see your notifications here</p>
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
                          <div className="flex-shrink-0">
                            {notification.senderPhoto ? (
                              <Avatar className="h-10 w-10">
                                <AvatarImage src={notification.senderPhoto} />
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
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1"
                              onClick={(e) => handleNotificationDismiss(notification, e)}
                            >
                              <X className="h-3 w-3 mr-1" />
                              Dismiss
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
  const [showFavorites, setShowFavorites] = useState<"private" | "friends" | "public">("public");
  const [showBirthday, setShowBirthday] = useState(true);
  const [showReviews, setShowReviews] = useState(true);
  const [showWishlist, setShowWishlist] = useState(true);
  const [showChallenges, setShowChallenges] = useState(true);
  const [showEvents, setShowEvents] = useState(true);

  // Wallet settings state
  const [autoReloadEnabled, setAutoReloadEnabled] = useState(false);
  const [autoReloadAmount, setAutoReloadAmount] = useState("50");
  const [transactionNotificationsEnabled, setTransactionNotificationsEnabled] = useState(true);

  // Expandable card states
  const [favoritesExpanded, setFavoritesExpanded] = useState(false);
  const [friendsExpanded, setFriendsExpanded] = useState(false);

  // Payment method state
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
      toast({ title: "Payment method added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add payment method", variant: "destructive" });
    }
  });

  const deletePaymentMethodMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/payment-methods/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      toast({ title: "Payment method removed" });
    },
    onError: () => {
      toast({ title: "Failed to remove payment method", variant: "destructive" });
    }
  });

  const setDefaultPaymentMethodMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("PATCH", `/api/payment-methods/${id}/default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      toast({ title: "Default payment method updated" });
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

  // Filter for user's saved events (mock filtering for now)
  const userEvents = allEvents.slice(0, 4);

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
      toast({ title: "Gift Accepted", description: "The gift has been added to your account." });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to accept gift.", variant: "destructive" });
    },
  });

  const declineGiftMutation = useMutation({
    mutationFn: async (giftId: number) => {
      return apiRequest('POST', `/api/gifts/${giftId}/decline`);
    },
    onSuccess: () => {
      toast({ title: "Gift Declined", description: "The gift has been declined." });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to decline gift.", variant: "destructive" });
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
                {user ? `Welcome, ${(user as any).displayName || user.fullName || user.username}!` : 'Account'}
              </h1>
              <p className="text-muted-foreground">
                Manage your profile, preferences, and account settings
              </p>
            </div>
            {!isLoading && user?.role === 'SUPERADMIN' && (
              <Button
                onClick={() => navigate('/admin/migration')}
                variant="outline"
                className="flex items-center gap-2 border-amber-500 text-amber-600 hover:bg-amber-50"
                data-testid="button-admin-migration"
              >
                <Shield className="h-4 w-4" />
                <Database className="h-4 w-4" />
                <span className="hidden sm:inline">Data Migration</span>
              </Button>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard">
              <Heart className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages">
              <MessageSquare className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Messages</span>
            </TabsTrigger>
            <TabsTrigger value="profile" data-testid="tab-public-profile">
              <User className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
            <TabsTrigger value="inwallet" data-testid="tab-inwallet">
              <Wallet className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">inWallet</span>
            </TabsTrigger>
            <TabsTrigger value="personalize" data-testid="tab-personalize">
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Personalize</span>
            </TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB - COMPLETELY REDESIGNED */}
          <TabsContent value="dashboard" className="space-y-8">
            {!user ? (
              <Card>
                <CardHeader>
                  <CardTitle>Dashboard</CardTitle>
                  <CardDescription>
                    Sign in to access your personalized dashboard
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-muted-foreground">
                    Access your favorites, orders, bookings, and more by signing in or creating an account.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button onClick={() => navigate('/auth')} data-testid="button-login">
                      Sign In
                    </Button>
                    <Button variant="outline" onClick={() => navigate('/auth')} data-testid="button-register">
                      Create Account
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
                          <p className="text-xs text-muted-foreground">Total Orders</p>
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
                          <p className="text-xs text-muted-foreground">Favorites</p>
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
                          <p className="text-xs text-muted-foreground">Wallet Balance</p>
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
                          <p className="text-xs text-muted-foreground">Upcoming Bookings</p>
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
                  <h2 className="text-xl font-semibold">Quick Lists</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Favorites Card */}
                    <Collapsible open={favoritesExpanded} onOpenChange={setFavoritesExpanded}>
                      <Card className="hover:shadow-lg transition-shadow" data-testid="favorites-card">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Heart className="h-6 w-6 text-red-500" />
                              <div>
                                <CardTitle className="text-lg">Favorites</CardTitle>
                                <CardDescription className="text-sm">
                                  {loadingFavorites ? "Loading..." : `${favorites.length} saved businesses`}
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
                                <p className="text-sm">No favorites yet</p>
                                <p className="text-xs mt-1">Start exploring and save your favorite businesses!</p>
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
                                      <img 
                                        src={fav.business?.imageUrl || '/placeholder-business.jpg'} 
                                        alt={fav.business?.name}
                                        className="w-12 h-12 rounded object-cover"
                                      />
                                      <div>
                                        <p className="font-medium text-sm">{fav.business?.name || 'Business'}</p>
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
                                      View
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
                                <CardTitle className="text-lg">Friends</CardTitle>
                                <CardDescription className="text-sm">
                                  {isLoadingFriends ? "Loading..." : `${friends.length} friends`}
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
                                <p className="text-sm">No friends yet</p>
                                <p className="text-xs mt-1">Connect with others to share experiences!</p>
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
                                      Message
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
                    My Bookings & Appointments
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
                          <p className="text-sm">No upcoming bookings</p>
                          <p className="text-xs mt-1">Book a service or make a reservation!</p>
                        </div>
                      ) : (
                        <div className="space-y-3 max-h-[500px] overflow-y-auto">
                          {bookings.map((booking: any) => {
                            const bookingDate = booking.startTime || booking.bookingDate || booking.dateTime;
                            const formattedDate = bookingDate ? format(new Date(bookingDate), 'EEEE, MMM d, yyyy') : 'Date TBD';
                            const formattedTime = bookingDate ? format(new Date(bookingDate), 'h:mm a') : 'Time TBD';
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
                                      <p className="font-semibold text-sm truncate">{booking.businessName || 'Appointment'}</p>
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
                                            with {booking.staffName}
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
                                        View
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
                                          Cancel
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
                  <h2 className="text-xl font-semibold">Quick Actions</h2>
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
                              <CardTitle className="text-lg">Gift & Invite Requests</CardTitle>
                              <CardDescription className="text-sm">
                                {pendingGiftsCount} pending {pendingGiftsCount === 1 ? 'request' : 'requests'}
                              </CardDescription>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Received Gifts</span>
                            <Badge variant="secondary">{giftRequests.received.length}</Badge>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Sent Invites</span>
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
                            <CardTitle className="text-lg">Pool Share</CardTitle>
                            <CardDescription className="text-sm">
                              {activePools.length} active {activePools.length === 1 ? 'pool' : 'pools'}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {activePools.length === 0 ? (
                          <div className="text-center py-4 text-muted-foreground">
                            <Wallet className="h-10 w-10 mx-auto mb-2 opacity-20" />
                            <p className="text-sm">No active pools</p>
                            <p className="text-xs mt-1">Create a pool to split payments with friends!</p>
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
                                    <span>{pool.participants?.length || 0} participants</span>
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
                      Order History
                    </CardTitle>
                    <CardDescription>View and filter your past orders by month and year</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      variant="default" 
                      className="w-full"
                      onClick={() => setShowOrderHistory(true)}
                      data-testid="open-order-history"
                    >
                      View Order History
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
                  <h2 className="text-xl font-semibold">Active Challenges</h2>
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
                        <p className="text-muted-foreground">No active challenges</p>
                        <p className="text-sm text-muted-foreground mt-1">Check out the Challenges page to join new adventures!</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/challenges')}
                        >
                          Browse Challenges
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
                                  <span className="text-muted-foreground">Progress</span>
                                  <span className="font-medium">{progress}%</span>
                                </div>
                                <Progress value={progress} className="h-2" />
                                <Badge variant="secondary" className="w-full justify-center text-xs">
                                  {progress === 100 ? 'Completed' : 'In Progress'}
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
                  <h2 className="text-xl font-semibold">My Tickets</h2>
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
                        <p className="text-muted-foreground">No tickets purchased yet</p>
                        <p className="text-sm text-muted-foreground mt-1">Purchase event tickets to see them here!</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/events')}
                        >
                          Browse Events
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
                                {ticket.event?.title || 'Event Ticket'}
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
                  <h2 className="text-xl font-semibold">Upcoming Events</h2>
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
                        <p className="text-muted-foreground">No upcoming events</p>
                        <p className="text-sm text-muted-foreground mt-1">Discover exciting events happening in Bonaire!</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/events')}
                        >
                          Browse Events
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
                <CardTitle>Your Public Profile</CardTitle>
                <CardDescription>
                  This is how other users see your profile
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
                    <h3 className="text-xl font-bold">{user?.fullName || user?.username || 'Guest User'}</h3>
                    <p className="text-muted-foreground">@{user?.username || 'guest'}</p>
                    {user && (
                      <p className="text-sm text-muted-foreground mt-1">
                        ID: #{user.id || '000000'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    <span>Kralendijk, Bonaire</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* PERSONALIZE TAB - Merged with Settings */}
          <TabsContent value="personalize" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Profile Visibility</CardTitle>
                <CardDescription>
                  Control what information is visible on your public profile
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="favorites-visibility">Favorites Visibility</Label>
                      <p className="text-sm text-muted-foreground">Who can see your favorite businesses</p>
                    </div>
                    <select 
                      id="favorites-visibility"
                      value={showFavorites}
                      onChange={(e) => setShowFavorites(e.target.value as any)}
                      className="border rounded-md px-3 py-2 text-sm"
                      data-testid="select-favorites-visibility"
                    >
                      <option value="public">Public</option>
                      <option value="friends">Friends Only</option>
                      <option value="private">Private</option>
                    </select>
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-birthday">Show Birthday</Label>
                      <p className="text-sm text-muted-foreground">Display your birthday to friends</p>
                    </div>
                    <Switch
                      id="show-birthday"
                      checked={showBirthday}
                      onCheckedChange={setShowBirthday}
                      data-testid="switch-show-birthday"
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-reviews">Show Reviews</Label>
                      <p className="text-sm text-muted-foreground">Display your reviews on your profile</p>
                    </div>
                    <Switch
                      id="show-reviews"
                      checked={showReviews}
                      onCheckedChange={setShowReviews}
                      data-testid="switch-show-reviews"
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-challenges">Show Challenges</Label>
                      <p className="text-sm text-muted-foreground">Display your challenge progress</p>
                    </div>
                    <Switch
                      id="show-challenges"
                      checked={showChallenges}
                      onCheckedChange={setShowChallenges}
                      data-testid="switch-show-challenges"
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="show-events">Show Events</Label>
                      <p className="text-sm text-muted-foreground">Display events you're attending</p>
                    </div>
                    <Switch
                      id="show-events"
                      checked={showEvents}
                      onCheckedChange={setShowEvents}
                      data-testid="switch-show-events"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Account Settings</CardTitle>
                <CardDescription>
                  Manage your account preferences and security
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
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
                    <Label htmlFor="username">Username</Label>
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
                    Sign Out
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* INWALLET TAB - New */}
          <TabsContent value="inwallet" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>inWallet Account</CardTitle>
                <CardDescription>
                  Manage your inWallet balance and payment methods
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Available Balance</p>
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
                    <Button className="flex-1" data-testid="button-add-funds" onClick={() => { navigate('/profile?tab=wallet'); toast({ title: "Add Funds", description: "Navigate to your wallet to add funds." }); }}>
                      Add Funds
                    </Button>
                    <Button variant="outline" className="flex-1" data-testid="button-withdraw" onClick={() => toast({ title: "Withdraw", description: "Withdrawal feature coming soon. Please contact support for assistance." })}>
                      Withdraw
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="font-semibold">Transaction History</h3>
                  {loadingTransactions ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : transactions.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Wallet className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm">No transactions yet</p>
                      <p className="text-xs mt-1">Your transaction history will appear here</p>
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
                          View All ({transactions.length} transactions)
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Payment Methods</h3>
                    <Button variant="outline" size="sm" data-testid="button-add-payment-method" onClick={() => setShowAddPaymentMethod(true)}>
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                  {loadingPaymentMethods ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : paymentMethods.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <CreditCard className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm">No payment methods added</p>
                      <p className="text-xs mt-1">Add a credit or debit card to use with inWallet</p>
                      <Button variant="outline" className="mt-4" onClick={() => setShowAddPaymentMethod(true)}>
                        <Plus className="h-4 w-4 mr-1" />
                        Add Payment Method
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
                                {pm.expiryMonth && pm.expiryYear ? `Expires ${pm.expiryMonth}/${pm.expiryYear}` : pm.cardType}
                              </p>
                            </div>
                            {pm.isDefault && <Badge variant="secondary" className="text-xs">Default</Badge>}
                          </div>
                          <div className="flex items-center gap-1">
                            {!pm.isDefault && (
                              <Button variant="ghost" size="sm" className="text-xs" onClick={() => setDefaultPaymentMethodMutation.mutate(pm.id)}>
                                Set Default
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
                  <h3 className="font-semibold">Wallet Settings</h3>
                  <div className="space-y-3">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="auto-reload">Auto-Reload</Label>
                          <p className="text-sm text-muted-foreground">Automatically add funds when balance is low</p>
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
                          <Label htmlFor="auto-reload-amount">Reload Amount (Max $200)</Label>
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
                            When your balance drops below $10, we'll automatically add ${autoReloadAmount} to your wallet.
                          </p>
                        </div>
                      )}
                    </div>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="notifications">Transaction Notifications</Label>
                          <p className="text-sm text-muted-foreground">Get notified for all transactions</p>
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
                            Notifications are sent via:
                          </p>
                          <ul className="text-xs text-muted-foreground space-y-1 ml-5">
                            <li>• Push notifications on your device</li>
                            <li>• In-app notification bell (top right)</li>
                            <li>• Each transaction appears in your Transaction History above</li>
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
                <CardTitle>Messages</CardTitle>
                <CardDescription>
                  View and manage your conversations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12">
                  <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground">No messages yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Start a conversation with your friends!
                  </p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => navigate('/chat')}
                    data-testid="button-go-to-chat"
                  >
                    Go to Chat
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
            <DialogTitle>Gift & Invite Requests</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Received Gifts */}
            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Gift className="h-5 w-5 text-primary" />
                Received Gifts
              </h3>
              {giftRequests.received.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No received gifts</p>
              ) : (
                <div className="space-y-3">
                  {giftRequests.received.map((gift: any) => (
                    <div 
                      key={gift.id}
                      className="p-4 border rounded-lg space-y-3"
                      data-testid={`received-gift-${gift.id}`}
                    >
                      <div>
                        <p className="font-medium text-sm">Gift Order #{gift.giftCode?.slice(-6) || gift.id}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Total: ${parseFloat(gift.total || 0).toFixed(2)}
                        </p>
                        <Badge variant="secondary" className="mt-2 text-xs">{gift.status || 'Pending'}</Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" data-testid={`accept-gift-${gift.id}`} onClick={() => acceptGiftMutation.mutate(gift.id)} disabled={acceptGiftMutation.isPending}>
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Accept
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" data-testid={`decline-gift-${gift.id}`} onClick={() => declineGiftMutation.mutate(gift.id)} disabled={declineGiftMutation.isPending}>
                          <XCircle className="h-4 w-4 mr-1" />
                          Decline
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
                Sent Invites
              </h3>
              {giftRequests.sent.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No sent invites</p>
              ) : (
                <div className="space-y-3">
                  {giftRequests.sent.map((invite: any) => (
                    <div 
                      key={invite.id}
                      className="p-4 border rounded-lg"
                      data-testid={`sent-invite-${invite.id}`}
                    >
                      <div>
                        <p className="font-medium text-sm">Gift Order #{invite.giftCode?.slice(-6) || invite.id}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Total: ${parseFloat(invite.total || 0).toFixed(2)}
                        </p>
                        <Badge variant="outline" className="mt-2 text-xs">{invite.status || 'Pending'}</Badge>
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
              Upcoming Reservation Reminder
            </DialogTitle>
          </DialogHeader>
          {upcomingBooking && (
            <div className="space-y-4">
              <div className="p-4 bg-primary/10 rounded-lg space-y-3">
                <div className="flex items-center gap-3">
                  <Calendar className="h-8 w-8 text-primary" />
                  <div>
                    <p className="font-medium">{upcomingBooking.businessName || 'Restaurant Reservation'}</p>
                    <p className="text-sm text-muted-foreground">
                      {upcomingBooking.bookingDate || upcomingBooking.dateTime 
                        ? format(new Date(upcomingBooking.bookingDate || upcomingBooking.dateTime), 'EEEE, MMM d, yyyy') 
                        : 'Date TBD'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{upcomingBooking.startTime || 'Time TBD'}</span>
                  </div>
                  {upcomingBooking.partySize && (
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span>{upcomingBooking.partySize} guests</span>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Your reservation is coming up soon! Don't forget to arrive on time.
              </p>
              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setShowBookingReminder(false)}
                >
                  Dismiss
                </Button>
                <Button 
                  className="flex-1"
                  onClick={() => {
                    setShowBookingReminder(false);
                    navigate(`/businesses/${upcomingBooking.businessId}`);
                  }}
                >
                  View Restaurant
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
            <DialogTitle>Add Payment Method</DialogTitle>
            <DialogDescription>Add a credit or debit card to your inWallet</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Card Type</Label>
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
              <Label>Cardholder Name</Label>
              <Input
                value={pmCardholderName}
                onChange={(e) => setPmCardholderName(e.target.value)}
                placeholder="Name on card"
              />
            </div>
            <div className="space-y-2">
              <Label>Last 4 Digits</Label>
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
                <Label>Expiry Month</Label>
                <Select value={pmExpiryMonth} onValueChange={setPmExpiryMonth}>
                  <SelectTrigger>
                    <SelectValue placeholder="Month" />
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
                <Label>Expiry Year</Label>
                <Select value={pmExpiryYear} onValueChange={setPmExpiryYear}>
                  <SelectTrigger>
                    <SelectValue placeholder="Year" />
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
              <Label>Nickname (optional)</Label>
              <Input
                value={pmNickname}
                onChange={(e) => setPmNickname(e.target.value)}
                placeholder="e.g., Personal Card"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddPaymentMethod(false)}>Cancel</Button>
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
              {addPaymentMethodMutation.isPending ? "Adding..." : "Add Card"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}