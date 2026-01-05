import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, Heart, Bell, Globe, Camera, User, MapPin, Users, Wallet, Star, Trophy, Calendar, MessageSquare, ChevronDown, ShoppingBag, Settings, Gift, UserPlus, Clock, Headphones, Trash2, Pencil, Eye, ExternalLink } from "lucide-react";
import { ConsumerProfileEditor } from "@/components/profile-editors";
import { useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { FriendList } from "@/components/friend-list";
import { AddFriendDialog } from "@/components/add-friend-dialog";
import { FriendRequests } from "@/components/friend-requests";
import InWallet from "@/components/inwallet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Business } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";

export default function ProfilePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const [showAddFriendDialog, setShowAddFriendDialog] = React.useState(false);
  const [showInWallet, setShowInWallet] = React.useState(false);
  const [showWishlist, setShowWishlist] = React.useState(false);
  const [showFeedbackDialog, setShowFeedbackDialog] = React.useState(false);
  const [showSupportDialog, setShowSupportDialog] = React.useState(false);
  const [feedbackRating, setFeedbackRating] = React.useState(5);
  const [feedbackMessage, setFeedbackMessage] = React.useState("");
  const [supportMessage, setSupportMessage] = React.useState("");
  const { toast } = useToast();
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);
  const [showProfileEditor, setShowProfileEditor] = React.useState(false);

  // Fetch business data if user is a business owner
  const { data: business, isLoading: isBusinessLoading } = useQuery<Business>({
    queryKey: [`/api/businesses/${user?.businessId}`],
    enabled: !!user?.businessId && user?.role === 'BUSINESS'
  });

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
      
      // Wait for the response to complete
      await response.json();
      
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
        variant: "default",
      });
      
      // Clear query cache and redirect to auth after successful deletion
      queryClient.clear();
      
      // Use setTimeout to ensure toast is shown before redirect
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

  // Redirect to auth page if not logged in
  React.useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth');
    }
  }, [user, isLoading, navigate]);

  // Mock data for Overview tab
  const mockFavorites = [
    { id: 1, name: "Ocean View Restaurant", category: "Restaurant", rating: 4.8 },
    { id: 2, name: "Island Wellness Spa", category: "Spa", rating: 4.9 },
    { id: 3, name: "Beach Villa Rentals", category: "Accommodation", rating: 4.8 }
  ];

  const mockWishlist = [
    { id: 1, name: "Sunset Cruise", category: "Activity", price: "$75" },
    { id: 2, name: "Diving Equipment", category: "Shopping", price: "$250" },
    { id: 3, name: "Yoga Classes", category: "Wellness", price: "$45" }
  ];

  const mockChallenges = [
    { id: 1, name: "Island Explorer", status: "Completed", progress: 100 },
    { id: 2, name: "Food Critic", status: "In Progress", progress: 65 },
    { id: 3, name: "Event Enthusiast", status: "In Progress", progress: 40 }
  ];

  const mockOrders = [
    { id: 1, business: "Ocean View Restaurant", item: "Seafood Platter", date: "2 days ago", status: "Delivered", progress: 100 },
    { id: 2, business: "Island Cafe", item: "Coffee & Pastries", date: "1 week ago", status: "Out for Delivery", progress: 75 },
    { id: 3, business: "Beach Shop", item: "Snorkel Gear", date: "3 days ago", status: "Processing", progress: 30 }
  ];

  const mockEvents = [
    { id: 1, name: "Beach Cleanup Festival", date: "Tomorrow 9AM", location: "Sorobon Beach" },
    { id: 2, name: "Food & Music Festival", date: "Next Saturday", location: "Downtown Kralendijk" }
  ];

  const mockBookings = [
    { id: 1, name: "Spa Appointment", date: "Friday 2PM", location: "Island Wellness Spa" },
    { id: 2, name: "Diving Session", date: "Sunday 8AM", location: "Bonaire Marine Park" }
  ];

  const mockGifts = [
    { id: 1, from: "Sarah", item: "Gift Card - Ocean View", date: "1 day ago", value: "$50" },
    { id: 2, from: "Mike", item: "Free Yoga Class", date: "3 days ago", value: "$25" }
  ];

  const mockFriendRequests = [
    { id: 1, username: "john_doe", fullName: "John Doe", time: "2 hours ago" },
    { id: 2, username: "lisa_marie", fullName: "Lisa Marie", time: "1 day ago" }
  ];

  const mockNotifications = [
    { id: 1, type: "event", message: "Beach Cleanup Festival tomorrow at 9AM", time: "2 hours ago" },
    { id: 2, type: "deal", message: "New deal: 20% off at Island Wellness Spa", time: "1 day ago" },
    { id: 3, type: "friend", message: "John accepted your friend request", time: "2 days ago" }
  ];

  const handleLogout = () => {
    logoutMutation.mutate();
    navigate("/");
  };

  const feedbackMutation = useMutation({
    mutationFn: async (data: { rating: number; message: string }) => {
      return await apiRequest('POST', '/api/feedback/send', data);
    },
    onSuccess: () => {
      toast({ title: "Feedback sent", description: "Thank you! Your feedback has been sent successfully." });
      setShowFeedbackDialog(false);
      setFeedbackMessage("");
      setFeedbackRating(5);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send feedback. Please try again.", variant: "destructive" });
    }
  });

  const supportMutation = useMutation({
    mutationFn: async (data: { message: string }) => {
      return await apiRequest('POST', '/api/support/ticket', data);
    },
    onSuccess: () => {
      toast({ title: "Support request sent", description: "Your message has been sent to our support team. We'll contact you soon." });
      setShowSupportDialog(false);
      setSupportMessage("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send support request. Please try again.", variant: "destructive" });
    }
  });

  const getInitials = () => {
    if (user?.fullName) {
      return user.fullName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.username?.substring(0, 2).toUpperCase() || 'U';
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader 
          title="Profile" 
          showSearch={false} 
          showBackButton={true}
        />

        <div className="container px-4 pb-20">
          <div className="mt-6 text-center">
            <Skeleton className="h-24 w-24 rounded-full mx-auto mb-4" />
            <Skeleton className="h-6 w-32 mx-auto mb-2" />
            <Skeleton className="h-4 w-48 mx-auto" />
          </div>

          <div className="mt-8 space-y-4">
            <Card>
              <div className="p-4">
                <Skeleton className="h-6 w-40 mb-4" />
                <div className="space-y-4">
                  <Skeleton className="h-12 w-full rounded" />
                  <Skeleton className="h-12 w-full rounded" />
                  <Skeleton className="h-12 w-full rounded" />
                </div>
              </div>
            </Card>

            <div className="space-y-4 mt-4">
              <Skeleton className="h-12 w-full rounded" />
              <Skeleton className="h-12 w-full rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Not logged in state
  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader 
          title="Profile" 
          showSearch={false} 
          showBackButton={true}
        />

        <div className="container px-4 pb-20 flex flex-col items-center justify-center">
          <div className="mt-10 text-center max-w-md mx-auto">
            <Avatar className="h-24 w-24 mx-auto mb-6 bg-muted">
              <User className="h-12 w-12 text-muted-foreground" />
            </Avatar>

            <h2 className="text-2xl font-bold mb-2 text-foreground">Sign in to inBonaire</h2>
            <p className="text-muted-foreground mb-8">
              Create an account or sign in to access your profile, favorites, and personalized settings.
            </p>

            <div className="space-y-4">
              <Button 
                className="w-full h-12" 
                onClick={() => navigate('/auth')}
              >
                Sign In or Create Account
              </Button>

              <Button 
                variant="outline" 
                className="w-full h-12" 
                onClick={() => navigate('/demo-login')}
              >
                Try Demo Account
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Logged in state
  return (
    <div className="min-h-screen bg-background">
      <AppHeader 
        title="Profile" 
        showSearch={false} 
        showBackButton={true}
      />

      <div className="container px-4 pb-20">
        <div className="mt-6 text-center">
          <div className="relative inline-block">
            <Avatar className="h-24 w-24 mx-auto mb-4 ring-2 ring-primary">
              {user?.profilePicture ? (
                <AvatarImage src={user.profilePicture} alt={user.fullName || user.username} />
              ) : (
                <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                  {getInitials()}
                </AvatarFallback>
              )}
            </Avatar>
            <Button 
              variant="outline" 
              size="sm"
              className="absolute bottom-4 right-0 bg-background"
              onClick={() => {
                const element = document.getElementById('photo-upload');
                if (element) element.click();
              }}
            >
              <Camera className="h-4 w-4" />
            </Button>
            <input 
              id="photo-upload" 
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
                    window.location.reload();
                  }
                } catch (error) {
                  console.error('Error uploading profile picture:', error);
                }
              }}
            />
          </div>
          <h2 className="text-xl font-bold">{user?.fullName || user?.username}</h2>
          {user?.email && (
            <p className="text-sm text-muted-foreground">
              {user.email}
            </p>
          )}
        </div>

        <Tabs defaultValue="overview" className="mt-8">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview" data-testid="tab-overview">
              <User className="h-4 w-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="public-profile" data-testid="tab-public-profile">
              <Eye className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="friends" data-testid="tab-friends">
              <Users className="h-4 w-4 mr-2" />
              Friends
            </TabsTrigger>
            <TabsTrigger value="requests" data-testid="tab-requests">
              <Heart className="h-4 w-4 mr-2" />
              Requests
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="mt-4 space-y-4">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-favorites">
                <Heart className="h-6 w-6 mx-auto mb-2 text-red-500" />
                <p className="text-2xl font-bold">{mockFavorites.length}</p>
                <p className="text-xs text-muted-foreground">Favorites</p>
              </div>
              <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-orders">
                <ShoppingBag className="h-6 w-6 mx-auto mb-2 text-blue-500" />
                <p className="text-2xl font-bold">{mockOrders.length}</p>
                <p className="text-xs text-muted-foreground">Orders</p>
              </div>
              <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-challenges">
                <Trophy className="h-6 w-6 mx-auto mb-2 text-yellow-500" />
                <p className="text-2xl font-bold">{mockChallenges.length}</p>
                <p className="text-xs text-muted-foreground">Challenges</p>
              </div>
              <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-notifications">
                <Bell className="h-6 w-6 mx-auto mb-2 text-green-500" />
                <p className="text-2xl font-bold">{mockNotifications.length}</p>
                <p className="text-xs text-muted-foreground">Notifications</p>
              </div>
            </div>

            {/* Favorites Section with Wishlist Dropdown */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Heart className="h-4 w-4 text-red-500" />
                    Favorites
                  </h4>
                  <Badge variant="secondary">{mockFavorites.length}</Badge>
                </div>
                <div className="space-y-2">
                  {mockFavorites.map((fav) => (
                    <div key={fav.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg" data-testid={`favorite-item-${fav.id}`}>
                      <div>
                        <p className="font-medium text-sm">{fav.name}</p>
                        <p className="text-xs text-muted-foreground">{fav.category}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                        <span className="text-sm font-medium">{fav.rating}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Wishlist Dropdown */}
                <Collapsible open={showWishlist} onOpenChange={setShowWishlist}>
                  <CollapsibleTrigger asChild>
                    <Button variant="outline" className="w-full justify-between" data-testid="button-wishlist-toggle">
                      <div className="flex items-center gap-2">
                        <Star className="h-4 w-4" />
                        <span>Wishlist ({mockWishlist.length})</span>
                      </div>
                      <ChevronDown className={`h-4 w-4 transition-transform ${showWishlist ? 'rotate-180' : ''}`} />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-2 mt-2">
                    {mockWishlist.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid={`wishlist-item-${item.id}`}>
                        <div>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.category}</p>
                        </div>
                        <p className="text-sm font-medium text-primary">{item.price}</p>
                      </div>
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              </div>
            </Card>

            {/* Challenges Section */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-yellow-500" />
                    Challenges
                  </h4>
                  <Badge variant="secondary">{mockChallenges.length}</Badge>
                </div>
                <div className="space-y-2">
                  {mockChallenges.map((challenge) => (
                    <div key={challenge.id} className="p-3 bg-muted/50 rounded-lg" data-testid={`challenge-item-${challenge.id}`}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium text-sm">{challenge.name}</p>
                        <Badge variant={challenge.status === "Completed" ? "default" : "secondary"}>
                          {challenge.status}
                        </Badge>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div 
                          className="bg-primary h-2 rounded-full transition-all" 
                          style={{ width: `${challenge.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Orders Section with Progress Bars */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-blue-500" />
                    Recent Orders
                  </h4>
                  <Badge variant="secondary">{mockOrders.length}</Badge>
                </div>
                <div className="space-y-3">
                  {mockOrders.map((order) => (
                    <div key={order.id} className="p-3 bg-muted/50 rounded-lg space-y-2" data-testid={`order-item-${order.id}`}>
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-sm">{order.business}</p>
                        <Badge variant="outline" className="text-xs">{order.status}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{order.item}</p>
                      <Progress value={order.progress} className="h-2" />
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">{order.date}</p>
                        <p className="text-xs font-medium">{order.progress}%</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Upcoming Events & Bookings Section */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-purple-500" />
                    Upcoming Events & Bookings
                  </h4>
                  <Badge variant="secondary">{mockEvents.length + mockBookings.length}</Badge>
                </div>
                <div className="space-y-2">
                  {mockEvents.map((event) => (
                    <div key={event.id} className="p-3 bg-purple-500/10 rounded-lg" data-testid={`event-item-${event.id}`}>
                      <div className="flex items-start gap-2">
                        <Calendar className="h-4 w-4 text-purple-500 mt-0.5" />
                        <div className="flex-1">
                          <p className="font-medium text-sm">{event.name}</p>
                          <p className="text-xs text-muted-foreground">{event.date} • {event.location}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {mockBookings.map((booking) => (
                    <div key={booking.id} className="p-3 bg-blue-500/10 rounded-lg" data-testid={`booking-item-${booking.id}`}>
                      <div className="flex items-start gap-2">
                        <Clock className="h-4 w-4 text-blue-500 mt-0.5" />
                        <div className="flex-1">
                          <p className="font-medium text-sm">{booking.name}</p>
                          <p className="text-xs text-muted-foreground">{booking.date} • {booking.location}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Gifts Section */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Gift className="h-4 w-4 text-pink-500" />
                    Gifts
                  </h4>
                  <Badge variant="secondary">{mockGifts.length}</Badge>
                </div>
                <div className="space-y-2">
                  {mockGifts.map((gift) => (
                    <div key={gift.id} className="p-3 bg-pink-500/10 rounded-lg" data-testid={`gift-item-${gift.id}`}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <Gift className="h-4 w-4 text-pink-500" />
                          <p className="font-medium text-sm">From {gift.from}</p>
                        </div>
                        <p className="text-sm font-medium text-pink-500">{gift.value}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">{gift.item}</p>
                      <p className="text-xs text-muted-foreground mt-1">{gift.date}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Friend Requests Preview */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-orange-500" />
                    Friend Requests
                  </h4>
                  <Badge variant="secondary">{mockFriendRequests.length}</Badge>
                </div>
                <div className="space-y-2">
                  {mockFriendRequests.map((request) => (
                    <div key={request.id} className="p-3 bg-orange-500/10 rounded-lg" data-testid={`friend-request-item-${request.id}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="text-xs">
                              {request.fullName.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-sm">{request.fullName}</p>
                            <p className="text-xs text-muted-foreground">@{request.username}</p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">{request.time}</p>
                      </div>
                    </div>
                  ))}
                  <Button 
                    variant="outline" 
                    className="w-full mt-2" 
                    onClick={() => navigate('/profile')} 
                    data-testid="button-view-all-requests"
                  >
                    View All Requests
                  </Button>
                </div>
              </div>
            </Card>

            {/* Notifications Section */}
            <Card>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Bell className="h-4 w-4 text-green-500" />
                    Notifications
                  </h4>
                  <Badge variant="secondary">{mockNotifications.length}</Badge>
                </div>
                <div className="space-y-2">
                  {mockNotifications.map((notif) => (
                    <div key={notif.id} className="p-3 bg-muted/50 rounded-lg" data-testid={`notification-item-${notif.id}`}>
                      <p className="text-sm font-medium">{notif.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">{notif.time}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* Public Profile Tab */}
          <TabsContent value="public-profile" className="mt-4 space-y-4">
            {/* Business Account Profile - Loading State */}
            {user?.role === 'BUSINESS' && isBusinessLoading && (
              <Card>
                <CardHeader>
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-4 w-64 mt-2" />
                </CardHeader>
                <CardContent>
                  <div className="border rounded-lg p-6 bg-muted/30">
                    <div className="flex items-start gap-4">
                      <Skeleton className="h-20 w-20 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-6 w-48" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-full" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            {/* Business Account Profile */}
            {user?.role === 'BUSINESS' && !isBusinessLoading && business ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Your Business Profile</CardTitle>
                      <CardDescription>
                        This is how customers see your business on inBonaire
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => navigate(`/business/${business.id}`)}
                        data-testid="button-view-business-profile"
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        View Live
                      </Button>
                      <Button 
                        size="sm"
                        onClick={() => navigate(`/business/${business.id}`)}
                        data-testid="button-edit-business-profile"
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit Profile
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Business Preview Card */}
                  <div className="border rounded-lg p-6 bg-muted/30">
                    <div className="flex items-start gap-4">
                      <Avatar className="h-20 w-20">
                        <AvatarImage src={business.imageUrl || undefined} />
                        <AvatarFallback className="text-xl">{business.name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <h3 className="text-xl font-bold">{business.name}</h3>
                        <Badge variant="secondary" className="mt-1">{business.category}</Badge>
                        <p className="text-sm text-muted-foreground mt-2">
                          {business.description || "No description yet. Add one to tell customers about your business!"}
                        </p>
                        {business.address && (
                          <div className="flex items-center gap-1 mt-2 text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4" />
                            <span>{business.address}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Business Info */}
                    <div className="mt-4 grid grid-cols-2 gap-4">
                      {business.phone && (
                        <div className="text-sm">
                          <span className="font-medium">Phone:</span> {business.phone}
                        </div>
                      )}
                      {business.email && (
                        <div className="text-sm">
                          <span className="font-medium">Email:</span> {business.email}
                        </div>
                      )}
                    </div>

                    {/* Business Stats Preview */}
                    <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t">
                      <div className="text-center">
                        <p className="text-2xl font-bold text-primary">{business.rating?.toFixed(1) || '0.0'}</p>
                        <p className="text-xs text-muted-foreground">Rating</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-primary">{business.reviewCount || 0}</p>
                        <p className="text-xs text-muted-foreground">Reviews</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-primary">{business.featured ? 'Yes' : 'No'}</p>
                        <p className="text-xs text-muted-foreground">Featured</p>
                      </div>
                    </div>
                  </div>

                  {/* Tips for improving business profile */}
                  <div className="mt-4 p-4 bg-primary/5 rounded-lg border border-primary/20">
                    <h4 className="font-medium text-sm mb-2">Tips to improve your business profile</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {!business.description && <li>• Add a description to tell customers about your business</li>}
                      {!business.imageUrl && <li>• Upload a business logo or photo</li>}
                      {!business.phone && <li>• Add a phone number so customers can reach you</li>}
                      {!business.website && <li>• Add your website URL</li>}
                    </ul>
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-4 flex gap-2">
                    <Button 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => navigate(`/business/${business.id}`)}
                    >
                      Manage Menu & Services
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => navigate('/dashboard')}
                    >
                      View Dashboard
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : user?.role !== 'BUSINESS' ? (
              /* Consumer Account Profile */
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Your Public Profile</CardTitle>
                      <CardDescription>
                        This is how others see your profile on inBonaire
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => navigate(`/user/${user?.id}`)}
                        data-testid="button-view-public-profile"
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        View Live
                      </Button>
                      <Button 
                        size="sm"
                        onClick={() => setShowProfileEditor(true)}
                        data-testid="button-edit-profile"
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Profile Preview Card */}
                  <div className="border rounded-lg p-6 bg-muted/30">
                    <div className="flex items-start gap-4">
                      <Avatar className="h-20 w-20">
                        <AvatarImage src={user?.profileImageUrl || undefined} />
                        <AvatarFallback className="text-xl">{getInitials()}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <h3 className="text-xl font-bold">{user?.fullName || user?.username}</h3>
                        <p className="text-sm text-muted-foreground mb-2">@{user?.username}</p>
                        <p className="text-sm text-muted-foreground">
                          {user?.bio || "No bio yet. Add one to tell others about yourself!"}
                        </p>
                        {user?.location && (
                          <div className="flex items-center gap-1 mt-2 text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4" />
                            <span>{user.location}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Interests */}
                    <div className="mt-4">
                      <h4 className="text-sm font-medium mb-2">Interests</h4>
                      <div className="flex flex-wrap gap-2">
                        {(user as any)?.interests?.length > 0 ? (
                          ((user as any).interests as string[]).map((interest: string, index: number) => (
                            <Badge key={index} variant="secondary">{interest}</Badge>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground">No interests added yet</p>
                        )}
                      </div>
                    </div>

                    {/* Stats Preview */}
                    <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t">
                      <div className="text-center">
                        <p className="text-2xl font-bold text-primary">{mockFavorites.length}</p>
                        <p className="text-xs text-muted-foreground">Favorites</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-primary">12</p>
                        <p className="text-xs text-muted-foreground">Friends</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-primary">{mockChallenges.filter(c => c.progress === 100).length}</p>
                        <p className="text-xs text-muted-foreground">Badges</p>
                      </div>
                    </div>
                  </div>

                  {/* Tips for improving profile */}
                  <div className="mt-4 p-4 bg-primary/5 rounded-lg border border-primary/20">
                    <h4 className="font-medium text-sm mb-2">Tips to improve your profile</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {!user?.bio && <li>• Add a bio to tell others about yourself</li>}
                      {!(user as any)?.interests?.length && <li>• Add interests to connect with like-minded people</li>}
                      {!user?.profileImageUrl && <li>• Upload a profile picture</li>}
                      {!user?.location && <li>• Add your location</li>}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </TabsContent>

          {/* Friends Tab */}
          <TabsContent value="friends" className="mt-4">
            <FriendList />
            <div className="mt-4">
              <Button 
                onClick={() => setShowAddFriendDialog(true)} 
                className="w-full"
                data-testid="button-add-friend"
              >
                <Users className="h-4 w-4 mr-2" />
                Add Friends
              </Button>
            </div>
          </TabsContent>

          {/* Requests Tab */}
          <TabsContent value="requests" className="mt-4">
            <FriendRequests />
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="mt-4 space-y-4">
            <Card>
              <div className="p-4">
                <h3 className="text-lg font-semibold mb-4">Account Settings</h3>
                <div className="space-y-2">
                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => setShowInWallet(true)}
                    data-testid="button-inwallet"
                  >
                    <div className="flex items-center">
                      <Wallet className="h-5 w-5 mr-3 text-primary" />
                      <span>inWallet</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => navigate("/location-settings")}
                    data-testid="button-location"
                  >
                    <div className="flex items-center">
                      <MapPin className="h-5 w-5 mr-3 text-primary" />
                      <span>Location</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => navigate("/language-settings")}
                    data-testid="button-language"
                  >
                    <div className="flex items-center">
                      <Globe className="h-5 w-5 mr-3 text-primary" />
                      <span>Language</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => navigate("/notification-settings")}
                    data-testid="button-notifications"
                  >
                    <div className="flex items-center">
                      <Bell className="h-5 w-5 mr-3 text-primary" />
                      <span>Notifications</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>
                </div>
              </div>
            </Card>

            <Card>
              <div className="p-4">
                <h3 className="text-lg font-semibold mb-4">Help & Support</h3>
                <div className="space-y-2">
                  <Button
                    variant="ghost"
                    className="w-full justify-start h-12"
                    onClick={() => setShowFeedbackDialog(true)}
                    data-testid="button-send-feedback"
                  >
                    <Star className="h-5 w-5 mr-3 text-primary" />
                    <span>Send Feedback</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-start h-12"
                    onClick={() => setShowSupportDialog(true)}
                    data-testid="button-contact-support"
                  >
                    <Headphones className="h-5 w-5 mr-3 text-primary" />
                    <span>Contact Tech Support</span>
                  </Button>
                </div>
              </div>
            </Card>

            <div className="space-y-4">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="destructive" 
                    disabled={logoutMutation.isPending}
                    className="w-full h-12"
                    data-testid="button-logout"
                  >
                    <LogOut className="h-5 w-5 mr-2" />
                    {logoutMutation.isPending ? "Loading..." : "Logout"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirm Logout</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to log out? You'll need to sign in again to access your account.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={handleLogout}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Yes, Logout
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {/* Danger Zone - Delete Account */}
            <Card className="border-destructive/50">
              <div className="p-4">
                <h3 className="text-lg font-semibold mb-2 text-destructive">Danger Zone</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Once you delete your account, there is no going back. Please be certain.
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      className="w-full h-12 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
                      data-testid="button-delete-account"
                    >
                      <Trash2 className="h-5 w-5 mr-2" />
                      Delete Account
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-destructive">Delete Your Account?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete your account and remove all your data from our servers, including:
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li>Your profile and personal information</li>
                          <li>Order history and transactions</li>
                          <li>Saved favorites and preferences</li>
                          <li>inWallet balance and gift cards</li>
                        </ul>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={handleDeleteAccount}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Yes, Delete My Account
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* inWallet Modal */}
      {showInWallet && (
        <div className="fixed inset-0 z-50 bg-background">
          <div className="h-full overflow-auto">
            <div className="flex items-center justify-between p-4 border-b">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowInWallet(false)}
                className="flex items-center"
              >
                ← Back to Profile
              </Button>
            </div>
            <div className="p-4">
              <InWallet />
            </div>
          </div>
        </div>
      )}

      {/* Add Friend Dialog */}
      {showAddFriendDialog && (
        <AddFriendDialog 
          open={showAddFriendDialog} 
          onOpenChange={setShowAddFriendDialog} 
        />
      )}

      {/* Feedback Dialog */}
      <Dialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog}>
        <DialogContent data-testid="dialog-feedback">
          <DialogHeader>
            <DialogTitle>Send Feedback</DialogTitle>
            <DialogDescription>
              Help us improve inBonaire by sharing your thoughts and experiences.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Rate the App (1–5 stars)</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedbackRating(star)}
                    className="focus:outline-none"
                    data-testid={`star-rating-${star}`}
                  >
                    <Star
                      className={`h-8 w-8 transition-colors ${
                        star <= feedbackRating
                          ? 'fill-yellow-400 text-yellow-400'
                          : 'fill-muted text-muted-foreground'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Your Feedback</label>
              <Textarea
                placeholder="Tell us about your experience..."
                value={feedbackMessage}
                onChange={(e) => setFeedbackMessage(e.target.value)}
                maxLength={500}
                rows={5}
                data-testid="textarea-feedback"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {feedbackMessage.length}/500 characters
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowFeedbackDialog(false)}
              data-testid="button-cancel-feedback"
            >
              Cancel
            </Button>
            <Button
              onClick={() => feedbackMutation.mutate({ rating: feedbackRating, message: feedbackMessage })}
              disabled={!feedbackMessage.trim() || feedbackMutation.isPending}
              data-testid="button-submit-feedback"
            >
              {feedbackMutation.isPending ? "Sending..." : "Send Feedback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tech Support Dialog */}
      <Dialog open={showSupportDialog} onOpenChange={setShowSupportDialog}>
        <DialogContent data-testid="dialog-support">
          <DialogHeader>
            <DialogTitle>Contact Tech Support</DialogTitle>
            <DialogDescription>
              Describe your issue or question and we'll get back to you as soon as possible.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Your Message</label>
              <Textarea
                placeholder="Describe your issue or question..."
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                maxLength={500}
                rows={5}
                data-testid="textarea-support"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {supportMessage.length}/500 characters
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSupportDialog(false)}
              data-testid="button-cancel-support"
            >
              Cancel
            </Button>
            <Button
              onClick={() => supportMutation.mutate({ message: supportMessage })}
              disabled={!supportMessage.trim() || supportMutation.isPending}
              data-testid="button-submit-support"
            >
              {supportMutation.isPending ? "Sending..." : "Send Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Consumer Profile Editor */}
      {user && (
        <ConsumerProfileEditor
          isOpen={showProfileEditor}
          onClose={() => setShowProfileEditor(false)}
          userId={user.id}
          currentBio={user.bio || ''}
          currentLocation={user.location || ''}
          currentInterests={(user as any)?.interests || []}
        />
      )}
    </div>
  );
}