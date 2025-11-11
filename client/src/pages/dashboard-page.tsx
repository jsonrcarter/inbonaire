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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TicketDetailsPopup } from "@/components/events/TicketDetailsPopup";
import { OrderDetailsPopup } from "@/components/orders/OrderDetailsPopup";
import { format } from "date-fns";

export default function DashboardPage() {
  const { user, isLoading, logoutMutation } = useAuth();
  const [, navigate] = useLocation();
  const { friends, isLoadingFriends } = useFriends();
  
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
  
  // Expandable card states
  const [favoritesExpanded, setFavoritesExpanded] = useState(false);
  const [friendsExpanded, setFriendsExpanded] = useState(false);
  
  // Popup states
  const [showGiftRequestsPopup, setShowGiftRequestsPopup] = useState(false);
  const [showTicketDetails, setShowTicketDetails] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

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

  // Mock data for gift requests and pools (to be replaced with real API)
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

  const pendingGiftsCount = mockGiftRequests.received.length + mockGiftRequests.sent.length;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <div className="container mx-auto px-4 py-6 pb-24 max-w-7xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-2">
            {user ? `Welcome, ${user.fullName || user.username}!` : 'Account'}
          </h1>
          <p className="text-muted-foreground">
            Manage your profile, preferences, and account settings
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard">
              <Heart className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="profile" data-testid="tab-public-profile">
              <User className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
            <TabsTrigger value="personalize" data-testid="tab-personalize">
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Personalize</span>
            </TabsTrigger>
            <TabsTrigger value="inwallet" data-testid="tab-inwallet">
              <Wallet className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">inWallet</span>
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages">
              <MessageSquare className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Messages</span>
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
                {/* SECTION 1: QUICK LISTS */}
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
                            <Badge variant="secondary">{mockGiftRequests.received.length}</Badge>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Sent Invites</span>
                            <Badge variant="secondary">{mockGiftRequests.sent.length}</Badge>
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
                              {mockPools.filter(p => p.status === 'ACTIVE').length} active {mockPools.filter(p => p.status === 'ACTIVE').length === 1 ? 'pool' : 'pools'}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {mockPools.filter(p => p.status === 'ACTIVE').length === 0 ? (
                          <div className="text-center py-4 text-muted-foreground">
                            <Wallet className="h-10 w-10 mx-auto mb-2 opacity-20" />
                            <p className="text-sm">No active pools</p>
                            <p className="text-xs mt-1">Create a pool to split payments with friends!</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {mockPools.filter(p => p.status === 'ACTIVE').map((pool) => (
                              <div 
                                key={pool.id}
                                className="p-3 bg-muted/50 rounded-lg space-y-2"
                                data-testid={`pool-item-${pool.id}`}
                              >
                                <div className="flex items-center justify-between">
                                  <p className="font-medium text-sm">{pool.name}</p>
                                  <Badge variant="default" className="text-xs">Active</Badge>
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
                  </div>
                </div>

                {/* SECTION 3: ORDERS */}
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">My Orders</h2>
                  {loadingOrders ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {[1, 2, 3].map((i) => (
                        <Card key={i} className="animate-pulse">
                          <CardContent className="p-4">
                            <div className="h-4 bg-muted rounded w-3/4 mb-3"></div>
                            <div className="h-3 bg-muted rounded w-1/2 mb-2"></div>
                            <div className="h-3 bg-muted rounded w-2/3"></div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : orders.length === 0 ? (
                    <Card>
                      <CardContent className="text-center py-12">
                        <Store className="h-16 w-16 mx-auto mb-4 opacity-20" />
                        <p className="text-muted-foreground">No orders yet</p>
                        <p className="text-sm text-muted-foreground mt-1">Start exploring local businesses and place your first order!</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => navigate('/food')}
                          data-testid="button-browse-food"
                        >
                          Browse Restaurants
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {orders.slice(0, 6).map((order) => {
                        const getStatusColor = (status: string) => {
                          switch (status) {
                            case 'COMPLETED': return 'bg-green-500';
                            case 'CANCELLED': return 'bg-red-500';
                            case 'READY': return 'bg-blue-500';
                            case 'PREPARING': return 'bg-yellow-500';
                            default: return 'bg-gray-500';
                          }
                        };

                        const getStatusIcon = (status: string) => {
                          switch (status) {
                            case 'COMPLETED': return <CheckCircle2 className="h-4 w-4" />;
                            case 'CANCELLED': return <XCircle className="h-4 w-4" />;
                            case 'READY': return <Bell className="h-4 w-4" />;
                            case 'PREPARING': return <Clock className="h-4 w-4" />;
                            default: return <Loader2 className="h-4 w-4" />;
                          }
                        };

                        return (
                          <Card 
                            key={order.id}
                            className="hover:shadow-lg transition-shadow cursor-pointer"
                            onClick={() => {
                              setSelectedOrder(order);
                              setShowOrderDetails(true);
                            }}
                            data-testid={`order-card-${order.id}`}
                          >
                            <CardContent className="p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Store className="h-5 w-5 text-primary" />
                                  <div>
                                    <p className="font-semibold text-sm line-clamp-1">Order #{order.orderNumber}</p>
                                    <p className="text-xs text-muted-foreground">{order.businessName || 'Restaurant'}</p>
                                  </div>
                                </div>
                                <Badge className={cn(getStatusColor(order.status), "text-white text-xs flex items-center gap-1")}>
                                  {getStatusIcon(order.status)}
                                  {order.status}
                                </Badge>
                              </div>
                              
                              <Separator />
                              
                              <div className="space-y-1 text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="text-muted-foreground">Service Type:</span>
                                  <span className="font-medium capitalize">{order.serviceType?.toLowerCase() || 'N/A'}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-muted-foreground">Total:</span>
                                  <span className="font-semibold text-primary">${Number(order.totalAmount).toFixed(2)}</span>
                                </div>
                                {order.estimatedTime && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Est. Time:</span>
                                    <span className="font-medium">{order.estimatedTime} min</span>
                                  </div>
                                )}
                              </div>

                              <div className="pt-2">
                                <div className="flex items-center justify-between text-xs mb-1">
                                  <span className="text-muted-foreground">Progress</span>
                                  <span className="font-medium">
                                    {order.status === 'COMPLETED' ? '100%' : 
                                     order.status === 'READY' ? '75%' : 
                                     order.status === 'PREPARING' ? '50%' : '25%'}
                                  </span>
                                </div>
                                <Progress 
                                  value={
                                    order.status === 'COMPLETED' ? 100 : 
                                    order.status === 'READY' ? 75 : 
                                    order.status === 'PREPARING' ? 50 : 25
                                  } 
                                  className="h-2" 
                                />
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>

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
                      <h2 className="text-3xl font-bold">$0.00</h2>
                    </div>
                    <Wallet className="h-12 w-12 text-primary opacity-80" />
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" data-testid="button-add-funds">
                      Add Funds
                    </Button>
                    <Button variant="outline" className="flex-1" data-testid="button-withdraw">
                      Withdraw
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="font-semibold">Transaction History</h3>
                  <div className="text-center py-8 text-muted-foreground">
                    <Wallet className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    <p className="text-sm">No transactions yet</p>
                    <p className="text-xs mt-1">Your transaction history will appear here</p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="font-semibold">Payment Methods</h3>
                  <div className="text-center py-8 text-muted-foreground">
                    <Card className="h-12 w-12 mx-auto mb-3 opacity-20 flex items-center justify-center">
                      <span className="text-2xl">💳</span>
                    </Card>
                    <p className="text-sm">No payment methods added</p>
                    <p className="text-xs mt-1">Add a credit or debit card to use with inWallet</p>
                    <Button variant="outline" className="mt-4" data-testid="button-add-payment-method">
                      Add Payment Method
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="font-semibold">Wallet Settings</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="auto-reload">Auto-Reload</Label>
                        <p className="text-sm text-muted-foreground">Automatically add funds when balance is low</p>
                      </div>
                      <Switch
                        id="auto-reload"
                        data-testid="switch-auto-reload"
                      />
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="notifications">Transaction Notifications</Label>
                        <p className="text-sm text-muted-foreground">Get notified for all transactions</p>
                      </div>
                      <Switch
                        id="notifications"
                        defaultChecked
                        data-testid="switch-notifications"
                      />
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
              {mockGiftRequests.received.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No received gifts</p>
              ) : (
                <div className="space-y-3">
                  {mockGiftRequests.received.map((gift) => (
                    <div 
                      key={gift.id}
                      className="p-4 border rounded-lg space-y-3"
                      data-testid={`received-gift-${gift.id}`}
                    >
                      <div>
                        <p className="font-medium text-sm">{gift.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">From: {gift.from}</p>
                        <Badge variant="secondary" className="mt-2 text-xs">{gift.type}</Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" data-testid={`accept-gift-${gift.id}`}>
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Accept
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" data-testid={`decline-gift-${gift.id}`}>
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
              {mockGiftRequests.sent.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No sent invites</p>
              ) : (
                <div className="space-y-3">
                  {mockGiftRequests.sent.map((invite) => (
                    <div 
                      key={invite.id}
                      className="p-4 border rounded-lg"
                      data-testid={`sent-invite-${invite.id}`}
                    >
                      <div>
                        <p className="font-medium text-sm">{invite.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">To: {invite.to}</p>
                        <Badge variant="outline" className="mt-2 text-xs">{invite.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Ticket Details Popup */}
      <TicketDetailsPopup
        open={showTicketDetails}
        onOpenChange={setShowTicketDetails}
        ticket={selectedTicket}
      />

      {/* Order Details Popup */}
      <OrderDetailsPopup
        open={showOrderDetails}
        onOpenChange={setShowOrderDetails}
        order={selectedOrder}
      />
    </div>
  );
}
