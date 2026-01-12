import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useFriends } from "@/hooks/use-friends";
import { FriendList } from "@/components/friend-list";
import { FriendRequests } from "@/components/friend-requests";
import { AddFriendDialog } from "@/components/add-friend-dialog";
import InWallet from "@/components/inwallet";
import { ProfileView } from "@/components/profile-view";
import { MyReviewsSection } from "@/components/reviews/MyReviewsSection";
import { format } from "date-fns";
import {
  LayoutDashboard,
  User,
  Wallet,
  Settings,
  Heart,
  Star,
  Trophy,
  Calendar,
  Clock,
  ShoppingBag,
  Ticket,
  Gift,
  Users,
  UserPlus,
  Bell,
  ChevronDown,
  ChevronUp,
  Camera,
  Pencil,
  MapPin,
  Mail,
  Phone,
  Globe,
  LogOut,
  Trash2,
  Eye,
  EyeOff,
  Shield,
  Database,
  Store,
  MessageSquare,
  Loader2,
  ExternalLink,
  Lock,
  Search,
  XCircle,
  CreditCard
} from "lucide-react";

export default function ProfilePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  const { t } = useLanguage();
  const { 
    friends, 
    isLoadingFriends, 
    searchUsers, 
    isSearching, 
    searchResults, 
    isPendingRequest, 
    isFriend,
    sendFriendRequest,
    isSendingRequest 
  } = useFriends();

  // Get tab from URL query params
  const getTabFromUrl = React.useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') || 'dashboard';
  }, []);
  
  const [activeTab, setActiveTab] = React.useState(getTabFromUrl);
  
  // Sync activeTab from URL when location changes (handles redirects and navigation)
  React.useEffect(() => {
    const urlTab = getTabFromUrl();
    if (urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [location, getTabFromUrl]);
  
  // Update URL when tab changes via UI using Wouter's navigate
  const handleTabChange = React.useCallback((newTab: string) => {
    setActiveTab(newTab);
    // Use Wouter navigate with replace to keep router in sync
    navigate(`/profile?tab=${newTab}`, { replace: true });
  }, [navigate]);

  // State for dialogs
  const [showAddFriendDialog, setShowAddFriendDialog] = React.useState(false);
  const [showInWallet, setShowInWallet] = React.useState(false);
  const [showProfileEditor, setShowProfileEditor] = React.useState(false);
  const [showBioEditor, setShowBioEditor] = React.useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);
  
  // State for security dialogs
  const [showChangePasswordDialog, setShowChangePasswordDialog] = React.useState(false);
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = React.useState(false);
  const [securityStep, setSecurityStep] = React.useState<'password' | 'email_code' | 'new_password'>('password');
  const [deleteStep, setDeleteStep] = React.useState<'password' | 'email_code'>('password');
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [emailCode, setEmailCode] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [isVerifyingPassword, setIsVerifyingPassword] = React.useState(false);
  const [isSendingCode, setIsSendingCode] = React.useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = React.useState(false);
  const [isChangingPassword, setIsChangingPassword] = React.useState(false);

  // State for detail dialogs
  const [selectedFavorite, setSelectedFavorite] = React.useState<any>(null);
  const [selectedWishlistItem, setSelectedWishlistItem] = React.useState<any>(null);
  const [selectedChallenge, setSelectedChallenge] = React.useState<any>(null);
  const [showFavoriteDialog, setShowFavoriteDialog] = React.useState(false);
  const [showWishlistDialog, setShowWishlistDialog] = React.useState(false);
  const [showChallengeDialog, setShowChallengeDialog] = React.useState(false);
  const [wishlistNote, setWishlistNote] = React.useState('');
  const [wishlistPriority, setWishlistPriority] = React.useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');

  // State for expandable sections
  const [favoritesExpanded, setFavoritesExpanded] = React.useState(false);
  const [friendsExpanded, setFriendsExpanded] = React.useState(false);
  const [wishlistExpanded, setWishlistExpanded] = React.useState(false);
  const [challengesExpanded, setChallengesExpanded] = React.useState(false);
  const [eventsExpanded, setEventsExpanded] = React.useState(false);

  // Bio editor state
  const [bio, setBio] = React.useState(user?.bio || '');
  const BIO_MAX_LENGTH = 200;

  // User search state
  const [userSearchQuery, setUserSearchQuery] = React.useState('');
  const [hasSearched, setHasSearched] = React.useState(false);

  // Handle user search
  const handleUserSearch = () => {
    if (!userSearchQuery.trim()) return;
    setHasSearched(true);
    searchUsers(userSearchQuery.trim());
  };

  const clearUserSearch = () => {
    setUserSearchQuery('');
    setHasSearched(false);
  };

  const getSearchUserInitials = (name: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const getUserStatus = (userId: number) => {
    if (isFriend(userId)) return 'friend';
    if (isPendingRequest(userId)) return 'pending';
    return 'none';
  };

  const handleSendFriendRequest = (userId: number) => {
    sendFriendRequest({ userId });
  };

  // Privacy settings state (synced with database)
  const [showFavorites, setShowFavorites] = React.useState(user?.shareFavorites ?? true);
  const [showWishlist, setShowWishlist] = React.useState(user?.shareWishlist ?? true);
  const [allowGifts, setAllowGifts] = React.useState(user?.allowGiftsFromFriends ?? true);
  const [showChallenges, setShowChallenges] = React.useState((user as any)?.shareChallenges ?? true);
  const [showConfirmedEvents, setShowConfirmedEvents] = React.useState((user as any)?.shareConfirmedEvents ?? true);
  const [profileVisibility, setProfileVisibility] = React.useState<'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE'>((user as any)?.profileVisibility ?? 'PUBLIC');

  // Fetch user's favorites
  const { data: favorites = [], isLoading: loadingFavorites } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user
  });

  // Fetch user's orders
  const { data: ordersData, isLoading: loadingOrders } = useQuery<any[]>({
    queryKey: ["/api/orders/my"],
    enabled: !!user
  });
  const orders = Array.isArray(ordersData) ? ordersData : [];

  // Fetch user's tickets
  const { data: tickets = [], isLoading: loadingTickets } = useQuery<any[]>({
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

  // Filter only confirmed events (those with purchased tickets)
  const confirmedEvents = tickets
    .filter((t: any) => t.status === 'ACTIVE' || t.status === 'CONFIRMED')
    .map((t: any) => t.event)
    .filter(Boolean);

  // Mock data for features not yet connected to database
  const mockWishlist = [
    { id: 1, name: "Sunset Cruise", category: "Activity", price: "$75" },
    { id: 2, name: "Diving Equipment", category: "Shopping", price: "$250" },
    { id: 3, name: "Yoga Classes", category: "Wellness", price: "$45" }
  ];

  const mockGiftRequests = {
    received: [
      { id: 1, from: "Maria", type: "Event Ticket", description: "Beach Festival VIP Ticket", status: "PENDING" },
      { id: 2, from: "Tom", type: "Deal Voucher", description: "$20 Off at Ocean View Restaurant", status: "PENDING" }
    ],
    sent: [
      { id: 3, to: "Sarah", type: "Challenge Invite", description: "Island Explorer Challenge", status: "PENDING" }
    ]
  };

  const mockPools = [
    { id: 1, name: "Birthday Party", total: 250, paid: 180, participants: 5, status: "ACTIVE" },
    { id: 2, name: "Team Dinner", total: 150, paid: 150, participants: 6, status: "COMPLETED" }
  ];

  const mockFriendRequests = [
    { id: 1, username: "john_doe", fullName: "John Doe", time: "2 hours ago" },
    { id: 2, username: "lisa_marie", fullName: "Lisa Marie", time: "1 day ago" }
  ];

  // Redirect if not logged in
  React.useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth');
    }
  }, [user, isLoading, navigate]);

  // Update bio state when user loads
  React.useEffect(() => {
    if (user?.bio) {
      setBio(user.bio);
    }
  }, [user?.bio]);

  const getInitials = () => {
    if (user?.fullName) {
      return user.fullName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.username?.substring(0, 2).toUpperCase() || 'U';
  };

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate('/');
      }
    });
  };

  // Handle account deletion
  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      const response = await fetch('/api/user/delete', {
        method: 'DELETE',
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete account');
      }
      
      await response.json();
      
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
        variant: "default",
      });
      
      queryClient.clear();
      setTimeout(() => {
        window.location.href = '/auth';
      }, 500);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete account. Please try again.",
        variant: "destructive",
      });
      setIsDeletingAccount(false);
    }
  };

  // Security: Verify current password
  const handleVerifyPassword = async (forAction: 'change_password' | 'delete_account') => {
    if (!currentPassword.trim()) {
      toast({ title: "Error", description: "Please enter your current password.", variant: "destructive" });
      return;
    }
    
    setIsVerifyingPassword(true);
    try {
      const response = await fetch('/api/user/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: currentPassword }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Password verification failed');
      }
      
      // Password verified - now send email verification code
      setIsSendingCode(true);
      const codeResponse = await fetch('/api/user/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: forAction }),
      });
      
      if (!codeResponse.ok) {
        const error = await codeResponse.json();
        throw new Error(error.message || 'Failed to send verification code');
      }
      
      toast({ title: "Code Sent", description: "A verification code has been sent to your email." });
      
      if (forAction === 'change_password') {
        setSecurityStep('email_code');
      } else {
        setDeleteStep('email_code');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Verification failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingPassword(false);
      setIsSendingCode(false);
    }
  };

  // Security: Verify email code and proceed
  const handleVerifyEmailCode = async (forAction: 'change_password' | 'delete_account') => {
    if (!emailCode.trim() || emailCode.length !== 6) {
      toast({ title: "Error", description: "Please enter the 6-digit verification code.", variant: "destructive" });
      return;
    }
    
    setIsVerifyingCode(true);
    try {
      const response = await fetch('/api/user/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: emailCode, action: forAction }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Invalid verification code');
      }
      
      if (forAction === 'change_password') {
        setSecurityStep('new_password');
      } else {
        // Proceed with account deletion
        await handleDeleteAccountConfirmed();
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Code verification failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  // Security: Complete password change
  const handleChangePassword = async () => {
    if (!newPassword.trim() || newPassword.length < 8) {
      toast({ title: "Error", description: "New password must be at least 8 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast({ title: "Error", description: "Passwords do not match.", variant: "destructive" });
      return;
    }
    
    setIsChangingPassword(true);
    try {
      const response = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ newPassword }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to change password');
      }
      
      toast({ title: "Success", description: "Your password has been changed successfully." });
      resetSecurityDialogs();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to change password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Security: Delete account after verification
  const handleDeleteAccountConfirmed = async () => {
    setIsDeletingAccount(true);
    try {
      const response = await fetch('/api/user/delete-confirmed', {
        method: 'DELETE',
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete account');
      }
      
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
        variant: "default",
      });
      
      queryClient.clear();
      setTimeout(() => {
        window.location.href = '/auth';
      }, 500);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete account. Please try again.",
        variant: "destructive",
      });
      setIsDeletingAccount(false);
    }
  };

  // Reset security dialog states
  const resetSecurityDialogs = () => {
    setShowChangePasswordDialog(false);
    setShowDeleteAccountDialog(false);
    setSecurityStep('password');
    setDeleteStep('password');
    setCurrentPassword('');
    setEmailCode('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  // Save bio mutation
  const saveBioMutation = useMutation({
    mutationFn: async (newBio: string) => {
      const res = await apiRequest('PATCH', '/api/user/profile', { bio: newBio });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Bio updated", description: "Your bio has been saved." });
      setShowBioEditor(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save bio.", variant: "destructive" });
    }
  });

  // Save privacy settings mutation
  const savePrivacyMutation = useMutation({
    mutationFn: async (settings: any) => {
      const res = await apiRequest('PATCH', '/api/user/privacy', settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Privacy settings updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update privacy settings.", variant: "destructive" });
    }
  });

  // Handle privacy toggle changes (all database-backed settings)
  const handlePrivacyChange = (setting: 'favorites' | 'wishlist' | 'gifts' | 'challenges' | 'events' | 'visibility', value: boolean | string) => {
    const settings: any = {};
    
    if (setting === 'favorites') {
      setShowFavorites(value as boolean);
      settings.shareFavorites = value;
    } else if (setting === 'wishlist') {
      setShowWishlist(value as boolean);
      settings.shareWishlist = value;
    } else if (setting === 'gifts') {
      setAllowGifts(value as boolean);
      settings.allowGiftsFromFriends = value;
    } else if (setting === 'challenges') {
      setShowChallenges(value as boolean);
      settings.shareChallenges = value;
    } else if (setting === 'events') {
      setShowConfirmedEvents(value as boolean);
      settings.shareConfirmedEvents = value;
    } else if (setting === 'visibility') {
      setProfileVisibility(value as 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE');
      settings.profileVisibility = value;
    }
    
    savePrivacyMutation.mutate(settings);
  };

  // Remove favorite mutation
  const removeFavoriteMutation = useMutation({
    mutationFn: async (businessId: number) => {
      const res = await apiRequest('DELETE', `/api/favorites/${businessId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/favorites'] });
      toast({ title: "Removed from favorites" });
      setShowFavoriteDialog(false);
      setSelectedFavorite(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove from favorites.", variant: "destructive" });
    }
  });

  // Leave challenge mutation
  const leaveChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const res = await apiRequest('POST', `/api/challenges/${challengeId}/leave`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/challenges/active'] });
      toast({ title: "Left challenge" });
      setShowChallengeDialog(false);
      setSelectedChallenge(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to leave challenge.", variant: "destructive" });
    }
  });

  // Handler functions for detail dialogs
  const openFavoriteDetails = (fav: any) => {
    setSelectedFavorite(fav);
    setShowFavoriteDialog(true);
  };

  const openWishlistDetails = (item: any) => {
    setSelectedWishlistItem(item);
    setWishlistNote(item.notes || '');
    setWishlistPriority(item.priority || 'MEDIUM');
    setShowWishlistDialog(true);
  };

  const openChallengeDetails = (challenge: any) => {
    setSelectedChallenge(challenge);
    setShowChallengeDialog(true);
  };

  const pendingGiftsCount = mockGiftRequests.received.length + mockGiftRequests.sent.length;
  const activePools = mockPools.filter(p => p.status === 'ACTIVE');

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader />
        <div className="container mx-auto px-4 py-6">
          <div className="animate-pulse space-y-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 flex flex-col items-center justify-center">
          <div className="mt-10 text-center max-w-md mx-auto">
            <Avatar className="h-24 w-24 mx-auto mb-6 bg-muted">
              <User className="h-12 w-12 text-muted-foreground" />
            </Avatar>
            <h2 className="text-2xl font-bold mb-2">{t('auth.signInToInBonaire')}</h2>
            <p className="text-muted-foreground mb-8">
              {t('auth.signInToAccessProfile')}
            </p>
            <Button className="w-full h-12" onClick={() => navigate('/auth')}>
              {t('auth.signInOrCreateAccount')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Profile Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-16 w-16 ring-2 ring-primary">
                {user?.profilePicture ? (
                  <AvatarImage src={user.profilePicture} alt={(user as any).displayName || user.fullName || user.username} />
                ) : (
                  <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                    {getInitials()}
                  </AvatarFallback>
                )}
              </Avatar>
            </div>
            <div>
              <h1 className="text-xl font-bold">{(user as any)?.displayName || user?.fullName || user?.username}</h1>
              <p className="text-sm text-muted-foreground">@{user?.username}</p>
              <p className="text-xs text-muted-foreground">ID: #{user?.id}</p>
            </div>
          </div>
          {user?.role === 'SUPERADMIN' && (
            <div className="flex gap-2">
              <Button
                onClick={() => navigate('/admin/credits')}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                data-testid="button-admin-credits"
              >
                <CreditCard className="h-4 w-4" />
                Credits
              </Button>
              <Button
                onClick={() => navigate('/admin/migration')}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-amber-500 text-amber-600 hover:bg-amber-50"
                data-testid="button-admin-migration"
              >
                <Shield className="h-4 w-4" />
                <Database className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* 4-Tab Structure */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard">
              <LayoutDashboard className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('profile.dashboard')}</span>
            </TabsTrigger>
            <TabsTrigger value="myprofile" data-testid="tab-myprofile">
              <User className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('profile.myProfile')}</span>
            </TabsTrigger>
            <TabsTrigger value="inwallet" data-testid="tab-inwallet">
              <Wallet className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('wallet.inWallet')}</span>
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('profile.settings')}</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: DASHBOARD (Overview + Activity) */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Quick Stats Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="p-4 text-center" data-testid="stat-favorites">
                <Heart className="h-6 w-6 mx-auto mb-2 text-red-500" />
                <p className="text-2xl font-bold">{favorites.length}</p>
                <p className="text-xs text-muted-foreground">{t('profile.favorites')}</p>
              </Card>
              <Card className="p-4 text-center" data-testid="stat-orders">
                <ShoppingBag className="h-6 w-6 mx-auto mb-2 text-blue-500" />
                <p className="text-2xl font-bold">{orders.length}</p>
                <p className="text-xs text-muted-foreground">{t('orders.orders')}</p>
              </Card>
              <Card className="p-4 text-center" data-testid="stat-tickets">
                <Ticket className="h-6 w-6 mx-auto mb-2 text-purple-500" />
                <p className="text-2xl font-bold">{tickets.length}</p>
                <p className="text-xs text-muted-foreground">{t('profile.tickets')}</p>
              </Card>
              <Card className="p-4 text-center" data-testid="stat-friends">
                <Users className="h-6 w-6 mx-auto mb-2 text-green-500" />
                <p className="text-2xl font-bold">{friends.length}</p>
                <p className="text-xs text-muted-foreground">{t('profile.friends')}</p>
              </Card>
            </div>

            {/* Invites & Requests Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Gift & Invite Requests */}
              <Card data-testid="gift-requests-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Gift className="h-6 w-6 text-pink-500" />
                        {pendingGiftsCount > 0 && (
                          <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                            {pendingGiftsCount}
                          </Badge>
                        )}
                      </div>
                      <div>
                        <CardTitle className="text-lg">Gift & Invite Requests</CardTitle>
                        <CardDescription>{pendingGiftsCount} pending</CardDescription>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {mockGiftRequests.received.slice(0, 2).map((gift) => (
                      <div key={gift.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg text-sm">
                        <span>From {gift.from}: {gift.type}</span>
                        <Badge variant="secondary">Pending</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Friend Requests */}
              <Card data-testid="friend-requests-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <UserPlus className="h-6 w-6 text-orange-500" />
                      {mockFriendRequests.length > 0 && (
                        <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                          {mockFriendRequests.length}
                        </Badge>
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-lg">Friend Requests</CardTitle>
                      <CardDescription>{mockFriendRequests.length} pending</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {mockFriendRequests.slice(0, 2).map((req) => (
                      <div key={req.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="text-xs">
                              {req.fullName.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium">{req.fullName}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">{req.time}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Active Pool Shares */}
            <Card data-testid="pool-shares-card">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Wallet className="h-6 w-6 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Active Pool Shares</CardTitle>
                    <CardDescription>{activePools.length} active pools</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {activePools.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No active pools</p>
                    <p className="text-xs mt-1">Create a pool to split payments with friends!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activePools.map((pool) => (
                      <div key={pool.id} className="p-3 bg-muted/50 rounded-lg space-y-2" data-testid={`pool-item-${pool.id}`}>
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{pool.name}</p>
                          <Badge>Active</Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{pool.participants} participants</span>
                          <span>${pool.paid} / ${pool.total}</span>
                        </div>
                        <Progress value={(pool.paid / pool.total) * 100} className="h-2" />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Orders */}
            <Card data-testid="recent-orders-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ShoppingBag className="h-6 w-6 text-blue-500" />
                    <div>
                      <CardTitle className="text-lg">Recent Orders</CardTitle>
                      <CardDescription>{orders.length} orders</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
                    View All
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingOrders ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : orders.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No orders yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {orders.slice(0, 3).map((order: any, idx: number) => (
                      <div key={order.id || idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`order-item-${idx}`}>
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{order.businessName || 'Order'}</p>
                          <Badge variant="outline">{order.status}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          ${order.total?.toFixed(2) || '0.00'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* My Tickets */}
            <Card data-testid="tickets-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Ticket className="h-6 w-6 text-purple-500" />
                    <div>
                      <CardTitle className="text-lg">My Tickets</CardTitle>
                      <CardDescription>{tickets.length} tickets</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/events')}>
                    Browse Events
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingTickets ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : tickets.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No tickets purchased yet</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {tickets.slice(0, 4).map((ticket: any, idx: number) => (
                      <div key={idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`ticket-item-${idx}`}>
                        <p className="font-medium text-sm">{ticket.event?.title || 'Event Ticket'}</p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-muted-foreground">#{ticket.ticketNumber}</span>
                          <Badge variant={ticket.status === 'ACTIVE' ? 'default' : 'secondary'}>
                            {ticket.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Active Challenges */}
            <Card data-testid="challenges-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy className="h-6 w-6 text-yellow-500" />
                    <div>
                      <CardTitle className="text-lg">Active Challenges</CardTitle>
                      <CardDescription>{challenges.length} challenges</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/challenges')}>
                    Browse
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingChallenges ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : challenges.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No active challenges</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {challenges.slice(0, 4).map((challenge: any, idx: number) => {
                      const progress = challenge.progress ?? challenge.progressPercentage ?? 0;
                      return (
                        <div key={challenge.id || idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`challenge-item-${idx}`}>
                          <p className="font-medium text-sm">{challenge.title}</p>
                          <div className="mt-2 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Progress</span>
                              <span>{progress}%</span>
                            </div>
                            <Progress value={progress} className="h-2" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Upcoming Events */}
            <Card data-testid="events-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-6 w-6 text-green-500" />
                    <div>
                      <CardTitle className="text-lg">Upcoming Events</CardTitle>
                      <CardDescription>{confirmedEvents.length} confirmed</CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {confirmedEvents.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No confirmed events</p>
                    <p className="text-xs mt-1">Purchase tickets to see your events here</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {confirmedEvents.slice(0, 3).map((event: any, idx: number) => (
                      <div key={idx} className="p-3 bg-green-500/10 rounded-lg" data-testid={`confirmed-event-${idx}`}>
                        <p className="font-medium text-sm">{event.title}</p>
                        {event.startDate && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(event.startDate), 'MMM d, yyyy h:mm a')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* My Reviews Section */}
            {user && (
              <MyReviewsSection 
                userId={user.id} 
                isOwnProfile={true}
              />
            )}

            {/* Friends List */}
            <Card data-testid="friends-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Users className="h-6 w-6 text-indigo-500" />
                    <div>
                      <CardTitle className="text-lg">Friends</CardTitle>
                      <CardDescription>{friends.length} friends</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setShowAddFriendDialog(true)}>
                    <UserPlus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
                
                {/* User Search Bar */}
                <div className="mt-4 space-y-3">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Find people by name or ID#..."
                        className="pl-8 pr-8"
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleUserSearch()}
                        data-testid="input-user-search"
                      />
                      {userSearchQuery && (
                        <button
                          className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                          onClick={clearUserSearch}
                          data-testid="button-clear-search"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <Button 
                      onClick={handleUserSearch} 
                      disabled={!userSearchQuery.trim() || isSearching}
                      size="default"
                      data-testid="button-search-users"
                    >
                      {isSearching ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                    </Button>
                  </div>

                  {/* Search Results */}
                  {hasSearched && (
                    <div className="border rounded-lg p-2 max-h-48 overflow-y-auto bg-muted/20" data-testid="search-results">
                      {isSearching ? (
                        <div className="flex items-center justify-center p-4">
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          <span className="text-sm">Searching...</span>
                        </div>
                      ) : (searchResults as any[]).length === 0 ? (
                        <div className="text-center p-4">
                          <XCircle className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                          <p className="text-sm text-muted-foreground">
                            No users found matching "{userSearchQuery}"
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(searchResults as any[]).map((searchUser: any) => {
                            const status = getUserStatus(searchUser.id);
                            return (
                              <div
                                key={searchUser.id}
                                className="flex items-center gap-3 p-2 rounded-md bg-background border"
                                data-testid={`search-result-${searchUser.id}`}
                              >
                                <Avatar 
                                  className="h-10 w-10 cursor-pointer"
                                  onClick={() => navigate(`/user/${searchUser.id}`)}
                                >
                                  <AvatarImage src={searchUser.profilePicture} alt={searchUser.fullName} />
                                  <AvatarFallback className="text-xs">
                                    {getSearchUserInitials(searchUser.fullName || searchUser.username)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{searchUser.displayName || searchUser.fullName || searchUser.username}</p>
                                  <p className="text-xs text-muted-foreground truncate">
                                    ID# {searchUser.id}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  {status === 'friend' ? (
                                    <Badge variant="secondary" className="text-green-600 text-xs">Friends</Badge>
                                  ) : status === 'pending' ? (
                                    <Badge variant="outline" className="text-orange-600 text-xs">Pending</Badge>
                                  ) : (
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => handleSendFriendRequest(searchUser.id)}
                                      disabled={isSendingRequest}
                                      data-testid={`button-add-friend-${searchUser.id}`}
                                    >
                                      <UserPlus className="h-3 w-3 mr-1" />
                                      Add
                                    </Button>
                                  )}
                                  <Button 
                                    size="sm" 
                                    variant="ghost"
                                    onClick={() => navigate(`/user/${searchUser.id}`)}
                                    data-testid={`button-view-profile-${searchUser.id}`}
                                  >
                                    <Eye className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingFriends ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : friends.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No friends yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {friends.slice(0, 5).map((friend: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg" data-testid={`friend-item-${idx}`}>
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={friend.profilePicture} />
                            <AvatarFallback className="text-xs">
                              {friend.fullName?.[0]?.toUpperCase() || friend.username?.[0]?.toUpperCase() || 'U'}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium">{friend.fullName || friend.username}</span>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => navigate('/chat')}>
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: MY PROFILE (Personal Info + Favorites + Wishlist + Challenges + Events) */}
          <TabsContent value="myprofile" className="space-y-6">
            {/* Profile View with Banner (X.com style) */}
            <Card className="overflow-hidden">
              <ProfileView
                userId={user?.id || 0}
                displayName={(user as any)?.displayName || user?.fullName || null}
                username={user?.username || ''}
                profilePicture={user?.profilePicture || null}
                bannerImage={(user as any)?.bannerImage || null}
                bio={(user as any)?.bio || null}
                isOwner={true}
                onProfileUpdate={() => queryClient.invalidateQueries({ queryKey: ['/api/user'] })}
              />
            </Card>

            {/* Favorites */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Heart className="h-5 w-5 text-red-500" />
                    <CardTitle className="text-lg">Favorites</CardTitle>
                    <Badge variant="secondary">{favorites.length}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loadingFavorites ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : favorites.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <Heart className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No favorites yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {favorites.map((fav: any, idx: number) => (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted/70 cursor-pointer transition-colors" 
                        data-testid={`favorite-${idx}`}
                        onClick={() => openFavoriteDetails(fav)}
                      >
                        <div className="flex items-center gap-3">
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
                        <div className="flex items-center gap-2">
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            onClick={(e) => { e.stopPropagation(); navigate(`/businesses/${fav.businessId}`); }}
                            data-testid={`button-view-business-${idx}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => { e.stopPropagation(); removeFavoriteMutation.mutate(fav.businessId); }}
                            data-testid={`button-remove-favorite-${idx}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Wishlist */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Star className="h-5 w-5 text-yellow-500" />
                    <CardTitle className="text-lg">Wishlist</CardTitle>
                    <Badge variant="secondary">{mockWishlist.length}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {mockWishlist.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <Star className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No wishlist items yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mockWishlist.map((item) => (
                      <div 
                        key={item.id} 
                        className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted/70 cursor-pointer transition-colors" 
                        data-testid={`wishlist-${item.id}`}
                        onClick={() => openWishlistDetails(item)}
                      >
                        <div>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.category}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-primary">{item.price}</p>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => { e.stopPropagation(); toast({ title: "Wishlist item removed" }); }}
                            data-testid={`button-remove-wishlist-${item.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Challenges Progression */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                  <CardTitle className="text-lg">Challenges</CardTitle>
                  <Badge variant="secondary">{challenges.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {loadingChallenges ? (
                  <Skeleton className="h-24 w-full" />
                ) : challenges.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No challenges joined</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {challenges.map((challenge: any, idx: number) => {
                      const progress = challenge.progress ?? challenge.progressPercentage ?? 0;
                      return (
                        <div 
                          key={challenge.id || idx} 
                          className="p-3 bg-muted/50 rounded-lg hover:bg-muted/70 cursor-pointer transition-colors" 
                          data-testid={`my-challenge-${idx}`}
                          onClick={() => openChallengeDetails(challenge)}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <p className="font-medium text-sm">{challenge.title}</p>
                            <div className="flex items-center gap-2">
                              <Badge variant={progress === 100 ? 'default' : 'secondary'}>
                                {progress === 100 ? 'Completed' : 'In Progress'}
                              </Badge>
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="text-destructive hover:text-destructive h-7 w-7 p-0"
                                onClick={(e) => { e.stopPropagation(); leaveChallengeMutation.mutate(challenge.id); }}
                                data-testid={`button-leave-challenge-${idx}`}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <Progress value={progress} className="h-2" />
                          <p className="text-xs text-muted-foreground mt-1 text-right">{progress}%</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Confirmed Events */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-green-500" />
                  <CardTitle className="text-lg">Confirmed Events</CardTitle>
                  <Badge variant="secondary">{confirmedEvents.length}</Badge>
                </div>
                <CardDescription>Only shows events with purchased tickets</CardDescription>
              </CardHeader>
              <CardContent>
                {confirmedEvents.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No confirmed events</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {confirmedEvents.map((event: any, idx: number) => (
                      <div key={idx} className="p-3 bg-green-500/10 rounded-lg" data-testid={`my-event-${idx}`}>
                        <p className="font-medium text-sm">{event.title}</p>
                        {event.startDate && (
                          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            <span>{format(new Date(event.startDate), 'MMM d, yyyy')}</span>
                            <Clock className="h-3 w-3 ml-2" />
                            <span>{format(new Date(event.startDate), 'h:mm a')}</span>
                          </div>
                        )}
                        {event.location && (
                          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            <span>{event.location}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: INWALLET + Transaction History */}
          <TabsContent value="inwallet" className="space-y-6">
            <InWallet />
          </TabsContent>

          {/* TAB 4: SETTINGS */}
          <TabsContent value="settings" className="space-y-6">
            {/* Profile Visibility */}
            <Card>
              <CardHeader>
                <CardTitle>Profile Visibility</CardTitle>
                <CardDescription>Control who can find and view your profile</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant={profileVisibility === 'PUBLIC' ? 'default' : 'outline'}
                    onClick={() => handlePrivacyChange('visibility', 'PUBLIC')}
                    className="flex flex-col items-center gap-1 h-auto py-3"
                    data-testid="button-visibility-public"
                  >
                    <Globe className="h-5 w-5" />
                    <span className="text-xs">Public</span>
                  </Button>
                  <Button
                    variant={profileVisibility === 'FRIENDS_ONLY' ? 'default' : 'outline'}
                    onClick={() => handlePrivacyChange('visibility', 'FRIENDS_ONLY')}
                    className="flex flex-col items-center gap-1 h-auto py-3"
                    data-testid="button-visibility-friends"
                  >
                    <Users className="h-5 w-5" />
                    <span className="text-xs">Friends Only</span>
                  </Button>
                  <Button
                    variant={profileVisibility === 'PRIVATE' ? 'default' : 'outline'}
                    onClick={() => handlePrivacyChange('visibility', 'PRIVATE')}
                    className="flex flex-col items-center gap-1 h-auto py-3"
                    data-testid="button-visibility-private"
                  >
                    <Lock className="h-5 w-5" />
                    <span className="text-xs">Private</span>
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  {profileVisibility === 'PUBLIC' && "Anyone can find and view your profile"}
                  {profileVisibility === 'FRIENDS_ONLY' && "Only friends can view your profile"}
                  {profileVisibility === 'PRIVATE' && "No one can view your profile except you"}
                </p>
              </CardContent>
            </Card>

            {/* Privacy Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Privacy Settings</CardTitle>
                <CardDescription>Control what others can see on your profile</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Show Favorites</Label>
                    <p className="text-sm text-muted-foreground">Display your favorite businesses on your profile</p>
                  </div>
                  <Switch
                    checked={showFavorites}
                    onCheckedChange={(checked) => handlePrivacyChange('favorites', checked)}
                    data-testid="switch-show-favorites"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Show Wishlist</Label>
                    <p className="text-sm text-muted-foreground">Display your wishlist items on your profile</p>
                  </div>
                  <Switch
                    checked={showWishlist}
                    onCheckedChange={(checked) => handlePrivacyChange('wishlist', checked)}
                    data-testid="switch-show-wishlist"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Show Challenges</Label>
                    <p className="text-sm text-muted-foreground">Display your challenge progress on your profile</p>
                  </div>
                  <Switch
                    checked={showChallenges}
                    onCheckedChange={(checked) => handlePrivacyChange('challenges', checked)}
                    data-testid="switch-show-challenges"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Show Confirmed Events</Label>
                    <p className="text-sm text-muted-foreground">Display events you're attending on your profile</p>
                  </div>
                  <Switch
                    checked={showConfirmedEvents}
                    onCheckedChange={(checked) => handlePrivacyChange('events', checked)}
                    data-testid="switch-show-events"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Allow Gifts from Friends</Label>
                    <p className="text-sm text-muted-foreground">Let friends send you gifts and vouchers</p>
                  </div>
                  <Switch
                    checked={allowGifts}
                    onCheckedChange={(checked) => handlePrivacyChange('gifts', checked)}
                    data-testid="switch-allow-gifts"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Language Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Language</CardTitle>
                <CardDescription>Choose your preferred language</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => navigate('/language-settings')}
                  data-testid="button-language-settings"
                >
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    <span>Language Settings</span>
                  </div>
                  <span className="text-muted-foreground">English</span>
                </Button>
              </CardContent>
            </Card>

            {/* Notifications */}
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
                <CardDescription>Manage your notification preferences</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => navigate('/settings/notifications')}
                  data-testid="button-notification-settings"
                >
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    <span>Notification Settings</span>
                  </div>
                  <span className="text-primary">→</span>
                </Button>
              </CardContent>
            </Card>

            {/* Session Card - Logout */}
            <Card>
              <CardHeader>
                <CardTitle>Session</CardTitle>
                <CardDescription>Manage your current session</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  data-testid="button-logout"
                >
                  {logoutMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="mr-2 h-4 w-4" />
                  )}
                  Log Out
                </Button>
              </CardContent>
            </Card>

            {/* Security & Account Card - Change Password and Delete Account */}
            <Card className="border-destructive/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Security & Account
                </CardTitle>
                <CardDescription>Change password or delete your account</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    resetSecurityDialogs();
                    setShowChangePasswordDialog(true);
                  }}
                  data-testid="button-change-password"
                >
                  <Lock className="mr-2 h-4 w-4" />
                  Change Password
                </Button>

                <Separator />

                <Button
                  variant="destructive"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    resetSecurityDialogs();
                    setShowDeleteAccountDialog(true);
                  }}
                  data-testid="button-delete-account"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Account
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Friend Dialog */}
      <AddFriendDialog
        open={showAddFriendDialog}
        onOpenChange={setShowAddFriendDialog}
      />

      {/* InWallet Dialog (legacy support) */}
      <Dialog open={showInWallet} onOpenChange={setShowInWallet}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <InWallet />
        </DialogContent>
      </Dialog>

      {/* Favorite Details Dialog */}
      <Dialog open={showFavoriteDialog} onOpenChange={setShowFavoriteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500" />
              Favorite Details
            </DialogTitle>
          </DialogHeader>
          {selectedFavorite && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <img
                  src={selectedFavorite.business?.imageUrl || '/placeholder-business.jpg'}
                  alt={selectedFavorite.business?.name}
                  className="w-20 h-20 rounded-lg object-cover"
                />
                <div>
                  <h3 className="font-semibold text-lg">{selectedFavorite.business?.name || 'Business'}</h3>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                    <span>{selectedFavorite.business?.avgRating || 'N/A'}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedFavorite.business?.businessType || 'Business'}
                  </p>
                </div>
              </div>
              
              {selectedFavorite.business?.description && (
                <p className="text-sm text-muted-foreground">
                  {selectedFavorite.business.description}
                </p>
              )}
              
              {selectedFavorite.business?.address && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>{selectedFavorite.business.address}</span>
                </div>
              )}
              
              <div className="flex gap-2 pt-2">
                <Button 
                  className="flex-1"
                  onClick={() => { navigate(`/businesses/${selectedFavorite.businessId}`); setShowFavoriteDialog(false); }}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View Business
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => removeFavoriteMutation.mutate(selectedFavorite.businessId)}
                  disabled={removeFavoriteMutation.isPending}
                >
                  {removeFavoriteMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Wishlist Details Dialog */}
      <Dialog open={showWishlistDialog} onOpenChange={setShowWishlistDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              Wishlist Item
            </DialogTitle>
          </DialogHeader>
          {selectedWishlistItem && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg">{selectedWishlistItem.name}</h3>
                <p className="text-sm text-muted-foreground">{selectedWishlistItem.category}</p>
                <p className="text-lg font-bold text-primary mt-2">{selectedWishlistItem.price}</p>
              </div>
              
              <div className="space-y-2">
                <Label>Priority</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
                    <Button
                      key={level}
                      variant={wishlistPriority === level ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setWishlistPriority(level)}
                      className={wishlistPriority === level ? '' : 'text-muted-foreground'}
                    >
                      {level}
                    </Button>
                  ))}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Add a note about this item..."
                  value={wishlistNote}
                  onChange={(e) => setWishlistNote(e.target.value)}
                  className="resize-none"
                  rows={3}
                />
              </div>
              
              <div className="flex gap-2 pt-2">
                <Button 
                  className="flex-1"
                  onClick={() => { toast({ title: "Wishlist item updated" }); setShowWishlistDialog(false); }}
                >
                  Save Changes
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => { toast({ title: "Wishlist item removed" }); setShowWishlistDialog(false); }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Challenge Details Dialog */}
      <Dialog open={showChallengeDialog} onOpenChange={setShowChallengeDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              Challenge Details
            </DialogTitle>
          </DialogHeader>
          {selectedChallenge && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg">{selectedChallenge.title}</h3>
                <Badge 
                  variant={(selectedChallenge.progress ?? 0) === 100 ? 'default' : 'secondary'}
                  className="mt-2"
                >
                  {(selectedChallenge.progress ?? 0) === 100 ? 'Completed' : 'In Progress'}
                </Badge>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Progress</span>
                  <span className="font-medium">{selectedChallenge.progress ?? 0}%</span>
                </div>
                <Progress value={selectedChallenge.progress ?? 0} className="h-3" />
              </div>
              
              {selectedChallenge.description && (
                <p className="text-sm text-muted-foreground">
                  {selectedChallenge.description}
                </p>
              )}
              
              {selectedChallenge.reward && (
                <div className="p-3 bg-yellow-500/10 rounded-lg">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-yellow-500" />
                    Reward: {selectedChallenge.reward}
                  </p>
                </div>
              )}
              
              {selectedChallenge.endDate && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>Ends: {format(new Date(selectedChallenge.endDate), 'MMM d, yyyy')}</span>
                </div>
              )}
              
              <div className="flex gap-2 pt-2">
                <Button 
                  className="flex-1"
                  onClick={() => { navigate('/challenges'); setShowChallengeDialog(false); }}
                >
                  View All Challenges
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => leaveChallengeMutation.mutate(selectedChallenge.id)}
                  disabled={leaveChallengeMutation.isPending || (selectedChallenge.progress ?? 0) === 100}
                >
                  {leaveChallengeMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 mr-1" />
                      Leave
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog - Multi-step verification */}
      <Dialog open={showChangePasswordDialog} onOpenChange={(open) => { if (!open) resetSecurityDialogs(); else setShowChangePasswordDialog(true); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Change Password
            </DialogTitle>
            <DialogDescription>
              {securityStep === 'password' && 'Enter your current password to continue'}
              {securityStep === 'email_code' && 'Enter the verification code sent to your email'}
              {securityStep === 'new_password' && 'Create your new password'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {securityStep === 'password' && (
              <div className="space-y-2">
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                />
              </div>
            )}
            
            {securityStep === 'email_code' && (
              <div className="space-y-2">
                <Label htmlFor="email-code">Verification Code</Label>
                <Input
                  id="email-code"
                  type="text"
                  maxLength={6}
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit code"
                  className="text-center text-lg tracking-widest"
                />
                <p className="text-sm text-muted-foreground">
                  Check your email ({user?.email}) for the verification code.
                </p>
              </div>
            )}
            
            {securityStep === 'new_password' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min. 8 characters)"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm New Password</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                  />
                </div>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={resetSecurityDialogs}>
              Cancel
            </Button>
            {securityStep === 'password' && (
              <Button 
                onClick={() => handleVerifyPassword('change_password')} 
                disabled={isVerifyingPassword || isSendingCode}
              >
                {(isVerifyingPassword || isSendingCode) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Continue
              </Button>
            )}
            {securityStep === 'email_code' && (
              <Button 
                onClick={() => handleVerifyEmailCode('change_password')} 
                disabled={isVerifyingCode}
              >
                {isVerifyingCode && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Verify Code
              </Button>
            )}
            {securityStep === 'new_password' && (
              <Button 
                onClick={handleChangePassword} 
                disabled={isChangingPassword}
              >
                {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Change Password
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Account Dialog - Multi-step verification */}
      <Dialog open={showDeleteAccountDialog} onOpenChange={(open) => { if (!open) resetSecurityDialogs(); else setShowDeleteAccountDialog(true); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Delete Account
            </DialogTitle>
            <DialogDescription>
              {deleteStep === 'password' && 'Enter your current password to continue'}
              {deleteStep === 'email_code' && 'Enter the verification code sent to your email to confirm deletion'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {deleteStep === 'password' && (
              <>
                <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <p className="text-sm text-destructive font-medium">
                    Warning: This action cannot be undone!
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    All your data, including orders, favorites, and wallet balance will be permanently deleted.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delete-password">Current Password</Label>
                  <Input
                    id="delete-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter your current password"
                  />
                </div>
              </>
            )}
            
            {deleteStep === 'email_code' && (
              <div className="space-y-4">
                <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <p className="text-sm text-destructive font-medium">
                    Final confirmation required
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Enter the code we sent to confirm permanent account deletion.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delete-email-code">Verification Code</Label>
                  <Input
                    id="delete-email-code"
                    type="text"
                    maxLength={6}
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit code"
                    className="text-center text-lg tracking-widest"
                  />
                  <p className="text-sm text-muted-foreground">
                    Check your email ({user?.email}) for the verification code.
                  </p>
                </div>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={resetSecurityDialogs}>
              Cancel
            </Button>
            {deleteStep === 'password' && (
              <Button 
                variant="destructive"
                onClick={() => handleVerifyPassword('delete_account')} 
                disabled={isVerifyingPassword || isSendingCode}
              >
                {(isVerifyingPassword || isSendingCode) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Continue
              </Button>
            )}
            {deleteStep === 'email_code' && (
              <Button 
                variant="destructive"
                onClick={() => handleVerifyEmailCode('delete_account')} 
                disabled={isVerifyingCode || isDeletingAccount}
              >
                {(isVerifyingCode || isDeletingAccount) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete My Account
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
