import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  ExternalLink
} from "lucide-react";

export default function ProfilePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  const { friends, isLoadingFriends } = useFriends();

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

  // State for expandable sections
  const [favoritesExpanded, setFavoritesExpanded] = React.useState(false);
  const [friendsExpanded, setFriendsExpanded] = React.useState(false);
  const [wishlistExpanded, setWishlistExpanded] = React.useState(false);
  const [challengesExpanded, setChallengesExpanded] = React.useState(false);
  const [eventsExpanded, setEventsExpanded] = React.useState(false);

  // Bio editor state
  const [bio, setBio] = React.useState(user?.bio || '');
  const BIO_MAX_LENGTH = 70;

  // Privacy settings state (synced with database)
  const [showFavorites, setShowFavorites] = React.useState(user?.shareFavorites ?? true);
  const [showWishlist, setShowWishlist] = React.useState(user?.shareWishlist ?? true);
  const [allowGifts, setAllowGifts] = React.useState(user?.allowGiftsFromFriends ?? true);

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

  // Handle privacy toggle changes (only database-backed settings)
  const handlePrivacyChange = (setting: 'favorites' | 'wishlist' | 'gifts', value: boolean) => {
    const settings: { shareFavorites?: boolean; shareWishlist?: boolean; allowGiftsFromFriends?: boolean } = {};
    
    if (setting === 'favorites') {
      setShowFavorites(value);
      settings.shareFavorites = value;
    } else if (setting === 'wishlist') {
      setShowWishlist(value);
      settings.shareWishlist = value;
    } else if (setting === 'gifts') {
      setAllowGifts(value);
      settings.allowGiftsFromFriends = value;
    }
    
    savePrivacyMutation.mutate(settings);
  };

  const pendingGiftsCount = mockGiftRequests.received.length + mockGiftRequests.sent.length;
  const activePools = mockPools.filter(p => p.status === 'ACTIVE');

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-24">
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
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-24 flex flex-col items-center justify-center">
          <div className="mt-10 text-center max-w-md mx-auto">
            <Avatar className="h-24 w-24 mx-auto mb-6 bg-muted">
              <User className="h-12 w-12 text-muted-foreground" />
            </Avatar>
            <h2 className="text-2xl font-bold mb-2">Sign in to inBonaire</h2>
            <p className="text-muted-foreground mb-8">
              Create an account or sign in to access your profile, favorites, and personalized settings.
            </p>
            <Button className="w-full h-12" onClick={() => navigate('/auth')}>
              Sign In or Create Account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <div className="container mx-auto px-4 py-6 pb-24 max-w-7xl">
        {/* Profile Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-16 w-16 ring-2 ring-primary">
                {user?.profilePicture ? (
                  <AvatarImage src={user.profilePicture} alt={user.fullName || user.username} />
                ) : (
                  <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                    {getInitials()}
                  </AvatarFallback>
                )}
              </Avatar>
            </div>
            <div>
              <h1 className="text-xl font-bold">{user?.fullName || user?.username}</h1>
              <p className="text-sm text-muted-foreground">@{user?.username}</p>
              {user?.accountId && (
                <p className="text-xs text-muted-foreground">ID: #{user.accountId}</p>
              )}
            </div>
          </div>
          {user?.role === 'SUPERADMIN' && (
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
          )}
        </div>

        {/* 4-Tab Structure */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard">
              <LayoutDashboard className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="myprofile" data-testid="tab-myprofile">
              <User className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">My Profile</span>
            </TabsTrigger>
            <TabsTrigger value="inwallet" data-testid="tab-inwallet">
              <Wallet className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">inWallet</span>
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Settings</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: DASHBOARD (Overview + Activity) */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Quick Stats Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="p-4 text-center" data-testid="stat-favorites">
                <Heart className="h-6 w-6 mx-auto mb-2 text-red-500" />
                <p className="text-2xl font-bold">{favorites.length}</p>
                <p className="text-xs text-muted-foreground">Favorites</p>
              </Card>
              <Card className="p-4 text-center" data-testid="stat-orders">
                <ShoppingBag className="h-6 w-6 mx-auto mb-2 text-blue-500" />
                <p className="text-2xl font-bold">{orders.length}</p>
                <p className="text-xs text-muted-foreground">Orders</p>
              </Card>
              <Card className="p-4 text-center" data-testid="stat-tickets">
                <Ticket className="h-6 w-6 mx-auto mb-2 text-purple-500" />
                <p className="text-2xl font-bold">{tickets.length}</p>
                <p className="text-xs text-muted-foreground">Tickets</p>
              </Card>
              <Card className="p-4 text-center" data-testid="stat-friends">
                <Users className="h-6 w-6 mx-auto mb-2 text-green-500" />
                <p className="text-2xl font-bold">{friends.length}</p>
                <p className="text-xs text-muted-foreground">Friends</p>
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
            {/* Profile Photo & Info Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Personal Information</CardTitle>
                  <Button variant="outline" size="sm" onClick={() => setShowProfileEditor(true)} data-testid="button-edit-profile">
                    <Pencil className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row items-start gap-6">
                  {/* Avatar with Camera Overlay */}
                  <div className="relative">
                    <Avatar className="h-24 w-24 ring-2 ring-primary">
                      {user?.profilePicture ? (
                        <AvatarImage src={user.profilePicture} alt={user.fullName || user.username} />
                      ) : (
                        <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                          {getInitials()}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="absolute bottom-0 right-0 rounded-full h-8 w-8 p-0"
                      onClick={() => document.getElementById('avatar-upload')?.click()}
                      data-testid="button-upload-photo"
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                    <input
                      id="avatar-upload"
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
                            queryClient.invalidateQueries({ queryKey: ['/api/user'] });
                            toast({ title: "Photo updated" });
                          }
                        } catch (error) {
                          toast({ title: "Error", description: "Failed to upload photo", variant: "destructive" });
                        }
                      }}
                    />
                  </div>

                  {/* User Info */}
                  <div className="flex-1 space-y-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">Full Name</Label>
                      <p className="font-medium">{user?.fullName || 'Not set'}</p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Username</Label>
                      <p className="font-medium">@{user?.username}</p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Email</Label>
                      <p className="font-medium">{user?.email || 'Not set'}</p>
                    </div>
                    {user?.phone && (
                      <div>
                        <Label className="text-xs text-muted-foreground">Phone</Label>
                        <p className="font-medium">{user.phone}</p>
                      </div>
                    )}
                    {user?.location && (
                      <div>
                        <Label className="text-xs text-muted-foreground">Location</Label>
                        <p className="font-medium">{user.location}</p>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* About Me Bio */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>About Me</CardTitle>
                  <Button variant="outline" size="sm" onClick={() => setShowBioEditor(true)} data-testid="button-edit-bio">
                    <Pencil className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {user?.bio || 'No bio yet. Add a short description about yourself!'}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  {(user?.bio?.length || 0)}/{BIO_MAX_LENGTH} characters
                </p>
              </CardContent>
            </Card>

            {/* Bio Editor Dialog */}
            <Dialog open={showBioEditor} onOpenChange={setShowBioEditor}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit About Me</DialogTitle>
                  <DialogDescription>Write a short bio (max {BIO_MAX_LENGTH} characters)</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <Textarea
                    value={bio}
                    onChange={(e) => {
                      if (e.target.value.length <= BIO_MAX_LENGTH) {
                        setBio(e.target.value);
                      }
                    }}
                    placeholder="Tell others about yourself..."
                    className="min-h-[100px]"
                    data-testid="textarea-bio"
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {bio.length}/{BIO_MAX_LENGTH}
                  </p>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowBioEditor(false)}>Cancel</Button>
                  <Button 
                    onClick={() => saveBioMutation.mutate(bio)} 
                    disabled={saveBioMutation.isPending}
                    data-testid="button-save-bio"
                  >
                    {saveBioMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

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
                      <div key={idx} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg" data-testid={`favorite-${idx}`}>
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
                        <Button size="sm" variant="outline" onClick={() => navigate(`/businesses/${fav.businessId}`)}>
                          View
                        </Button>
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
                <div className="space-y-2">
                  {mockWishlist.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg" data-testid={`wishlist-${item.id}`}>
                      <div>
                        <p className="font-medium text-sm">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.category}</p>
                      </div>
                      <p className="text-sm font-medium text-primary">{item.price}</p>
                    </div>
                  ))}
                </div>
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
                        <div key={challenge.id || idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`my-challenge-${idx}`}>
                          <div className="flex items-center justify-between mb-2">
                            <p className="font-medium text-sm">{challenge.title}</p>
                            <Badge variant={progress === 100 ? 'default' : 'secondary'}>
                              {progress === 100 ? 'Completed' : 'In Progress'}
                            </Badge>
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

            {/* Account Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Account</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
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

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      className="w-full justify-start text-left"
                      data-testid="button-delete-account"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Account
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete your
                        account and remove all your data from our servers.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        disabled={isDeletingAccount}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {isDeletingAccount && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Delete Account
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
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
    </div>
  );
}
