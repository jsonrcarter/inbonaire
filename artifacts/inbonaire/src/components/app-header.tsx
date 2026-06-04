import { useState, useEffect, useCallback, useRef } from "react";
import { Search, ArrowLeft, Bell, User, Home, MapPin, Heart, Settings, HelpCircle, LogOut, LayoutDashboard, MessageCircle, Globe, Check, Wallet, ShoppingBag, Calendar, Gift, CreditCard, Star, AlertCircle, CheckCircle, Info, Users, BellOff, Trophy, Palette, Tag, UserCheck, UserX, Loader2, XCircle, ScanLine, UserPlus, Clock, RefreshCw } from "lucide-react";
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
import { devWarn } from "@/lib/debug-log";
import { useToast } from "@/hooks/use-toast";
import { QRScanner } from "@/components/qr-scanner";
import { useClockScan } from "@/hooks/use-clock-scan";
import { format } from "date-fns";

interface AppHeaderProps {
  title?: string;
  showBackButton?: boolean;
  showSearch?: boolean;
  onSearch?: (query: string) => void;
  rightContent?: React.ReactNode;
}

function getNotificationIcon(type: string) {
  const t = (type || '').toLowerCase();
  // Order status notifications use full-string types ("Order Confirmed", etc.)
  if (t === 'order' || t.startsWith('order ')) return <ShoppingBag className="h-4 w-4 text-orange-500" />;
  switch (t) {
    case 'message': return <MessageCircle className="h-4 w-4 text-blue-500" />;
    case 'event': return <Calendar className="h-4 w-4 text-purple-500" />;
    case 'gift': return <Gift className="h-4 w-4 text-pink-500" />;
    case 'payment': return <CreditCard className="h-4 w-4 text-green-500" />;
    case 'social': return <Users className="h-4 w-4 text-blue-400" />;
    case 'review': return <Star className="h-4 w-4 text-yellow-500" />;
    case 'alert': return <AlertCircle className="h-4 w-4 text-red-500" />;
    case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
    case 'info': return <Info className="h-4 w-4 text-blue-400" />;
    case 'pool_invite': return <Wallet className="h-4 w-4 text-purple-500" />;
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
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const isInBonaireAccount = user?.id === 1;
  const displayName = isInBonaireAccount
    ? 'Inbonaire'
    : ((user as any)?.displayName || user?.fullName || user?.username);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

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
      devWarn('Error fetching unread count:', error);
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
  // Deduplicate: exclude pending pool_invite notifs that already appear in the Pending Requests section
  const pendingPoolInviteIds = new Set(
    notifications
      .filter((n: any) => n.type === 'pool_invite' && !n.isRead)
      .map((n: any) => n.id)
  );
  const latestTen = notifications
    .filter((n: any) => !pendingPoolInviteIds.has(n.id))
    .slice(0, 10);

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

  // Pending friend requests — always fetched so the badge reflects real count (2a)
  const { data: pendingFriendRequests } = useQuery<any[]>({
    queryKey: ['/api/friends/requests'],
    enabled: !!user,
    refetchInterval: notifOpen ? 30000 : 120000,
    staleTime: 60000,
  });
  const friendRequests: any[] = Array.isArray(pendingFriendRequests) ? pendingFriendRequests : [];

  // Pending gift requests — always fetched so the badge reflects real count (2a)
  const { data: pendingGifts } = useQuery<any[]>({
    queryKey: ['/api/gifts/pending'],
    enabled: !!user,
    refetchInterval: notifOpen ? 30000 : 120000,
    staleTime: 60000,
  });
  const giftRequests: any[] = Array.isArray(pendingGifts) ? pendingGifts : [];

  // Track per-item loading states for friend/gift/pool-invite actions
  const [friendActionLoading, setFriendActionLoading] = useState<Record<number, 'accept' | 'decline'>>({});
  const [giftActionLoading, setGiftActionLoading] = useState<Record<number, 'accept' | 'decline'>>({});
  const [poolInviteActionLoading, setPoolInviteActionLoading] = useState<Record<number, 'accept' | 'decline'>>({});

  // Unread pool_invite notifications (source of the pending-requests UI)
  const pendingPoolInviteNotifs = notifications.filter(
    (n: any) => n.type === 'pool_invite' && !n.isRead
  );

  const handleFriendAction = useCallback(async (requestId: number, action: 'accept' | 'decline') => {
    setFriendActionLoading(prev => ({ ...prev, [requestId]: action }));
    try {
      if (action === 'accept') {
        await apiRequest('POST', `/api/friends/accept/${requestId}`);
        toast({ title: 'Friend request accepted!' });
      } else {
        await apiRequest('DELETE', `/api/friends/requests/${requestId}`);
        toast({ title: 'Friend request declined' });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/friends/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
      // Persist resolution of acted-on social notifications so they never reappear (2b)
      apiRequest('PATCH', '/api/user/notifications/resolve-by-type', { type: 'social' }).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['/api/user/notifications'] });
    } finally {
      setFriendActionLoading(prev => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
    }
  }, [queryClient]);

  const handleGiftAction = useCallback(async (giftId: number, action: 'accept' | 'decline') => {
    setGiftActionLoading(prev => ({ ...prev, [giftId]: action }));
    try {
      await apiRequest('POST', `/api/gifts/${giftId}/respond`, {
        response: action === 'accept' ? 'ACCEPT' : 'REJECT',
      });
      toast({ title: action === 'accept' ? 'Gift accepted! Check your wallet.' : 'Gift declined' });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/notifications'] });
      // Persist resolution of acted-on gift notifications so they never reappear (2b)
      apiRequest('PATCH', '/api/user/notifications/resolve-by-type', { type: 'gift' }).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['/api/user/notifications'] });
    } finally {
      setGiftActionLoading(prev => {
        const next = { ...prev };
        delete next[giftId];
        return next;
      });
    }
  }, [queryClient]);

  const handlePoolInviteAction = useCallback(async (notifId: number, inviteId: number, action: 'accept' | 'decline') => {
    setPoolInviteActionLoading(prev => ({ ...prev, [notifId]: action }));
    try {
      await apiRequest('POST', `/api/pool-invites/${inviteId}/${action}`);
      queryClient.invalidateQueries({ queryKey: ['/api/user/notifications'] });
    } finally {
      setPoolInviteActionLoading(prev => {
        const next = { ...prev };
        delete next[notifId];
        return next;
      });
    }
  }, [queryClient]);

  const handleNotifClick = useCallback(async (notif: any) => {
    setNotifOpen(false);

    // Pool invite handling — backend accept requires isRead=false and auto-marks read
    if (notif.type === 'pool_invite') {
      const inviteId = notif.deepLink
        ? parseInt(notif.deepLink.replace('/pool-invite/', ''))
        : NaN;

      if (!isNaN(inviteId) && !notif.isRead) {
        // Pending unread invite: attempt auto-accept; do NOT pre-mark-read
        try {
          await apiRequest('POST', `/api/pool-invites/${inviteId}/accept`);
          toast({ title: 'Joined pool!', description: 'You have been added to the pool share.' });
          queryClient.invalidateQueries({ queryKey: ['/api/user/notifications'] });
          // Navigate to inwallet with openPool flag so ConsumerPoolWindow auto-opens
          navigate('/profile?tab=inwallet&openPool=true');
        } catch (err: any) {
          // On failure: show error only — do NOT navigate away from current context
          toast({ title: err?.message || 'Could not join pool', variant: 'destructive' });
        }
      } else {
        // Already-read or expired invite: skip accept, open pool wallet directly
        navigate('/profile?tab=inwallet&openPool=true');
      }
      return;
    }

    // All other types: mark as read, then navigate
    if (!notif.isRead) markReadMutation.mutate(notif.id);

    // Reroute broken challenge deep links to the challenges tab
    if (notif.deepLink?.startsWith('/challenges/')) {
      navigate('/events?tab=challenges');
      return;
    }

    if (notif.deepLink) {
      navigate(notif.deepLink);
    } else {
      toast({ title: 'No further details available' });
    }
  }, [markReadMutation, queryClient, navigate, toast]);

  const [isVibrating, setIsVibrating] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [qrScanOpen, setQrScanOpen] = useState(false);
  const [qrScanPhase, setQrScanPhase] = useState<'scanning' | 'user-profile' | 'validating' | 'error'>('scanning');
  const [qrUserProfile, setQrUserProfile] = useState<{ userId: number; displayName: string; username: string; avatar: string | null; friendStatus: string | null; friendshipId: number | null; isSelf: boolean } | null>(null);
  const [qrErrorMessage, setQrErrorMessage] = useState('');
  const [selectedLocation] = useState("Bonaire");

  const clockScan = useClockScan(() => { setQrScanOpen(false); });

  const sendFriendRequestMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await apiRequest('POST', '/api/friends/request', { userId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends/sent'] });
      if (qrUserProfile) setQrUserProfile({ ...qrUserProfile, friendStatus: 'PENDING' });
    },
  });

  const handleQrScanSuccess = useCallback(async (rawData: string) => {
    if (!rawData) return;

    // Recognise HTTPS pool share URLs (from QR codes) as well as inbonaire:// deep links
    const poolUrlMatch = rawData.match(/^https?:\/\/[^\/]+\/pool\/(.+)$/);
    if (poolUrlMatch) {
      const code = poolUrlMatch[1];
      setQrScanOpen(false);
      navigate(`/pool/${encodeURIComponent(code)}`);
      return;
    }

    if (rawData.startsWith('inbonaire://pool/')) {
      const code = rawData.replace('inbonaire://pool/', '');
      setQrScanOpen(false);
      navigate(`/pool/${encodeURIComponent(code)}`);
      return;
    }

    if (rawData.startsWith('INBONAIRE-CLOCK_IN-') || rawData.startsWith('INBONAIRE-CLOCK_OUT-')) {
      clockScan.performClockScan(rawData);
      return;
    }

    if (rawData.startsWith('INBONAIRE-USER-')) {
      setQrScanPhase('validating');
      try {
        const res = await fetch(`/api/qr/user-profile?token=${encodeURIComponent(rawData)}`, { credentials: 'include' });
        const data = await res.json();
        if (!res.ok) {
          setQrErrorMessage(data.error || 'Could not load profile');
          setQrScanPhase('error');
        } else if (data.isSelf) {
          setQrErrorMessage("That's your own QR code!");
          setQrScanPhase('error');
        } else {
          setQrUserProfile(data);
          setQrScanPhase('user-profile');
        }
      } catch {
        setQrErrorMessage('Failed to look up profile');
        setQrScanPhase('error');
      }
      return;
    }

    // Event ticket: consumer peek only — never mark as used (that's DoorScanner's job)
    if (rawData.startsWith('eve_')) {
      setQrScanPhase('validating');
      try {
        const res = await apiRequest('POST', '/api/qr/events/peek', { token: rawData });
        const data = await res.json();
        if (!data.valid || !data.eventId) {
          setQrErrorMessage(data.error || 'Event ticket not found');
          setQrScanPhase('error');
        } else {
          setQrScanOpen(false);
          setQrScanPhase('scanning');
          navigate(`/events?highlight=${data.eventId}`);
        }
      } catch {
        setQrErrorMessage('Failed to read event ticket');
        setQrScanPhase('error');
      }
      return;
    }

    const isKnownApiToken =
      rawData.startsWith('poo_') || rawData.startsWith('cha_') ||
      rawData.startsWith('ord_') || rawData.startsWith('pro_') || rawData.startsWith('gif_') ||
      rawData.startsWith('del_pickup') || rawData.startsWith('del_dropoff') || rawData.startsWith('qr_') ||
      rawData.startsWith('pqr_');

    if (isKnownApiToken) {
      setQrScanPhase('validating');
      try {
        // Pass peek:true so the server never marks event tickets as used from this consumer path
        const res = await apiRequest('POST', '/api/qr/tokens/validate', { token: rawData, peek: true });
        const data = await res.json();
        if (!data.valid) {
          setQrErrorMessage(data.error || 'Invalid QR code');
          setQrScanPhase('error');
          return;
        }
        setQrScanOpen(false);
        setQrScanPhase('scanning');
        const qt = data.qrType;
        if (qt === 'EVENT_TICKET') {
          // Consumer peek: navigate to event page, no check-in side effect
          if (data.referenceId) navigate(`/events?highlight=${data.referenceId}`);
          else navigate('/events');
        } else if (qt === 'POOL_SHARE') {
          if (data.poolCode) navigate(`/pool/${encodeURIComponent(data.poolCode)}`);
          else if (data.poolId) navigate(`/pool?id=${data.poolId}`);
        } else if (qt === 'CHALLENGE_STEP') {
          navigate('/events?tab=challenges');
        } else if (qt === 'ORDER') {
          if (data.orderId) navigate(`/orders/${data.orderId}`);
        } else if (qt === 'PRODUCT_SERVICE') {
          navigate('/');
        } else if (qt === 'GIFT_ORDER') {
          navigate('/profile?tab=wallet');
        } else if (qt === 'DELIVERY_PICKUP' || qt === 'DELIVERY_DROPOFF') {
          if (data.orderId) navigate(`/orders/${data.orderId}`);
        }
      } catch {
        setQrErrorMessage('Failed to process QR code');
        setQrScanPhase('error');
      }
      return;
    }

    setQrErrorMessage('');
    setQrScanPhase('error');
  }, [navigate, clockScan]);
  const [showVerificationResent, setShowVerificationResent] = useState(false);

  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const resendCooldownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const resendVerification = async () => {
    if (resendCooldownSeconds > 0) return;
    try {
      const res = await fetch('/api/auth/resend-verification', { method: 'POST', credentials: 'include' });
      if (res.status === 429) {
        const data = await res.json().catch(() => ({}));
        startResendCooldown(data.retryAfter ?? 60);
        return;
      }
      if (res.ok) {
        setShowVerificationResent(true);
        setTimeout(() => setShowVerificationResent(false), 5000);
        startResendCooldown(60);
      }
    } catch {
    }
  };

  const startResendCooldown = (seconds: number) => {
    if (resendCooldownIntervalRef.current) clearInterval(resendCooldownIntervalRef.current);
    setResendCooldownSeconds(seconds);
    resendCooldownIntervalRef.current = setInterval(() => {
      setResendCooldownSeconds((prev) => {
        if (prev <= 1) { clearInterval(resendCooldownIntervalRef.current!); resendCooldownIntervalRef.current = null; return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    try {
      onSearch?.(query);
    } catch (error) {
      devWarn('Search handler error:', error);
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
              disabled={showVerificationResent || resendCooldownSeconds > 0}
              className="font-bold underline hover:no-underline disabled:opacity-50 disabled:no-underline"
            >
              {showVerificationResent
                ? "Sent!"
                : resendCooldownSeconds > 0
                ? `Resend in ${resendCooldownSeconds}s`
                : "Resend link"}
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
                  {/* Badge includes unread notifications + pending friend + gift requests (2a) */}
                  {(unreadNotificationsCount + friendRequests.length + giftRequests.length) > 0 && (
                    <Badge
                      className="absolute -top-1 -right-1 h-4 min-w-[1rem] flex items-center justify-center p-0 px-1 bg-red-500 text-white border-white border-[1px]"
                      variant="destructive"
                    >
                      {(unreadNotificationsCount + friendRequests.length + giftRequests.length) > 99 ? '99+' : (unreadNotificationsCount + friendRequests.length + giftRequests.length)}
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

                {/* Pending Requests section — friend requests + gift requests + pool invites */}
                {(friendRequests.length > 0 || giftRequests.length > 0 || pendingPoolInviteNotifs.length > 0) && (
                  <div className="border-b">
                    <div className="px-4 py-2 bg-muted/30">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pending Requests</p>
                    </div>
                    <div className="divide-y">
                      {friendRequests.map((req: any) => {
                        const loading = friendActionLoading[req.id];
                        return (
                          <div key={`fr-${req.id}`} className="flex items-center gap-3 px-4 py-3 bg-primary/5">
                            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                              {req.requesterProfilePicture ? (
                                <img src={req.requesterProfilePicture} className="h-8 w-8 rounded-full object-cover" alt="" />
                              ) : (
                                <Users className="h-4 w-4 text-blue-500" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-snug truncate">
                                {req.requesterFullName || req.requesterUsername}
                              </p>
                              <p className="text-xs text-muted-foreground">Friend request</p>
                            </div>
                            <div className="flex gap-1.5 flex-shrink-0">
                              <Button
                                size="sm"
                                className="h-7 px-2 bg-green-600 hover:bg-green-700 text-white text-xs"
                                disabled={!!loading}
                                onClick={() => handleFriendAction(req.id, 'accept')}
                                data-testid={`notif-bell-accept-friend-${req.id}`}
                              >
                                {loading === 'accept' ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <UserCheck className="h-3 w-3" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 border-red-200 text-red-600 hover:bg-red-50 dark:hover:bg-red-950 text-xs"
                                disabled={!!loading}
                                onClick={() => handleFriendAction(req.id, 'decline')}
                                data-testid={`notif-bell-decline-friend-${req.id}`}
                              >
                                {loading === 'decline' ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <UserX className="h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                      {giftRequests.map((gift: any) => {
                        const loading = giftActionLoading[gift.id];
                        return (
                          <div key={`gift-${gift.id}`} className="flex items-center gap-3 px-4 py-3 bg-primary/5">
                            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-pink-100 dark:bg-pink-900/30 flex items-center justify-center">
                              <Gift className="h-4 w-4 text-pink-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-snug truncate">
                                Gift #{gift.giftCode}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {gift.items?.length || 0} item{gift.items?.length !== 1 ? 's' : ''} · ${parseFloat(gift.total || '0').toFixed(2)}
                              </p>
                            </div>
                            <div className="flex gap-1.5 flex-shrink-0">
                              <Button
                                size="sm"
                                className="h-7 px-2 bg-green-600 hover:bg-green-700 text-white text-xs"
                                disabled={!!loading}
                                onClick={() => handleGiftAction(gift.id, 'accept')}
                                data-testid={`notif-bell-accept-gift-${gift.id}`}
                              >
                                {loading === 'accept' ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CheckCircle className="h-3 w-3" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 border-red-200 text-red-600 hover:bg-red-50 dark:hover:bg-red-950 text-xs"
                                disabled={!!loading}
                                onClick={() => handleGiftAction(gift.id, 'decline')}
                                data-testid={`notif-bell-decline-gift-${gift.id}`}
                              >
                                {loading === 'decline' ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <XCircle className="h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                      {pendingPoolInviteNotifs.map((notif: any) => {
                        const rawId = notif.deepLink
                          ? notif.deepLink.replace('/pool-invite/', '')
                          : '';
                        const inviteId = rawId ? parseInt(rawId) : NaN;
                        const loading = poolInviteActionLoading[notif.id];
                        const isExpired = isNaN(inviteId);
                        return (
                          <div
                            key={`pool-invite-${notif.id}`}
                            className={cn(
                              "flex items-center gap-3 px-4 py-3 bg-primary/5 transition-colors",
                              !isExpired && "cursor-pointer hover:bg-primary/10"
                            )}
                            onClick={() => !isExpired && handleNotifClick(notif)}
                            data-testid={`notif-bell-pool-invite-row-${notif.id}`}
                          >
                            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                              {notif.senderPhoto ? (
                                <img src={notif.senderPhoto} className="h-8 w-8 rounded-full object-cover" alt="" />
                              ) : (
                                <Wallet className="h-4 w-4 text-purple-500" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-snug truncate">
                                {notif.senderName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {isExpired ? 'Invite expired' : 'Tap to join pool share'}
                              </p>
                            </div>
                            {isExpired ? (
                              <span className="text-xs text-muted-foreground italic flex-shrink-0">Expired</span>
                            ) : (
                              <div className="flex gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
                                <Button
                                  size="sm"
                                  className="h-7 px-2 bg-green-600 hover:bg-green-700 text-white text-xs"
                                  disabled={!!loading}
                                  onClick={() => handlePoolInviteAction(notif.id, inviteId, 'accept')}
                                  data-testid={`notif-bell-accept-pool-invite-${notif.id}`}
                                >
                                  {loading === 'accept' ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <CheckCircle className="h-3 w-3" />
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 border-red-200 text-red-600 hover:bg-red-50 dark:hover:bg-red-950 text-xs"
                                  disabled={!!loading}
                                  onClick={() => handlePoolInviteAction(notif.id, inviteId, 'decline')}
                                  data-testid={`notif-bell-decline-pool-invite-${notif.id}`}
                                >
                                  {loading === 'decline' ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <XCircle className="h-3 w-3" />
                                  )}
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Notification list */}
                <ScrollArea className="max-h-[400px]">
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
                {notifications.length > 0 && (
                  <div className="border-t px-4 py-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/profile?tab=notifications');
                      }}
                    >
                      View all notifications
                    </Button>
                  </div>
                )}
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

          {/* QR scanner button — logged-in users only */}
          {!!user && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setQrScanOpen(true)}
              className="text-foreground hover:bg-accent h-8 w-8 p-0"
              data-testid="button-qr-scanner"
              title="Scan QR code"
            >
              <ScanLine className="h-4 w-4" />
            </Button>
          )}

          <ThemeToggle />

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
                      {isInBonaireAccount ? (
                        <p className="text-xs text-muted-foreground">Official inBonaire Account</p>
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
                  {!(user.email === 'info@inbonaire.com' || user.username === 'inBonaire') && (
                  <DropdownMenuItem onClick={() => navigate('/wishlist')}>
                    <Heart className="h-4 w-4 mr-2" />
                    {t('navigation.wishlist', 'Wishlist')}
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

      {/* Universal QR Scanner Dialog */}
      {!!user && (
        <Dialog open={qrScanOpen} onOpenChange={(open) => {
          if (!open) {
            setQrScanOpen(false);
            setQrScanPhase('scanning');
            setQrUserProfile(null);
            setQrErrorMessage('');
            clockScan.reset();
          }
        }}>
          <DialogContent className="max-w-sm p-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ScanLine className="h-5 w-5" />
                {clockScan.state === 'success-in' || clockScan.state === 'success-out'
                  ? (clockScan.state === 'success-in' ? 'Clocked In!' : 'Clocked Out!')
                  : clockScan.state === 'orphaned-session'
                  ? 'Previous Shift Not Closed'
                  : qrScanPhase === 'user-profile'
                  ? 'Profile Found'
                  : 'Scan QR Code'}
              </DialogTitle>
            </DialogHeader>

            {/* Clock-in/out processing / success / orphaned / error states */}
            {(clockScan.state !== 'idle') && (
              <div className="py-2">
                {clockScan.state === 'processing' && (
                  <div className="flex flex-col items-center gap-3 py-8">
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Processing clock scan…</p>
                  </div>
                )}

                {clockScan.state === 'success-in' && (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <CheckCircle className="h-16 w-16 text-green-500" />
                    <p className="text-xl font-bold text-green-800 dark:text-green-400">Clocked In!</p>
                    {clockScan.result?.businessName && (
                      <p className="text-sm text-muted-foreground">at {clockScan.result.businessName}</p>
                    )}
                    {clockScan.result?.session?.clockInTime && (
                      <p className="text-xs text-green-700 dark:text-green-500">
                        {new Date(clockScan.result.session.clockInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                    <Button className="w-full mt-2" onClick={() => { setQrScanOpen(false); clockScan.reset(); }}>Done</Button>
                  </div>
                )}

                {clockScan.state === 'success-out' && (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <CheckCircle className="h-16 w-16 text-green-500" />
                    <p className="text-xl font-bold text-green-800 dark:text-green-400">Clocked Out!</p>
                    {clockScan.result?.totalMinutes != null && (
                      <p className="text-sm text-muted-foreground">
                        Shift: {Math.floor(clockScan.result.totalMinutes / 60)}h {clockScan.result.totalMinutes % 60}m
                      </p>
                    )}
                    <Button className="w-full mt-2" onClick={() => { setQrScanOpen(false); clockScan.reset(); }}>Done</Button>
                  </div>
                )}

                {clockScan.state === 'orphaned-session' && clockScan.orphanedData && (
                  <div className="space-y-3 py-2">
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800 text-sm space-y-1">
                      <p className="font-semibold text-amber-800 dark:text-amber-300">{clockScan.orphanedData.businessName}</p>
                      <p className="text-muted-foreground">
                        Clocked in {format(new Date(clockScan.orphanedData.clockedInAt), "EEE, MMM d 'at' h:mm a")}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground text-center">Resolve this open shift before clocking in again.</p>
                    <div className="flex flex-col gap-2">
                      <Button
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                        onClick={clockScan.handleEndOrphanedShiftAndRetry}
                        disabled={clockScan.isResolvingOrphan}
                      >
                        {clockScan.isResolvingOrphan ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        End Previous Shift & Clock In Now
                      </Button>
                      <Button variant="outline" className="w-full" onClick={clockScan.handleResumeOrphanedShift} disabled={clockScan.isResolvingOrphan}>
                        Resume Previous Shift Instead
                      </Button>
                      <Button variant="ghost" className="w-full" onClick={() => { setQrScanOpen(false); clockScan.reset(); }}>Cancel</Button>
                    </div>
                  </div>
                )}

                {clockScan.state === 'error' && (
                  <div className="space-y-3 py-2 text-center">
                    <XCircle className="h-12 w-12 text-red-500 mx-auto" />
                    <p className="text-sm text-red-700 dark:text-red-400">{clockScan.errorMessage}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1" onClick={() => { clockScan.reset(); setQrScanPhase('scanning'); }}>
                        <RefreshCw className="h-4 w-4 mr-1" /> Scan Again
                      </Button>
                      <Button variant="ghost" className="flex-1" onClick={() => { setQrScanOpen(false); clockScan.reset(); }}>Close</Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Validating overlay */}
            {clockScan.state === 'idle' && qrScanPhase === 'validating' && (
              <div className="flex flex-col items-center gap-3 py-8">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Reading QR code…</p>
              </div>
            )}

            {/* User profile preview */}
            {clockScan.state === 'idle' && qrScanPhase === 'user-profile' && qrUserProfile && (
              <div className="space-y-4 py-2">
                <div className="flex items-center gap-3">
                  <Avatar className="h-14 w-14">
                    <AvatarImage src={qrUserProfile.avatar || undefined} />
                    <AvatarFallback>{qrUserProfile.displayName?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold">{qrUserProfile.displayName}</p>
                    <p className="text-sm text-muted-foreground">@{qrUserProfile.username}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {(!qrUserProfile.friendStatus || qrUserProfile.friendStatus === 'DECLINED') && (
                    <Button
                      className="flex-1"
                      onClick={() => sendFriendRequestMutation.mutate(qrUserProfile.userId)}
                      disabled={sendFriendRequestMutation.isPending}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      Add Friend
                    </Button>
                  )}
                  {qrUserProfile.friendStatus === 'PENDING' && (
                    <Button className="flex-1" variant="outline" disabled>
                      <UserCheck className="h-4 w-4 mr-2" />
                      Request Sent
                    </Button>
                  )}
                  {qrUserProfile.friendStatus === 'ACCEPTED' && (
                    <Button className="flex-1" variant="outline" disabled>
                      <UserCheck className="h-4 w-4 mr-2" />
                      Friends
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setQrScanOpen(false);
                      navigate(`/messages?userId=${qrUserProfile.userId}`);
                    }}
                  >
                    <MessageCircle className="h-4 w-4 mr-2" />
                    Message
                  </Button>
                </div>
                <Button variant="ghost" className="w-full" onClick={() => { setQrScanPhase('scanning'); setQrUserProfile(null); }}>
                  <RefreshCw className="h-4 w-4 mr-1" /> Scan Another
                </Button>
              </div>
            )}

            {/* Error / unrecognized */}
            {clockScan.state === 'idle' && qrScanPhase === 'error' && (
              <div className="space-y-3 py-2 text-center">
                <XCircle className="h-12 w-12 text-red-500 mx-auto" />
                {qrErrorMessage ? (
                  <p className="text-sm text-red-700 dark:text-red-400">{qrErrorMessage}</p>
                ) : (
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">Unrecognised QR code</p>
                    <p>Supported types: pool codes, event tickets, orders, challenges, products, delivery confirmations, clock-in/out, and personal profile codes.</p>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => { setQrScanPhase('scanning'); setQrErrorMessage(''); }}>
                    <RefreshCw className="h-4 w-4 mr-1" /> Scan Again
                  </Button>
                  <Button variant="ghost" className="flex-1" onClick={() => setQrScanOpen(false)}>Close</Button>
                </div>
              </div>
            )}

            {/* Camera scanner — shown only when in scanning phase */}
            {clockScan.state === 'idle' && qrScanPhase === 'scanning' && (
              <QRScanner
                autoValidate={false}
                showFeedback={false}
                onScanSuccess={(result) => {
                  handleQrScanSuccess(result.rawData || '');
                }}
                onClose={() => {
                  setQrScanOpen(false);
                  setQrScanPhase('scanning');
                  setQrUserProfile(null);
                  setQrErrorMessage('');
                  clockScan.reset();
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      )}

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