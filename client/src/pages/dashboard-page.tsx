import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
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
  Ticket
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TicketDetailsPopup } from "@/components/events/TicketDetailsPopup";
import { format } from "date-fns";

export default function DashboardPage() {
  const { user, isLoading, logoutMutation } = useAuth();
  const [, navigate] = useLocation();
  
  // Check URL parameters for initial tab
  const urlParams = new URLSearchParams(window.location.search);
  const initialTab = urlParams.get('tab') || 'dashboard';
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
  const [showWishlist, setShowWishlist] = useState(true); // Added state for wishlist visibility
  const [showChallenges, setShowChallenges] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  
  // Ticket details popup state
  const [showTicketDetails, setShowTicketDetails] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);

  // Fetch user's tickets
  const { data: tickets, isLoading: loadingTickets } = useQuery<any[]>({
    queryKey: ["/api/tickets/my"],
    enabled: !!user
  });

  // Mock data for demonstration
  const mockFavorites = [
    { name: "Ocean View Restaurant", category: "Restaurant", rating: 4.8 },
    { name: "Island Wellness Spa", category: "Spa", rating: 4.9 },
    { name: "Beach Villa Rentals", category: "Accommodation", rating: 4.8 }
  ];

  const mockReviews = [
    { business: "Ocean View Restaurant", rating: 5, comment: "Amazing seafood and great service!", date: "2 days ago" },
    { business: "Island Cafe", rating: 4, comment: "Great coffee and cozy atmosphere", date: "1 week ago" }
  ];

  const mockChallenges = [
    { name: "Island Explorer", status: "Completed", progress: 100 },
    { name: "Food Critic", status: "In Progress", progress: 65 },
    { name: "Event Enthusiast", status: "In Progress", progress: 40 }
  ];

  const mockEvents = [
    { name: "Beach Cleanup Festival", date: "Tomorrow 9AM", location: "Sorobon Beach" },
    { name: "Food & Music Festival", date: "Next Saturday", location: "Downtown Kralendijk" }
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

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <div className="container mx-auto px-4 py-6 pb-24 max-w-4xl">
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
            <TabsTrigger value="settings" data-testid="tab-account-settings">
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Settings</span>
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages">
              <MessageSquare className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Messages</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: User Public Profile */}
          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Your Public Profile</CardTitle>
                <CardDescription>
                  This is how other users see your profile
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Profile Header */}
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

                <Separator />

                {/* Favorites Section */}
                {showFavorites !== "private" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold flex items-center gap-2">
                        <Heart className="h-4 w-4 text-red-500" />
                        Favorites
                      </h4>
                      <Badge variant="secondary">{mockFavorites.length}</Badge>
                    </div>
                    <div className="grid gap-2">
                      {mockFavorites.map((fav, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg" data-testid={`favorite-item-${idx}`}>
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
                  </div>
                )}

                {/* Reviews Section */}
                {showReviews && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-blue-500" />
                          Reviews
                        </h4>
                        <Badge variant="secondary">{mockReviews.length}</Badge>
                      </div>
                      <div className="grid gap-3">
                        {mockReviews.map((review, idx) => (
                          <div key={idx} className="p-3 bg-muted/50 rounded-lg space-y-2" data-testid={`review-item-${idx}`}>
                            <div className="flex items-center justify-between">
                              <p className="font-medium text-sm">{review.business}</p>
                              <div className="flex items-center gap-1">
                                {[...Array(review.rating)].map((_, i) => (
                                  <Star key={i} className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                                ))}
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground">{review.comment}</p>
                            <p className="text-xs text-muted-foreground">{review.date}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Challenges Section */}
                {showChallenges && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Trophy className="h-4 w-4 text-yellow-500" />
                          Challenges
                        </h4>
                        <Badge variant="secondary">{mockChallenges.length}</Badge>
                      </div>
                      <div className="grid gap-2">
                        {mockChallenges.map((challenge, idx) => (
                          <div key={idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`challenge-item-${idx}`}>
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
                  </>
                )}

                {/* Events Section */}
                {showEvents && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-green-500" />
                          Upcoming Events
                        </h4>
                        <Badge variant="secondary">{mockEvents.length}</Badge>
                      </div>
                      <div className="grid gap-2">
                        {mockEvents.map((event, idx) => (
                          <div key={idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`event-item-${idx}`}>
                            <p className="font-medium text-sm">{event.name}</p>
                            <p className="text-xs text-muted-foreground">{event.date} • {event.location}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Birthday Section */}
                {showBirthday && user && (
                  <>
                    <Separator />
                    <div className="flex items-center gap-2 text-sm">
                      <Cake className="h-4 w-4 text-pink-500" />
                      <span className="text-muted-foreground">Birthday visible to friends</span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 2: Dashboard Overview */}
          <TabsContent value="dashboard" className="space-y-6">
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
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Dashboard Overview</CardTitle>
                    <CardDescription>
                      Your activity summary and quick access
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-favorites">
                        <Heart className="h-6 w-6 mx-auto mb-2 text-red-500" />
                        <p className="text-2xl font-bold">{mockFavorites.length}</p>
                        <p className="text-xs text-muted-foreground">Favorites</p>
                      </div>
                      <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-reviews">
                        <MessageSquare className="h-6 w-6 mx-auto mb-2 text-blue-500" />
                        <p className="text-2xl font-bold">{mockReviews.length}</p>
                        <p className="text-xs text-muted-foreground">Reviews</p>
                      </div>
                      <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-challenges">
                        <Trophy className="h-6 w-6 mx-auto mb-2 text-yellow-500" />
                        <p className="text-2xl font-bold">{mockChallenges.length}</p>
                        <p className="text-xs text-muted-foreground">Challenges</p>
                      </div>
                      <div className="p-4 bg-muted/50 rounded-lg text-center" data-testid="stat-events">
                        <Calendar className="h-6 w-6 mx-auto mb-2 text-green-500" />
                        <p className="text-2xl font-bold">{mockEvents.length}</p>
                        <p className="text-xs text-muted-foreground">Events</p>
                      </div>
                    </div>

                    <Separator />

                    {/* Quick Actions */}
                    <div className="space-y-3">
                      <h4 className="font-semibold">Quick Actions</h4>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <Button variant="outline" className="justify-start" onClick={() => navigate('/')} data-testid="button-browse-restaurants">
                          <Heart className="h-4 w-4 mr-2" />
                          Browse Restaurants
                        </Button>
                        <Button variant="outline" className="justify-start" onClick={() => navigate('/shopping')} data-testid="button-explore-shopping">
                          <Heart className="h-4 w-4 mr-2" />
                          Explore Shopping
                        </Button>
                        <Button variant="outline" className="justify-start" onClick={() => navigate('/events')} data-testid="button-view-events">
                          <Calendar className="h-4 w-4 mr-2" />
                          View Events
                        </Button>
                        <Button variant="outline" className="justify-start" onClick={() => navigate('/challenges')} data-testid="button-join-challenges">
                          <Trophy className="h-4 w-4 mr-2" />
                          Join Challenges
                        </Button>
                      </div>
                    </div>

                    {/* Events & Tickets Section */}
                    {(tickets && tickets.length > 0) && (
                      <>
                        <Separator />
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold flex items-center gap-2">
                              <Ticket className="h-4 w-4 text-purple-500" />
                              My Tickets
                            </h4>
                            <Badge variant="secondary">{tickets.length}</Badge>
                          </div>
                          
                          {loadingTickets ? (
                            <div className="text-center py-4 text-sm text-muted-foreground">
                              Loading tickets...
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                              {tickets.map((ticket: any, idx: number) => (
                                <button
                                  key={ticket.id}
                                  onClick={() => {
                                    setSelectedTicket(ticket);
                                    setShowTicketDetails(true);
                                  }}
                                  className="relative group overflow-hidden rounded-lg border bg-card hover:shadow-lg transition-all duration-200 cursor-pointer"
                                  data-testid={`ticket-card-${idx}`}
                                >
                                  {/* Event Image */}
                                  {ticket.event?.imageUrl ? (
                                    <div className="aspect-square overflow-hidden">
                                      <img 
                                        src={ticket.event.imageUrl}
                                        alt={ticket.event.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                      />
                                    </div>
                                  ) : (
                                    <div className="aspect-square bg-muted flex items-center justify-center">
                                      <Ticket className="h-8 w-8 text-muted-foreground" />
                                    </div>
                                  )}
                                  
                                  {/* Ticket Icon Badge */}
                                  <div className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full p-1.5 shadow-lg">
                                    <Ticket className="h-3 w-3" />
                                  </div>
                                  
                                  {/* Event Info */}
                                  <div className="p-2 space-y-1">
                                    <p className="font-medium text-xs line-clamp-1">
                                      {ticket.event?.title || 'Event'}
                                    </p>
                                    {ticket.event?.startDate && (
                                      <p className="text-xs text-muted-foreground">
                                        {format(new Date(ticket.event.startDate), "MMM d, yyyy")}
                                      </p>
                                    )}
                                    <Badge 
                                      variant={ticket.status === 'ACTIVE' ? 'default' : 'secondary'}
                                      className="text-xs"
                                    >
                                      {ticket.status}
                                    </Badge>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>

          {/* Tab 3: Personalize */}
          <TabsContent value="personalize" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Personalize Your Profile</CardTitle>
                <CardDescription>
                  Control what others see on your public profile
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Profile Photo Section */}
                <div className="space-y-3">
                  <Label>Profile Photo</Label>
                  <div className="flex items-center gap-4">
                    <Avatar className="h-20 w-20">
                      <AvatarImage src={user?.profilePicture || undefined} />
                      <AvatarFallback className="text-xl">
                        {user?.username?.[0]?.toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <Button variant="outline" size="sm" data-testid="button-change-photo">
                      Change Photo
                    </Button>
                  </div>
                </div>

                <Separator />

                {/* Display Name */}
                <div className="space-y-3">
                  <Label htmlFor="display-name">Account Display Name</Label>
                  <Input 
                    id="display-name" 
                    defaultValue={user?.fullName || user?.username || ''} 
                    placeholder="Enter your display name"
                    data-testid="input-display-name"
                  />
                </div>

                <Separator />

                {/* Account ID */}
                <div className="space-y-3">
                  <Label>Account ID Number</Label>
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="font-mono text-sm">#{user?.id || '000000'}</p>
                  </div>
                </div>

                <Separator />

                {/* Privacy Settings */}
                <div className="space-y-4">
                  <h4 className="font-semibold">Privacy Settings</h4>

                  {/* Favorites Display */}
                  <div className="space-y-2">
                    <Label>Display My Favorites</Label>
                    <div className="flex flex-col space-y-2">
                      <div className="flex items-center space-x-2">
                        <input
                          type="radio"
                          id="favorites-private"
                          name="favorites"
                          value="private"
                          checked={showFavorites === "private"}
                          onChange={(e) => setShowFavorites(e.target.value as any)}
                          data-testid="radio-favorites-private"
                        />
                        <Label htmlFor="favorites-private" className="font-normal cursor-pointer">
                          <EyeOff className="h-4 w-4 inline mr-2" />
                          Private (Only me)
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="radio"
                          id="favorites-friends"
                          name="favorites"
                          value="friends"
                          checked={showFavorites === "friends"}
                          onChange={(e) => setShowFavorites(e.target.value as any)}
                          data-testid="radio-favorites-friends"
                        />
                        <Label htmlFor="favorites-friends" className="font-normal cursor-pointer">
                          <User className="h-4 w-4 inline mr-2" />
                          Friends Only
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="radio"
                          id="favorites-public"
                          name="favorites"
                          value="public"
                          checked={showFavorites === "public"}
                          onChange={(e) => setShowFavorites(e.target.value as any)}
                          data-testid="radio-favorites-public"
                        />
                        <Label htmlFor="favorites-public" className="font-normal cursor-pointer">
                          <Globe className="h-4 w-4 inline mr-2" />
                          Public (Everyone)
                        </Label>
                      </div>
                    </div>
                  </div>

                  {/* Birthday Display */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Display My Birthday</Label>
                      <p className="text-sm text-muted-foreground">
                        Show birthday on friends' Birthday Reminders card
                      </p>
                    </div>
                    <Switch
                      checked={showBirthday}
                      onCheckedChange={setShowBirthday}
                      data-testid="switch-show-birthday"
                    />
                  </div>

                  {/* Reviews Display */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Display My Reviews</Label>
                      <p className="text-sm text-muted-foreground">
                        Show reviews and ratings on your public profile
                      </p>
                    </div>
                    <Switch
                      checked={showReviews}
                      onCheckedChange={setShowReviews}
                      data-testid="switch-show-reviews"
                    />
                  </div>

                  {/* Wishlist Display */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Show My Wishlist</Label>
                      <p className="text-sm text-muted-foreground">
                        Control the visibility of your wishlist to others
                      </p>
                    </div>
                    <Switch
                      checked={showWishlist}
                      onCheckedChange={setShowWishlist}
                      data-testid="switch-show-wishlist"
                    />
                  </div>

                  {/* Challenges Display */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Show Challenges</Label>
                      <p className="text-sm text-muted-foreground">
                        Display challenge participation and completion status
                      </p>
                    </div>
                    <Switch
                      checked={showChallenges}
                      onCheckedChange={setShowChallenges}
                      data-testid="switch-show-challenges"
                    />
                  </div>

                  {/* Events Display */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Show Events</Label>
                      <p className="text-sm text-muted-foreground">
                        Display upcoming events you're attending
                      </p>
                    </div>
                    <Switch
                      checked={showEvents}
                      onCheckedChange={setShowEvents}
                      data-testid="switch-show-events"
                    />
                  </div>
                </div>

                <div className="pt-4">
                  <Button className="w-full" data-testid="button-save-personalize">
                    Save Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 4: Messages */}
          <TabsContent value="messages" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Messages</CardTitle>
                <CardDescription>
                  Your conversations and chat history
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="font-medium mb-2">Messages Coming Soon</p>
                  <p className="text-sm">
                    Chat functionality will be available here to connect with businesses and friends.
                  </p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => navigate('/chat')}
                    data-testid="button-open-chat"
                  >
                    Go to Chat Page
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 5: Account Settings */}
          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Account Settings</CardTitle>
                <CardDescription>
                  Manage your account preferences and security
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Account Information */}
                <div className="space-y-4">
                  <h4 className="font-semibold">Account Information</h4>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="email">Email</Label>
                      <Input 
                        id="email" 
                        type="email" 
                        defaultValue={user?.email || ''} 
                        placeholder="your@email.com"
                        data-testid="input-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input 
                        id="phone" 
                        type="tel" 
                        defaultValue="" 
                        placeholder="+599 XXX XXXX"
                        data-testid="input-phone"
                      />
                    </div>
                    <div>
                      <Label htmlFor="location">Location</Label>
                      <Input 
                        id="location" 
                        defaultValue="Kralendijk, Bonaire" 
                        placeholder="Your location"
                        data-testid="input-location"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Password Section */}
                <div className="space-y-4">
                  <h4 className="font-semibold">Security</h4>
                  <Button variant="outline" className="w-full justify-start" data-testid="button-change-password">
                    <Settings className="h-4 w-4 mr-2" />
                    Change Password
                  </Button>
                </div>

                <Separator />

                {/* Preferences */}
                <div className="space-y-4">
                  <h4 className="font-semibold">Preferences</h4>
                  <div className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/settings/notifications')}
                      data-testid="button-notifications"
                    >
                      <Settings className="h-4 w-4 mr-2" />
                      Notification Settings
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/settings/language')}
                      data-testid="button-language"
                    >
                      <Globe className="h-4 w-4 mr-2" />
                      Language Settings
                    </Button>
                  </div>
                </div>

                <Separator />

                {/* Save Button */}
                <Button className="w-full" data-testid="button-save-settings">
                  Save Changes
                </Button>

                {/* Logout Button */}
                {user && (
                  <>
                    <Separator />
                    <Button 
                      variant="destructive" 
                      className="w-full" 
                      onClick={handleLogout}
                      data-testid="button-logout"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Logout
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Ticket Details Popup */}
      <TicketDetailsPopup
        open={showTicketDetails}
        onOpenChange={setShowTicketDetails}
        ticket={selectedTicket}
      />
    </div>
  );
}