import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { 
  MessageCircle, 
  Bell, 
  Heart, 
  Users, 
  Calendar, 
  Trophy, 
  ArrowRightLeft, 
  Home as HomeIcon, 
  BookOpen,
  Search,
  UserPlus,
  Check,
  X,
  Clock,
  Gift,
  MapPin,
  Package,
  Star,
  ChevronRight,
  Plus
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { format, isToday, isTomorrow } from "date-fns";

export default function DashboardPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");

  if (!user) {
    navigate("/auth");
    return null;
  }

  // Mock data for development - in production this would come from APIs
  const mockNotifications = [
    {
      id: 1,
      type: "gift_request",
      title: "Gift Request from Maria",
      description: "Maria wants to send you a $25 restaurant voucher",
      timestamp: new Date(),
      status: "pending",
      color: "purple"
    },
    {
      id: 2,
      type: "order_status",
      title: "Order Status Update",
      description: "Your order from Ocean View Restaurant is being prepared",
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      status: "preparing",
      color: "blue"
    },
    {
      id: 3,
      type: "pool_update",
      title: "Pool Order Update",
      description: "3 new people joined your group order",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      status: "info",
      color: "green"
    }
  ];

  const mockMessages = [
    {
      id: 1,
      name: "Ocean View Restaurant",
      lastMessage: "Your order will be ready in 15 minutes",
      timestamp: new Date(),
      unread: true,
      avatar: "🍽️"
    },
    {
      id: 2,
      name: "Maria Santos",
      lastMessage: "Thanks for the restaurant recommendation!",
      timestamp: new Date(Date.now() - 45 * 60 * 1000),
      unread: false,
      avatar: "👩"
    }
  ];

  const mockFavorites = [
    {
      id: 1,
      name: "Ocean View Restaurant",
      category: "Food",
      image: "/api/placeholder/80/80",
      rating: 4.8
    },
    {
      id: 2,
      name: "Bonaire Adventure Tours",
      category: "Services",
      image: "/api/placeholder/80/80",
      rating: 4.9
    }
  ];

  const mockEvents = [
    {
      id: 1,
      title: "Sunset Jazz Night",
      date: new Date(Date.now() + 24 * 60 * 60 * 1000),
      location: "Waterfront Plaza",
      time: "7:00 PM"
    },
    {
      id: 2,
      title: "Local Food Festival",
      date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      location: "Central Park",
      time: "11:00 AM"
    }
  ];

  const handleAcceptGift = async (giftId: number) => {
    // Gift acceptance logic
    console.log("Accepting gift:", giftId);
    // In production: validate funds, charge sender, update status
  };

  const handleDeclineGift = async (giftId: number) => {
    // Gift decline logic
    console.log("Declining gift:", giftId);
    // In production: send decline notification
  };

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return format(date, "MMM d");
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <div className="container mx-auto px-4 py-6">
        {/* Header Section */}
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="sm"
            className="p-0 h-16 w-16 rounded-full"
            onClick={() => navigate('/profile')}
          >
            <Avatar className="h-16 w-16">
              <AvatarImage src={user.profilePicture || undefined} alt={user.username} />
              <AvatarFallback className="text-lg">
                {user.username?.[0]?.toUpperCase() || 'U'}
              </AvatarFallback>
            </Avatar>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Welcome back, {user.username}!</h1>
            <p className="text-muted-foreground">Here's what's happening in your world</p>
          </div>
        </div>

        {/* Dashboard Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Chat Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5" />
                Messages
                {mockMessages.filter(m => m.unread).length > 0 && (
                  <Badge variant="destructive" className="ml-auto">
                    {mockMessages.filter(m => m.unread).length}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative mb-3">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search messages..." 
                  className="pl-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              {mockMessages.slice(0, 3).map((message) => (
                <div key={message.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent cursor-pointer">
                  <div className="relative">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-lg">
                      {message.avatar}
                    </div>
                    {message.unread && (
                      <div className="absolute -top-1 -right-1 h-3 w-3 bg-primary rounded-full"></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{message.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{message.lastMessage}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatTimeAgo(message.timestamp)}
                  </span>
                </div>
              ))}
              <Button variant="outline" className="w-full" size="sm">
                View All Messages
              </Button>
            </CardContent>
          </Card>

          {/* Notifications Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notifications
                {mockNotifications.length > 0 && (
                  <Badge variant="destructive" className="ml-auto">
                    {mockNotifications.length}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {mockNotifications.map((notification) => (
                <div 
                  key={notification.id} 
                  className={cn(
                    "p-3 rounded-lg border-l-4",
                    notification.color === "purple" && "border-l-purple-500 bg-purple-50 dark:bg-purple-950/20",
                    notification.color === "blue" && "border-l-blue-500 bg-blue-50 dark:bg-blue-950/20",
                    notification.color === "green" && "border-l-green-500 bg-green-50 dark:bg-green-950/20"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{notification.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">{notification.description}</p>
                      <span className="text-xs text-muted-foreground">
                        {formatTimeAgo(notification.timestamp)}
                      </span>
                    </div>
                    {notification.type === "gift_request" && (
                      <div className="flex gap-1 ml-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="h-7 w-7 p-0"
                          onClick={() => handleAcceptGift(notification.id)}
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="h-7 w-7 p-0"
                          onClick={() => handleDeclineGift(notification.id)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <Button variant="outline" className="w-full" size="sm">
                View All Notifications
              </Button>
            </CardContent>
          </Card>

          {/* Favorites Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Heart className="h-5 w-5" />
                Favorites
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Tabs defaultValue="all" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                  <TabsTrigger value="food" className="text-xs">Food</TabsTrigger>
                  <TabsTrigger value="services" className="text-xs">Services</TabsTrigger>
                </TabsList>
                <TabsContent value="all" className="space-y-2 mt-3">
                  {mockFavorites.map((favorite) => (
                    <div key={favorite.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent cursor-pointer">
                      <img 
                        src={favorite.image} 
                        alt={favorite.name}
                        className="h-12 w-12 rounded-lg object-cover"
                      />
                      <div className="flex-1">
                        <p className="font-medium text-sm">{favorite.name}</p>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">{favorite.category}</Badge>
                          <div className="flex items-center gap-1">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            <span className="text-xs">{favorite.rating}</span>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  ))}
                </TabsContent>
              </Tabs>
              <Button variant="outline" className="w-full" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add to Favorites
              </Button>
            </CardContent>
          </Card>

          {/* Events Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Upcoming Events
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {mockEvents.map((event) => (
                <div key={event.id} className="p-3 rounded-lg border hover:bg-accent cursor-pointer">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{event.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{event.location}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {isToday(event.date) ? "Today" : 
                           isTomorrow(event.date) ? "Tomorrow" : 
                           format(event.date, "MMM d")} at {event.time}
                        </span>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs">
                      Add to Calendar
                    </Button>
                  </div>
                </div>
              ))}
              <Button variant="outline" className="w-full" size="sm">
                View All Events
              </Button>
            </CardContent>
          </Card>

          {/* Invites Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Invites
                <Badge variant="secondary" className="ml-auto">2</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="received" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="received" className="text-xs">Received</TabsTrigger>
                  <TabsTrigger value="accepted" className="text-xs">Accepted</TabsTrigger>
                  <TabsTrigger value="sent" className="text-xs">Sent</TabsTrigger>
                </TabsList>
                <TabsContent value="received" className="space-y-2 mt-3">
                  <div className="p-3 rounded-lg border">
                    <p className="font-medium text-sm">Dinner at Ocean View</p>
                    <p className="text-xs text-muted-foreground">From: Maria Santos</p>
                    <div className="flex gap-2 mt-2">
                      <Button size="sm" className="h-7 px-3 text-xs">Join</Button>
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs">Decline</Button>
                      <Button size="sm" variant="ghost" className="h-7 px-3 text-xs">Chat</Button>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Challenges Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Challenges
                <Badge variant="secondary" className="ml-auto">1 Active</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-3 rounded-lg border">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-sm">Try 5 New Restaurants</p>
                  <Badge variant="outline" className="text-xs">3/5</Badge>
                </div>
                <div className="w-full bg-secondary rounded-full h-2 mb-2">
                  <div className="bg-primary h-2 rounded-full" style={{ width: '60%' }}></div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="h-7 px-3 text-xs">Complete</Button>
                  <Button size="sm" variant="ghost" className="h-7 px-3 text-xs">Forfeit</Button>
                </div>
              </div>
              <Button variant="outline" className="w-full" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Join New Challenge
              </Button>
            </CardContent>
          </Card>

          {/* Trading Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5" />
                Trading
                <Badge variant="secondary" className="ml-auto">2 Active</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-3 rounded-lg border">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="font-medium text-sm">iPhone 13 Case</p>
                    <p className="text-xs text-muted-foreground">Posted 2 days ago</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
                        Accepted
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="h-7 px-3 text-xs">
                      Mark Shipped
                    </Button>
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-lg border">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="font-medium text-sm">Diving Equipment</p>
                    <p className="text-xs text-muted-foreground">Posted 1 week ago</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs bg-yellow-50 text-yellow-700 border-yellow-200">
                        Pending
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
              <Button variant="outline" className="w-full" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Post New Trade
              </Button>
            </CardContent>
          </Card>

          {/* Rentals Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <HomeIcon className="h-5 w-5" />
                Rentals
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="listings" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="listings" className="text-xs">My Listings</TabsTrigger>
                  <TabsTrigger value="active" className="text-xs">Active</TabsTrigger>
                  <TabsTrigger value="requests" className="text-xs">Requests</TabsTrigger>
                </TabsList>
                <TabsContent value="listings" className="space-y-2 mt-3">
                  <div className="p-3 rounded-lg border">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">Beach Apartment</p>
                        <p className="text-xs text-muted-foreground">$120/night • Available</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                            Paid
                          </Badge>
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-xs">
                            Chat with Tenant
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="active" className="space-y-2 mt-3">
                  <div className="text-center py-4">
                    <p className="text-sm text-muted-foreground">No active rentals</p>
                  </div>
                </TabsContent>
                <TabsContent value="requests" className="space-y-2 mt-3">
                  <div className="p-3 rounded-lg border">
                    <p className="font-medium text-sm">Downtown Studio Request</p>
                    <p className="text-xs text-muted-foreground">From: John Doe • $80/night</p>
                    <div className="flex gap-2 mt-2">
                      <Button size="sm" className="h-7 px-3 text-xs">Accept</Button>
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs">Decline</Button>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Bookings Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Bookings
                <Badge variant="secondary" className="ml-auto">3</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-3 rounded-lg border">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="font-medium text-sm">Ocean View Restaurant</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Today at 7:30 PM</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Table for 4 people</p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="h-7 px-3 text-xs">
                      Modify
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-3 text-xs">
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-lg border">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="font-medium text-sm">Spa Wellness Center</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Tomorrow at 2:00 PM</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Massage therapy session</p>
                  </div>
                </div>
              </div>
              <Button variant="outline" className="w-full" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Make New Booking
              </Button>
            </CardContent>
          </Card>

          {/* Calendar Card */}
          <Card className="hover:shadow-lg transition-all duration-200 md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Calendar Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 mb-4">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div key={day} className="text-center text-xs font-medium text-muted-foreground p-2">
                    {day}
                  </div>
                ))}
                {Array.from({ length: 35 }, (_, i) => {
                  const day = i - 5; // Start from previous month
                  const isToday = day === 15;
                  const hasEvent = [17, 20, 23].includes(day);
                  const hasBooking = [15, 18].includes(day);
                  const hasChallenge = [19, 25].includes(day);
                  
                  return (
                    <div 
                      key={i} 
                      className={cn(
                        "relative p-2 text-center text-xs cursor-pointer rounded-md hover:bg-accent",
                        isToday && "bg-primary text-primary-foreground font-medium",
                        day < 1 || day > 30 ? "text-muted-foreground/50" : "text-foreground"
                      )}
                    >
                      {day > 0 && day <= 30 ? day : ''}
                      {hasEvent && (
                        <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-blue-500 rounded-full"></div>
                      )}
                      {hasBooking && (
                        <div className="absolute bottom-0 left-1/3 transform -translate-x-1/2 w-1 h-1 bg-green-500 rounded-full"></div>
                      )}
                      {hasChallenge && (
                        <div className="absolute bottom-0 right-1/3 transform translate-x-1/2 w-1 h-1 bg-orange-500 rounded-full"></div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span className="text-muted-foreground">Events</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-muted-foreground">Bookings</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                    <span className="text-muted-foreground">Challenges</span>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="h-7">
                  View Full Calendar
                </Button>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}