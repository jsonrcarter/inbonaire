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
  Send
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
                            { name: "Ocean View Restaurant", emoji: "🍽️", info: "Seafood • 4.8★ • $$$", color: "bg-blue-500" },
                            { name: "Island Wellness Spa", emoji: "🌺", info: "Spa • 4.9★ • $$", color: "bg-green-500" },
                            { name: "Art Gallery Bonaire", emoji: "🎨", info: "Culture • 4.7★ • Free", color: "bg-purple-500" },
                            { name: "Island Cafe", emoji: "☕", info: "Coffee • 4.6★ • $", color: "bg-yellow-500" },
                            { name: "Beach Villa Rentals", emoji: "🏖️", info: "Rental • 4.8★ • $$$", color: "bg-red-500" }
                          ].map((item, idx) => (
                            <div key={idx} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer" data-testid={`favorite-${idx}`}>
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
                            { title: "Friend Request", desc: "Sarah Martinez sent you a friend request", time: "2 min ago", color: "blue", icon: UserPlus },
                            { title: "Event Invitation", desc: "Beach Cleanup Festival - Tomorrow 9AM", time: "1 hour ago", color: "green", icon: Calendar },
                            { title: "Gift Request", desc: "Alex wants to trade books with you", time: "3 hours ago", color: "orange", icon: Gift }
                          ].map((notif, idx) => (
                            <div key={idx} className={`flex items-start space-x-3 p-3 rounded-lg bg-${notif.color}-50 border-l-4 border-${notif.color}-500`} data-testid={`notification-${idx}`}>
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
                            { name: "Sarah Martinez", status: "Online", mutual: 8, avatar: "SM", location: "Kralendijk", color: "bg-green-500" },
                            { name: "Alex Kumar", status: "Online", mutual: 5, avatar: "AK", location: "Rincon", color: "bg-blue-500" },
                            { name: "Maria Santos", status: "Away", mutual: 12, avatar: "MS", location: "Kralendijk", color: "bg-yellow-500" },
                            { name: "John Davis", status: "Offline", mutual: 3, avatar: "JD", location: "Bonaire", color: "bg-gray-400" },
                            { name: "Lisa Chen", status: "Online", mutual: 15, avatar: "LC", location: "Kralendijk", color: "bg-purple-500" }
                          ].map((friend, idx) => (
                            <div key={idx} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer" data-testid={`friend-${idx}`}>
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
                              <Button size="sm" variant="ghost" data-testid={`button-message-friend-${idx}`}>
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
                      { name: "Ocean View", emoji: "🍽️", order: "#OV-1234", price: "$45.99", status: "Preparing", progress: 75, item: "Seafood Platter", color: "green", bg: "from-green-50 to-blue-50" },
                      { name: "Island Cafe", emoji: "☕", order: "#IC-5678", price: "$12.50", status: "Confirmed", progress: 25, item: "Coffee & Pastry", color: "blue", bg: "from-yellow-50 to-orange-50" }
                    ].map((order, idx) => (
                      <Card key={idx} className="overflow-hidden hover:shadow-lg transition-shadow" data-testid={`order-tile-${idx}`}>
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
                      { title: "30-Day Eco", emoji: "🌱", desc: "Reduce plastic use", day: "Day 12/30", progress: 40, points: "8 tasks", color: "green", bg: "from-green-400 to-emerald-600" },
                      { title: "Local Business", emoji: "🏪", desc: "Visit 5 businesses", day: "3/5", progress: 60, points: "2 more to go", color: "blue", bg: "from-blue-400 to-purple-600" },
                      { title: "Knowledge Quest", emoji: "📚", desc: "Learn Bonaire culture", day: "Completed", progress: 100, points: "500 points", color: "purple", bg: "from-purple-400 to-pink-600" }
                    ].map((challenge, idx) => (
                      <Card key={idx} className="overflow-hidden hover:shadow-lg transition-shadow" data-testid={`challenge-tile-${idx}`}>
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
                      { name: "Ocean View", emoji: "🍽️", type: "Table for 4", time: "Tonight 7:30 PM", status: "Confirmed", ref: "#R2401", color: "emerald", bg: "from-emerald-50 to-green-50" },
                      { name: "Seaside Resort", emoji: "🏨", type: "Deluxe room", time: "Dec 23-25", status: "Check-in", ref: "3 nights • $360", color: "blue", bg: "from-blue-50 to-cyan-50" },
                      { name: "Car Rental", emoji: "🚗", type: "Compact SUV", time: "Dec 24 10 AM", status: "Pickup", ref: "Explorer Rentals", color: "orange", bg: "from-orange-50 to-yellow-50" },
                      { name: "Dive Tour", emoji: "🏄", type: "Advanced cert", time: "Dec 20", status: "Completed", ref: "Review needed", color: "purple", bg: "from-purple-50 to-pink-50" }
                    ].map((booking, idx) => (
                      <Card key={idx} className="overflow-hidden hover:shadow-lg transition-shadow" data-testid={`booking-tile-${idx}`}>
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

        <Dialog open={!!selectedFriend} onOpenChange={() => setSelectedFriend(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Friend Details</DialogTitle>
            </DialogHeader>
            {selectedFriend && (
              <div className="space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    <div className="w-16 h-16 bg-gradient-to-br from-pink-400 to-rose-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                      {selectedFriend.avatar}
                    </div>
                    <div className={`absolute -bottom-1 -right-1 w-5 h-5 border-2 border-white rounded-full ${
                      selectedFriend.status === 'online' ? 'bg-green-500' : 
                      selectedFriend.status === 'away' ? 'bg-yellow-500' : 'bg-gray-400'
                    }`}></div>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">{selectedFriend.name}</h3>
                    <p className="text-sm text-muted-foreground capitalize">{selectedFriend.status} • {selectedFriend.location}</p>
                    <p className="text-sm text-pink-600">{selectedFriend.mutual} mutual friends</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button data-testid="button-message-friend">
                    <MessageCircle className="h-4 w-4 mr-2" />
                    Message
                  </Button>
                  <Button variant="outline" data-testid="button-view-profile">
                    <UserPlus className="h-4 w-4 mr-2" />
                    View Profile
                  </Button>
                </div>
              </div>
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
