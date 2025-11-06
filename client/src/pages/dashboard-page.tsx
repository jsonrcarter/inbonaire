import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Bell,
  ShoppingCart,
  Calendar,
  MessageCircle,
  TrendingUp,
  Gift,
  Home,
  Heart,
  ChevronDown,
  ChevronRight,
  Mail,
  UserPlus,
  Settings,
  Users,
  Send,
  MapPin,
  Clock,
  Star,
  Check,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Friend {
  name: string;
  status: string;
  avatar: string;
  location: string;
  mutual: number;
}

export default function DashboardPage() {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [hasError, setHasError] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [detailType, setDetailType] = useState<'order' | 'challenge' | 'booking' | 'favorite' | 'notification' | 'friend' | null>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error('Dashboard error:', event.error);
      setHasError(true);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled promise rejection:', event.reason);
      event.preventDefault();
      setHasError(true);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  if (hasError) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Dashboard" />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold">Something went wrong</h2>
            <p className="text-muted-foreground">Please refresh the page to try again.</p>
            <Button onClick={() => window.location.reload()} data-testid="button-refresh">
              Refresh Page
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Dashboard" />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="space-y-6">
            <div className="space-y-4">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-96" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayUser = user || {
    fullName: "Demo User",
    username: "demo",
    email: "demo@inbonaire.com"
  };

  const showDemoPrompt = !user;

  const safeNavigate = (path: string) => {
    try {
      navigate(path);
    } catch (error) {
      console.error('Navigation error:', error);
      setHasError(true);
    }
  };

  const openDetailDialog = (item: any, type: 'order' | 'challenge' | 'booking' | 'favorite' | 'notification' | 'friend') => {
    setSelectedItem(item);
    setDetailType(type);
    setShowDetailDialog(true);
  };

  try {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader 
          title="Dashboard" 
          rightContent={
            <div className="relative">
              <Button variant="ghost" size="sm" className="p-0 h-8 w-8 rounded-full" data-testid="button-notifications-header">
                <Bell className="h-4 w-4" />
              </Button>
              <div className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full flex items-center justify-center">
                <span className="text-xs text-white font-medium">3</span>
              </div>
            </div>
          }
        />

        <div className="container mx-auto px-4 py-6 pb-20 max-w-7xl">
          <div className="mb-6">
            <h1 className="text-2xl font-bold mb-2">Welcome back, {displayUser.fullName || displayUser.username}!</h1>
            <p className="text-muted-foreground">
              {showDemoPrompt ? "Explore the demo dashboard below. " : ""}
              Here's your activity overview and recent updates.
            </p>
            {showDemoPrompt && (
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => safeNavigate('/demo-login')} data-testid="button-demo-login">
                  Quick Demo Login
                </Button>
                <Button size="sm" variant="outline" onClick={() => safeNavigate('/auth')} data-testid="button-create-account">
                  Create Account
                </Button>
              </div>
            )}
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
              <TabsTrigger value="messages" data-testid="tab-messages">Messages</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6 mt-6">
              {/* Collapsible Sections */}
              <div className="space-y-4">
                {/* Favorites Dropdown */}
                <Collapsible open={favoritesOpen} onOpenChange={setFavoritesOpen}>
                  <Card>
                    <CollapsibleTrigger className="w-full">
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 cursor-pointer hover:bg-muted/50 transition-colors" data-testid="section-favorites">
                        <div className="flex items-center gap-2">
                          <Heart className="h-5 w-5 text-orange-500" />
                          <CardTitle className="text-lg font-bold text-orange-600">Favorites</CardTitle>
                          <span className="text-sm text-muted-foreground">(8 items)</span>
                        </div>
                        {favoritesOpen ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="space-y-2">
                          {[
                            { name: "Ocean View Restaurant", emoji: "🍽️", info: "Seafood • 4.8★ • $$$", color: "bg-blue-500", category: "Restaurant", location: "Kralendijk Beach", description: "Experience fresh seafood with stunning ocean views. Our menu features locally caught fish prepared with island spices.", image: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=400", rating: 4.8 },
                            { name: "Island Wellness Spa", emoji: "🌺", info: "Spa • 4.9★ • $$", color: "bg-green-500", category: "Wellness", location: "Downtown Kralendijk", description: "Relax and rejuvenate with our tropical spa treatments using local ingredients and traditional techniques.", image: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=400", rating: 4.9 },
                            { name: "Art Gallery Bonaire", emoji: "🎨", info: "Culture • 4.7★ • Free", color: "bg-purple-500", category: "Culture", location: "Kaya Grandi", description: "Discover local and Caribbean art in our contemporary gallery space featuring rotating exhibitions.", image: "https://images.unsplash.com/photo-1577083552431-6e5fd01988ec?w=400", rating: 4.7 },
                            { name: "Island Cafe", emoji: "☕", info: "Coffee • 4.6★ • $", color: "bg-yellow-500", category: "Cafe", location: "Harbourside", description: "Locally roasted coffee and fresh pastries in a cozy waterfront setting.", image: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=400", rating: 4.6 },
                            { name: "Beach Villa Rentals", emoji: "🏖️", info: "Rental • 4.8★ • $$$", color: "bg-red-500", category: "Accommodation", location: "Sorobon Beach", description: "Luxury beachfront villas with private pools and panoramic ocean views.", image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?w=400", rating: 4.8 }
                          ].map((item, idx) => (
                            <div key={idx} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer" data-testid={`favorite-${idx}`} onClick={() => openDetailDialog(item, 'favorite')}>
                              <div className={`w-10 h-10 ${item.color} rounded-lg flex items-center justify-center text-white font-bold`}>{item.emoji}</div>
                              <div className="flex-1">
                                <p className="font-medium text-sm">{item.name}</p>
                                <p className="text-xs text-muted-foreground">{item.info}</p>
                              </div>
                              <Heart className="h-4 w-4 text-red-500 fill-current" />
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>

                {/* Notifications Dropdown */}
                <Collapsible open={notificationsOpen} onOpenChange={setNotificationsOpen}>
                  <Card>
                    <CollapsibleTrigger className="w-full">
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 cursor-pointer hover:bg-muted/50 transition-colors" data-testid="section-notifications">
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Bell className="h-5 w-5 text-blue-500" />
                            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full"></div>
                          </div>
                          <CardTitle className="text-lg font-bold text-blue-600">Notifications</CardTitle>
                          <span className="text-sm text-muted-foreground">(3 new)</span>
                        </div>
                        {notificationsOpen ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="space-y-2">
                          {[
                            { title: "Friend Request", desc: "Sarah Martinez sent you a friend request", time: "2 min ago", color: "blue", icon: UserPlus, fullDesc: "Sarah Martinez would like to connect with you on inBonaire. You have 5 mutual friends.", sender: "Sarah Martinez", image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400" },
                            { title: "Event Invitation", desc: "Beach Cleanup Festival - Tomorrow 9AM", time: "1 hour ago", color: "green", icon: Calendar, fullDesc: "Join us for the annual Beach Cleanup Festival tomorrow at 9AM. Help keep Bonaire beautiful while meeting fellow community members.", sender: "Bonaire Events", image: "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400" },
                            { title: "Gift Request", desc: "Alex wants to trade books with you", time: "3 hours ago", color: "orange", icon: Gift, fullDesc: "Alex Kumar wants to trade 'Caribbean History' for your 'Island Recipes' book.", sender: "Alex Kumar", image: "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400" }
                          ].map((notif, idx) => (
                            <div key={idx} className={`flex items-start space-x-3 p-3 rounded-lg bg-${notif.color}-50 border-l-4 border-${notif.color}-500 cursor-pointer hover:opacity-80`} data-testid={`notification-${idx}`} onClick={() => openDetailDialog(notif, 'notification')}>
                              <div className={`w-10 h-10 bg-${notif.color}-500 rounded-full flex items-center justify-center flex-shrink-0`}>
                                <notif.icon className="h-5 w-5 text-white" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm">{notif.title}</p>
                                <p className="text-xs text-muted-foreground truncate">{notif.desc}</p>
                                <p className={`text-xs text-${notif.color}-600`}>{notif.time}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>

                {/* Friends Dropdown */}
                <Collapsible open={friendsOpen} onOpenChange={setFriendsOpen}>
                  <Card>
                    <CollapsibleTrigger className="w-full">
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 cursor-pointer hover:bg-muted/50 transition-colors" data-testid="section-friends">
                        <div className="flex items-center gap-2">
                          <Users className="h-5 w-5 text-purple-500" />
                          <CardTitle className="text-lg font-bold text-purple-600">Friends</CardTitle>
                          <span className="text-sm text-muted-foreground">(12 friends)</span>
                        </div>
                        {friendsOpen ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="space-y-2">
                          {[
                            { name: "Sarah Martinez", status: "Online", mutual: 8, avatar: "SM", location: "Kralendijk", color: "bg-green-500", bio: "Marine biologist passionate about coral restoration. Love diving, yoga, and island life!", image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400", interests: ["Diving", "Conservation", "Yoga"] },
                            { name: "Alex Kumar", status: "Online", mutual: 5, avatar: "AK", location: "Rincon", color: "bg-blue-500", bio: "Local chef exploring Caribbean fusion cuisine. Always looking for fresh ingredients and new recipes!", image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400", interests: ["Cooking", "Food", "Culture"] },
                            { name: "Maria Santos", status: "Away", mutual: 12, avatar: "MS", location: "Kralendijk", color: "bg-yellow-500", bio: "Photographer capturing island beauty. Available for events, portraits, and underwater shoots.", image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400", interests: ["Photography", "Travel", "Art"] },
                            { name: "John Davis", status: "Offline", mutual: 3, avatar: "JD", location: "Bonaire", color: "bg-gray-400", bio: "Windsurfing instructor and ocean lover. Teaching for 15 years on beautiful Bonaire waters.", image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400", interests: ["Windsurfing", "Beach", "Sports"] },
                            { name: "Lisa Chen", status: "Online", mutual: 15, avatar: "LC", location: "Kralendijk", color: "bg-purple-500", bio: "Community organizer and event planner. Let's make Bonaire even more amazing together!", image: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=400", interests: ["Events", "Community", "Music"] }
                          ].map((friend, idx) => (
                            <div key={idx} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer" data-testid={`friend-${idx}`} onClick={() => openDetailDialog(friend, 'friend')}>
                              <div className={`w-10 h-10 ${friend.color} rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 relative`}>
                                {friend.avatar}
                                {friend.status === "Online" && (
                                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                                )}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="font-medium text-sm">{friend.name}</p>
                                  <span className={`text-xs ${friend.status === "Online" ? "text-green-600" : friend.status === "Away" ? "text-yellow-600" : "text-gray-400"}`}>
                                    • {friend.status}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground">{friend.location} • {friend.mutual} mutual friends</p>
                              </div>
                              <Button size="sm" variant="ghost" data-testid={`button-message-friend-${idx}`} onClick={(e) => { e.stopPropagation(); }}>
                                <Send className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>
              </div>

              {/* Orders Section - Always Open with 1x1 Tiles */}
              <Card>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-green-500" />
                    <CardTitle className="text-lg font-bold text-green-600">Orders</CardTitle>
                    <span className="text-sm text-muted-foreground">(2 active)</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                    {[
                      { name: "Ocean View", emoji: "🍽️", order: "#OV-1234", price: "$45.99", status: "Preparing", progress: 75, item: "Seafood Platter", color: "green", bg: "from-green-50 to-blue-50", image: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=400", description: "Fresh grilled fish with island vegetables and coconut rice", location: "Kralendijk Beach", estimatedTime: "15 minutes", items: ["Grilled Mahi-Mahi", "Coconut Rice", "Island Vegetables", "Tropical Salsa"] },
                      { name: "Island Cafe", emoji: "☕", order: "#IC-5678", price: "$12.50", status: "Confirmed", progress: 25, item: "Coffee & Pastry", color: "blue", bg: "from-yellow-50 to-orange-50", image: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=400", description: "Freshly roasted coffee with homemade pastry", location: "Harbourside", estimatedTime: "30 minutes", items: ["Espresso", "Chocolate Croissant"] }
                    ].map((order, idx) => (
                      <Card key={idx} className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer" data-testid={`order-tile-${idx}`} onClick={() => openDetailDialog(order, 'order')}>
                        <div className={`bg-gradient-to-r ${order.bg} p-2 flex flex-col`}>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold text-base flex-shrink-0">
                              {order.emoji}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-xs truncate">{order.name}</p>
                              <p className="text-[10px] text-muted-foreground">{order.order}</p>
                            </div>
                          </div>
                          <div className="mb-1.5">
                            <p className="text-base font-bold text-center">{order.price}</p>
                            <p className="text-[10px] text-center text-muted-foreground truncate">{order.item}</p>
                          </div>
                          <div className="space-y-0.5">
                            <Progress value={order.progress} className="h-1.5" data-testid={`order-progress-${idx}`} />
                            <p className={`text-[10px] text-${order.color}-600 font-medium text-center`}>{order.status} • {order.progress}%</p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Challenges Section - Always Open with 1x1 Tiles */}
              <Card>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-orange-500" />
                    <CardTitle className="text-lg font-bold text-orange-600">Challenges</CardTitle>
                    <span className="text-sm text-muted-foreground">(3 active)</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                    {[
                      { title: "30-Day Eco", emoji: "🌱", desc: "Reduce plastic use", day: "Day 12/30", progress: 40, points: "8 tasks", color: "green", bg: "from-green-400 to-emerald-600", image: "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=400", fullDesc: "Join our 30-day challenge to reduce plastic use in your daily life. Complete daily tasks to earn points and help make Bonaire more sustainable.", prize: "Eco-Friendly Gift Bundle", participants: 127, tasks: ["Use reusable bags", "Refuse plastic straws", "Bring your own container", "Share your progress"], organizer: "Bonaire Green Initiative" },
                      { title: "Local Business", emoji: "🏪", desc: "Visit 5 businesses", day: "3/5", progress: 60, points: "2 more to go", color: "blue", bg: "from-blue-400 to-purple-600", image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400", fullDesc: "Support local economy by visiting 5 different local businesses and making purchases. Get stamps for each visit!", prize: "$50 Shopping Voucher", participants: 89, tasks: ["Visit Ocean View", "Visit Island Cafe", "Visit Art Gallery", "2 more to complete"], organizer: "Bonaire Chamber of Commerce" },
                      { title: "Knowledge Quest", emoji: "📚", desc: "Learn Bonaire culture", day: "Completed", progress: 100, points: "500 points", color: "purple", bg: "from-purple-400 to-pink-600", image: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400", fullDesc: "Learn about Bonaire's rich history, culture, and traditions through interactive quizzes and guided tours.", prize: "Cultural Ambassador Badge", participants: 234, tasks: ["History quiz", "Museum visit", "Cultural event", "All completed!"], organizer: "Bonaire Heritage Foundation" }
                    ].map((challenge, idx) => (
                      <Card key={idx} className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer" data-testid={`challenge-tile-${idx}`} onClick={() => openDetailDialog(challenge, 'challenge')}>
                        <div className="bg-gradient-to-r from-orange-50 to-yellow-50 p-2 flex flex-col">
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <div className={`w-9 h-9 bg-gradient-to-br ${challenge.bg} rounded-lg flex items-center justify-center text-white font-bold text-lg flex-shrink-0`}>
                              {challenge.emoji}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-xs truncate">{challenge.title}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{challenge.desc}</p>
                            </div>
                          </div>
                          <div className="mb-1.5">
                            <p className={`text-xs text-${challenge.color}-600 font-medium text-center`}>{challenge.day}</p>
                          </div>
                          <div className="space-y-0.5">
                            <Progress value={challenge.progress} className="h-1.5" data-testid={`challenge-progress-${idx}`} />
                            <div className="flex justify-between items-center text-[10px]">
                              <span>{challenge.progress}%</span>
                              <span className={`text-${challenge.color}-600`}>{challenge.points}</span>
                            </div>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Bookings Section - Always Open with 1x1 Tiles */}
              <Card>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-emerald-500" />
                    <CardTitle className="text-lg font-bold text-emerald-600">Bookings</CardTitle>
                    <span className="text-sm text-muted-foreground">(4 upcoming)</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                    {[
                      { name: "Ocean View", emoji: "🍽️", type: "Table for 4", time: "Tonight 7:30 PM", status: "Confirmed", ref: "#R2401", color: "emerald", bg: "from-emerald-50 to-green-50", image: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=400", description: "Oceanfront table with sunset views", location: "Kralendijk Beach", notes: "Window seat requested, celebrating anniversary", progress: 100 },
                      { name: "Seaside Resort", emoji: "🏨", type: "Deluxe room", time: "Dec 23-25", status: "Check-in", ref: "3 nights • $360", color: "blue", bg: "from-blue-50 to-cyan-50", image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400", description: "Ocean view suite with balcony and kitchenette", location: "Sorobon Beach", notes: "Late check-in at 8PM, breakfast included", progress: 100 },
                      { name: "Car Rental", emoji: "🚗", type: "Compact SUV", time: "Dec 24 10 AM", status: "Pickup", ref: "Explorer Rentals", color: "orange", bg: "from-orange-50 to-yellow-50", image: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=400", description: "Toyota RAV4 or similar, full insurance included", location: "Airport Terminal", notes: "Driver license required, full tank policy", progress: 50 },
                      { name: "Dive Tour", emoji: "🏄", type: "Advanced cert", time: "Dec 20", status: "Completed", ref: "Review needed", color: "purple", bg: "from-purple-50 to-pink-50", image: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400", description: "Advanced diving certification course completed", location: "Reef Diving Center", notes: "Certificate issued, please leave a review", progress: 100 }
                    ].map((booking, idx) => (
                      <Card key={idx} className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer" data-testid={`booking-tile-${idx}`} onClick={() => openDetailDialog(booking, 'booking')}>
                        <div className={`bg-gradient-to-r ${booking.bg} p-2 flex flex-col`}>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <div className={`w-9 h-9 bg-gradient-to-br from-${booking.color}-400 to-${booking.color}-600 rounded-lg flex items-center justify-center text-white font-bold text-base flex-shrink-0`}>
                              {booking.emoji}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-xs truncate">{booking.name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{booking.type}</p>
                            </div>
                          </div>
                          <div className="mb-1.5">
                            <p className={`text-[10px] text-${booking.color}-600 font-medium text-center`}>{booking.status}</p>
                            <p className="text-xs text-center font-medium truncate">{booking.time}</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground text-center truncate">{booking.ref}</p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Simplified Messages Tab */}
            <TabsContent value="messages" className="space-y-4">
              <Card>
                <CardHeader className="pb-3 border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Messages</CardTitle>
                    <Button size="sm" data-testid="button-new-chat">
                      <MessageCircle className="h-4 w-4 mr-2" />
                      New Chat
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y">
                    {[
                      { name: "Ocean View Restaurant", avatar: "OV", msg: "Your order is ready for pickup!", time: "2 min", unread: true, color: "bg-blue-500" },
                      { name: "Sarah Martinez", avatar: "SM", msg: "Hey! Are you going to the beach cleanup tomorrow?", time: "1h", unread: false, color: "bg-green-500" },
                      { name: "Island Cafe", avatar: "IC", msg: "Your table reservation for tonight at 7PM is confirmed!", time: "3h", unread: false, color: "bg-purple-500" },
                      { name: "Alex Kumar", avatar: "AK", msg: "Thanks for the book recommendation!", time: "1d", unread: false, color: "bg-orange-500" },
                      { name: "Wellness Center", avatar: "WC", msg: "Reminder: Your spa appointment is scheduled", time: "2d", unread: false, color: "bg-red-500" }
                    ].map((conv, idx) => (
                      <div key={idx} className={cn("flex items-center gap-3 p-4 hover:bg-muted/50 cursor-pointer transition-colors", conv.unread && "bg-primary/5")} data-testid={`message-conversation-${idx}`}>
                        <div className={`w-12 h-12 ${conv.color} rounded-full flex items-center justify-center text-white text-sm font-medium flex-shrink-0`}>
                          {conv.avatar}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className="text-sm font-medium truncate">{conv.name}</p>
                            <p className="text-xs text-muted-foreground flex-shrink-0">{conv.time}</p>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{conv.msg}</p>
                        </div>
                        {conv.unread && (
                          <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"></div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Message Composition Area */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      OV
                    </div>
                    <div>
                      <p className="text-sm font-medium">Ocean View Restaurant</p>
                      <p className="text-xs text-muted-foreground">Online • Active now</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    <div className="flex gap-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                        OV
                      </div>
                      <div>
                        <div className="bg-muted rounded-lg p-3 max-w-sm">
                          <p className="text-sm">Your order is ready for pickup! Thank you for choosing Ocean View Restaurant.</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">2:45 PM</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-3 border-t">
                    <input
                      type="text"
                      placeholder="Type your message..."
                      className="flex-1 px-3 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                      data-testid="input-message"
                    />
                    <Button size="sm" data-testid="button-send-message">
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Large Detail Dialog - Similar to Community Challenges */}
        <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            {selectedItem && (
              <>
                <DialogHeader>
                  <DialogTitle className="text-xl font-bold">
                    {detailType === 'order' && selectedItem.name}
                    {detailType === 'challenge' && selectedItem.title}
                    {detailType === 'booking' && selectedItem.name}
                    {detailType === 'favorite' && selectedItem.name}
                    {detailType === 'notification' && selectedItem.title}
                    {detailType === 'friend' && selectedItem.name}
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-6">
                  {/* Large Image */}
                  <div className="relative h-48 rounded-lg overflow-hidden">
                    <img 
                      src={selectedItem.image} 
                      alt={selectedItem.name || selectedItem.title}
                      className="w-full h-full object-cover"
                    />
                    {detailType === 'order' && (
                      <div className="absolute top-3 left-3">
                        <Badge className="text-sm px-3 py-1">{selectedItem.status}</Badge>
                      </div>
                    )}
                    {detailType === 'challenge' && (
                      <div className="absolute top-3 left-3">
                        <Badge className="text-sm px-3 py-1">{selectedItem.day}</Badge>
                      </div>
                    )}
                    {detailType === 'booking' && (
                      <div className="absolute top-3 left-3">
                        <Badge className="text-sm px-3 py-1">{selectedItem.status}</Badge>
                      </div>
                    )}
                  </div>

                  {/* Progress Bar (for orders, challenges, bookings) */}
                  {selectedItem.progress !== undefined && (
                    <div className="space-y-2 p-4 bg-muted/50 rounded-lg border">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Progress</span>
                        <span className="font-bold">{selectedItem.progress}%</span>
                      </div>
                      <Progress value={selectedItem.progress} className="h-2" />
                      {detailType === 'order' && selectedItem.estimatedTime && (
                        <p className="text-xs text-muted-foreground">Estimated time: {selectedItem.estimatedTime}</p>
                      )}
                    </div>
                  )}

                  {/* Description */}
                  <div>
                    <h3 className="font-semibold mb-2">
                      {detailType === 'order' && 'Order Details'}
                      {detailType === 'challenge' && 'About This Challenge'}
                      {detailType === 'booking' && 'Booking Details'}
                      {detailType === 'favorite' && 'About'}
                      {detailType === 'notification' && 'Details'}
                      {detailType === 'friend' && 'Bio'}
                    </h3>
                    <p className="text-muted-foreground">
                      {selectedItem.description || selectedItem.fullDesc || selectedItem.bio}
                    </p>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-4">
                    {detailType === 'order' && (
                      <>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            Location
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.location}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Order Number</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.order}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Price</h4>
                          <p className="text-sm font-medium text-green-600">{selectedItem.price}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            Status
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.status}</p>
                        </div>
                      </>
                    )}
                    {detailType === 'challenge' && (
                      <>
                        <div>
                          <h4 className="font-medium text-sm">Participants</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.participants} joined</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Prize</h4>
                          <p className="text-sm font-medium text-green-600">{selectedItem.prize}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Organizer</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.organizer}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Progress</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.day}</p>
                        </div>
                      </>
                    )}
                    {detailType === 'booking' && (
                      <>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            Location
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.location}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            Time
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.time}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Booking Type</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.type}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Reference</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.ref}</p>
                        </div>
                      </>
                    )}
                    {detailType === 'favorite' && (
                      <>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            Location
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.location}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Category</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.category}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                            Rating
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.rating} / 5.0</p>
                        </div>
                      </>
                    )}
                    {detailType === 'notification' && (
                      <>
                        <div>
                          <h4 className="font-medium text-sm">From</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.sender}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            Time
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.time}</p>
                        </div>
                      </>
                    )}
                    {detailType === 'friend' && (
                      <>
                        <div>
                          <h4 className="font-medium text-sm flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            Location
                          </h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.location}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Status</h4>
                          <p className={`text-sm font-medium ${selectedItem.status === "Online" ? "text-green-600" : selectedItem.status === "Away" ? "text-yellow-600" : "text-gray-400"}`}>
                            {selectedItem.status}
                          </p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">Mutual Friends</h4>
                          <p className="text-sm text-muted-foreground">{selectedItem.mutual} friends</p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Additional Lists */}
                  {detailType === 'order' && selectedItem.items && (
                    <div>
                      <h3 className="font-semibold mb-2">Items</h3>
                      <ul className="space-y-1">
                        {selectedItem.items.map((item: string, index: number) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <Check className="h-4 w-4 text-green-600 mt-0.5" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {detailType === 'challenge' && selectedItem.tasks && (
                    <div>
                      <h3 className="font-semibold mb-2">Tasks</h3>
                      <ul className="space-y-1">
                        {selectedItem.tasks.map((task: string, index: number) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-primary mt-1 font-bold">•</span>
                            {task}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {detailType === 'booking' && selectedItem.notes && (
                    <div className="p-4 bg-muted/50 rounded-lg border">
                      <h4 className="font-medium text-sm mb-1">Notes</h4>
                      <p className="text-sm text-muted-foreground">{selectedItem.notes}</p>
                    </div>
                  )}

                  {detailType === 'friend' && selectedItem.interests && (
                    <div>
                      <h3 className="font-semibold mb-2">Interests</h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedItem.interests.map((interest: string, index: number) => (
                          <Badge key={index} variant="secondary">{interest}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex items-center gap-3 pt-4 border-t">
                    {detailType === 'order' && (
                      <>
                        <Button className="flex-1">
                          <MessageCircle className="h-4 w-4 mr-2" />
                          Contact Restaurant
                        </Button>
                        <Button variant="outline" className="flex-1">
                          Track Order
                        </Button>
                      </>
                    )}
                    {detailType === 'challenge' && (
                      <>
                        <Button className="flex-1">
                          <TrendingUp className="h-4 w-4 mr-2" />
                          View Progress
                        </Button>
                        <Button variant="outline" className="flex-1">
                          Share Challenge
                        </Button>
                      </>
                    )}
                    {detailType === 'booking' && (
                      <>
                        <Button className="flex-1">
                          <Calendar className="h-4 w-4 mr-2" />
                          Manage Booking
                        </Button>
                        <Button variant="outline" className="flex-1">
                          Contact Business
                        </Button>
                      </>
                    )}
                    {detailType === 'favorite' && (
                      <>
                        <Button className="flex-1">
                          View Business
                        </Button>
                        <Button variant="outline" className="flex-1">
                          <X className="h-4 w-4 mr-2" />
                          Remove
                        </Button>
                      </>
                    )}
                    {detailType === 'notification' && (
                      <>
                        <Button className="flex-1">
                          <Check className="h-4 w-4 mr-2" />
                          Accept
                        </Button>
                        <Button variant="outline" className="flex-1">
                          Dismiss
                        </Button>
                      </>
                    )}
                    {detailType === 'friend' && (
                      <>
                        <Button className="flex-1">
                          <MessageCircle className="h-4 w-4 mr-2" />
                          Message
                        </Button>
                        <Button variant="outline" className="flex-1">
                          View Profile
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  } catch (error) {
    console.error('Render error:', error);
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Dashboard" />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold">Something went wrong</h2>
            <p className="text-muted-foreground">Please refresh the page to try again.</p>
            <Button onClick={() => window.location.reload()} data-testid="button-refresh-error">
              Refresh Page
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
