import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLocation } from "wouter";
import { 
  ShoppingCart, 
  Calendar, 
  MapPin, 
  Clock, 
  Star, 
  TrendingUp, 
  Plus, 
  Trophy,
  BookOpen,
  ArrowRightLeft,
  Home as HomeIcon,
  Bell,
  ChefHat,
  Users,
  MessageSquare,
  Send,
  Search
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { format, isToday, isTomorrow } from "date-fns";

export default function DashboardPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");
  const [messageText, setMessageText] = useState("");

  // Dashboard data queries
  const { data: dashboardData, isLoading: dashboardLoading } = useQuery({
    queryKey: ['/api/dashboard/overview'],
    enabled: !!user
  });

  const { data: notifications, isLoading: notificationsLoading } = useQuery({
    queryKey: ['/api/notifications'],
    enabled: !!user
  });

  const { data: messages, isLoading: messagesLoading } = useQuery({
    queryKey: ['/api/messages'],
    enabled: !!user
  });

  const { data: tradingData } = useQuery({
    queryKey: ['/api/trading/items'],
    enabled: !!user
  });

  const { data: rentalsData } = useQuery({
    queryKey: ['/api/rentals/listings'],
    enabled: !!user
  });

  const { data: challengesData } = useQuery({
    queryKey: ['/api/challenges/active'],
    enabled: !!user
  });

  if (!user) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <AppHeader />
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-md text-center">
            <CardHeader>
              <CardTitle className="flex items-center justify-center gap-2">
                <Bell className="h-5 w-5" />
                Dashboard Access
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Please log in to access your personalized dashboard with orders, events, and activity overview.
              </p>
              <Button 
                onClick={() => navigate('/auth')} 
                className="w-full"
              >
                Log In to Continue
              </Button>
              <Button 
                variant="outline" 
                onClick={() => navigate('/')} 
                className="w-full"
              >
                Back to Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Fetch real data from APIs
  const { data: dashboardData, isLoading: dashboardLoading } = useQuery({
    queryKey: ['/api/dashboard/overview'],
    enabled: !!user
  });

  const { data: notifications, isLoading: notificationsLoading } = useQuery({
    queryKey: ['/api/notifications'],
    enabled: !!user
  });

  const { data: tradingItems, isLoading: tradingLoading } = useQuery({
    queryKey: ['/api/trading/items'],
    enabled: !!user
  });

  const { data: rentals, isLoading: rentalsLoading } = useQuery({
    queryKey: ['/api/rentals/listings'],
    enabled: !!user
  });

  const { data: bookings, isLoading: bookingsLoading } = useQuery({
    queryKey: ['/api/bookings'],
    enabled: !!user
  });

  const { data: challenges, isLoading: challengesLoading } = useQuery({
    queryKey: ['/api/challenges/active'],
    enabled: !!user
  });

  const { data: orders, isLoading: ordersLoading } = useQuery({
    queryKey: ['/api/orders'],
    enabled: !!user
  });

  const { data: messages, isLoading: messagesLoading } = useQuery({
    queryKey: ['/api/messages'],
    enabled: !!user
  });

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - new Date(date).getTime()) / (1000 * 60));
    
    if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}h ago`;
    } else {
      return `${Math.floor(diffInMinutes / 1440)}d ago`;
    }
  };

  const formatDateTime = (date: Date) => {
    const dateObj = new Date(date);
    if (isToday(dateObj)) {
      return `Today at ${format(dateObj, 'h:mm a')}`;
    } else if (isTomorrow(dateObj)) {
      return `Tomorrow at ${format(dateObj, 'h:mm a')}`;
    } else {
      return format(dateObj, 'MMM dd at h:mm a');
    }
  };

  // Count unread notifications
  const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader 
        title="Dashboard" 
        rightContent={
          <div className="relative">
            <Button variant="ghost" size="sm" className="p-0 h-8 w-8 rounded-full">
              <Bell className="h-4 w-4" />
            </Button>
            {unreadCount > 0 && (
              <div className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full flex items-center justify-center">
                <span className="text-xs text-white font-medium">{unreadCount}</span>
              </div>
            )}
          </div>
        }
      />
      
      <div className="p-4">
        {/* Welcome Section */}
        <div className="text-center space-y-2 mb-6">
          <h1 className="text-2xl font-bold">Welcome back, {user.fullName || user.username}!</h1>
          <p className="text-muted-foreground">Here's what's happening with your activities</p>
        </div>

        {/* Main Dashboard Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <HomeIcon className="h-4 w-4" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="messages" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Messages
              {messages && messages.filter((m: any) => !m.isRead).length > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 w-5 p-0 text-xs">
                  {messages.filter((m: any) => !m.isRead).length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-6">

        {/* Quick Stats */}
        {dashboardData && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-primary">{dashboardData.stats.totalOrders}</div>
                <div className="text-sm text-muted-foreground">Total Orders</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-green-600">{dashboardData.stats.activeReservations}</div>
                <div className="text-sm text-muted-foreground">Active Reservations</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-blue-600">{dashboardData.stats.upcomingEvents}</div>
                <div className="text-sm text-muted-foreground">Upcoming Events</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-orange-600">{dashboardData.stats.favoriteBusinesses}</div>
                <div className="text-sm text-muted-foreground">Favorites</div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Activity Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Orders Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Recent Orders
                <Badge variant="secondary" className="ml-auto">
                  {orders?.length || 0}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {ordersLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : orders && orders.length > 0 ? (
                orders.slice(0, 3).map((order: any) => (
                  <div key={order.id} className="p-3 rounded-lg border">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">Order #{order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {order.createdAt ? formatTimeAgo(order.createdAt) : 'Recently placed'}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className={cn(
                            "text-xs",
                            order.status === 'COMPLETED' && "bg-green-50 text-green-700 border-green-200",
                            order.status === 'PENDING' && "bg-yellow-50 text-yellow-700 border-yellow-200",
                            order.status === 'PREPARING' && "bg-blue-50 text-blue-700 border-blue-200"
                          )}>
                            {order.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground">${order.totalAmount}</span>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs">
                        Track
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">No orders yet</p>
                  <Button size="sm" variant="outline" className="mt-2" onClick={() => navigate('/food')}>
                    <ChefHat className="h-4 w-4 mr-2" />
                    Browse Restaurants
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Events Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Upcoming Events
                <Badge variant="secondary" className="ml-auto">
                  {dashboardData?.upcomingEvents?.length || 0}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {dashboardLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : dashboardData?.upcomingEvents && dashboardData.upcomingEvents.length > 0 ? (
                dashboardData.upcomingEvents.map((event: any) => (
                  <div key={event.id} className="p-3 rounded-lg border">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{event.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(event.startDate)}
                          </span>
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-2 mt-1">
                            <MapPin className="h-3 w-3 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">{event.location}</span>
                          </div>
                        )}
                      </div>
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs">
                        View
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">No upcoming events</p>
                  <Button size="sm" variant="outline" className="mt-2" onClick={() => navigate('/events')}>
                    <Calendar className="h-4 w-4 mr-2" />
                    Browse Events
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Challenges Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Challenges
                <Badge variant="secondary" className="ml-auto">
                  {challenges?.length || 0} Active
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {challengesLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : challenges && challenges.length > 0 ? (
                challenges.map((challenge: any) => (
                  <div key={challenge.id} className="p-3 rounded-lg border">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-sm">{challenge.title}</p>
                      <Badge variant="outline" className="text-xs">
                        {challenge.progress}/{challenge.total}
                      </Badge>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-2 mb-2">
                      <div 
                        className="bg-primary h-2 rounded-full" 
                        style={{ width: `${(challenge.progress / challenge.total) * 100}%` }}
                      ></div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs">Complete</Button>
                      <Button size="sm" variant="ghost" className="h-7 px-3 text-xs">Forfeit</Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">No active challenges</p>
                  <Button size="sm" variant="outline" className="mt-2" onClick={() => navigate('/challenges')}>
                    <Trophy className="h-4 w-4 mr-2" />
                    Join Challenge
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Trading Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5" />
                Trading
                <Badge variant="secondary" className="ml-auto">
                  {tradingItems?.length || 0} Active
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {tradingLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : tradingItems && tradingItems.length > 0 ? (
                tradingItems.map((item: any) => (
                  <div key={item.id} className="p-3 rounded-lg border">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          Posted {formatTimeAgo(item.createdAt)}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className={cn(
                            "text-xs",
                            item.status === 'ACCEPTED' && "bg-green-50 text-green-700 border-green-200",
                            item.status === 'PENDING' && "bg-yellow-50 text-yellow-700 border-yellow-200"
                          )}>
                            {item.status}
                          </Badge>
                        </div>
                      </div>
                      {item.status === 'ACCEPTED' && (
                        <Button size="sm" variant="outline" className="h-7 px-3 text-xs">
                          Mark Shipped
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">No active trades</p>
                </div>
              )}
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
              {rentalsLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : (
                <Tabs defaultValue="listings" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="listings" className="text-xs">My Listings</TabsTrigger>
                    <TabsTrigger value="active" className="text-xs">Active</TabsTrigger>
                    <TabsTrigger value="requests" className="text-xs">Requests</TabsTrigger>
                  </TabsList>
                  <TabsContent value="listings" className="space-y-2 mt-3">
                    {rentals?.listings && rentals.listings.length > 0 ? (
                      rentals.listings.map((listing: any) => (
                        <div key={listing.id} className="p-3 rounded-lg border">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium text-sm">{listing.title}</p>
                              <p className="text-xs text-muted-foreground">
                                ${listing.pricePerNight}/night • {listing.status}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                                  {listing.bookingStatus}
                                </Badge>
                                <Button size="sm" variant="outline" className="h-6 px-2 text-xs">
                                  View Details
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4">
                        <p className="text-sm text-muted-foreground">No listings</p>
                      </div>
                    )}
                  </TabsContent>
                  <TabsContent value="active" className="space-y-2 mt-3">
                    <div className="text-center py-4">
                      <p className="text-sm text-muted-foreground">No active rentals</p>
                    </div>
                  </TabsContent>
                  <TabsContent value="requests" className="space-y-2 mt-3">
                    {rentals?.requests && rentals.requests.length > 0 ? (
                      rentals.requests.map((request: any) => (
                        <div key={request.id} className="p-3 rounded-lg border">
                          <p className="font-medium text-sm">{request.title}</p>
                          <p className="text-xs text-muted-foreground">
                            From: {request.requesterName} • ${request.pricePerNight}/night
                          </p>
                          <div className="flex gap-2 mt-2">
                            <Button size="sm" className="h-7 px-3 text-xs">Accept</Button>
                            <Button size="sm" variant="outline" className="h-7 px-3 text-xs">Decline</Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4">
                        <p className="text-sm text-muted-foreground">No requests</p>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              )}
            </CardContent>
          </Card>

          {/* Bookings Card */}
          <Card className="hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Bookings
                <Badge variant="secondary" className="ml-auto">
                  {bookings?.length || 0}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {bookingsLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : bookings && bookings.length > 0 ? (
                bookings.map((booking: any) => (
                  <div key={booking.id} className="p-3 rounded-lg border">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{booking.businessName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(booking.dateTime)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {booking.type === 'restaurant' 
                            ? `Table for ${booking.partySize} people`
                            : booking.service
                          }
                        </p>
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
                ))
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">No bookings</p>
                </div>
              )}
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

          </TabsContent>

          <TabsContent value="messages" className="space-y-4 mt-6">
            {/* Messages Tab Content */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Messages
                  <Badge variant="secondary" className="ml-auto">
                    {messages?.length || 0} Total
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Message Search */}
                <div className="flex items-center gap-2 mb-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                      placeholder="Search conversations..." 
                      className="pl-10"
                    />
                  </div>
                  <Button size="sm" variant="outline">
                    <Users className="h-4 w-4 mr-2" />
                    New Chat
                  </Button>
                </div>

                {/* Messages List */}
                <ScrollArea className="h-96">
                  <div className="space-y-3">
                    {messagesLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                      </div>
                    ) : messages && messages.length > 0 ? (
                      messages.map((message: any) => (
                        <div key={message.id} className="p-4 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <Users className="h-5 w-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between">
                                <div>
                                  <p className="font-medium text-sm">{message.senderName || 'Business Contact'}</p>
                                  <p className="text-xs text-muted-foreground">{message.businessName || 'Support'}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-xs text-muted-foreground">
                                    {message.createdAt ? formatTimeAgo(message.createdAt) : 'Just now'}
                                  </p>
                                  {!message.isRead && (
                                    <div className="w-2 h-2 bg-blue-500 rounded-full ml-auto mt-1"></div>
                                  )}
                                </div>
                              </div>
                              <p className="text-sm text-muted-foreground mt-1 truncate">
                                {message.content || 'Click to view conversation'}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <Badge variant="outline" className="text-xs">
                                  {message.type || 'General'}
                                </Badge>
                                {message.priority === 'high' && (
                                  <Badge variant="destructive" className="text-xs">High Priority</Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8">
                        <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-sm text-muted-foreground mb-2">No messages yet</p>
                        <p className="text-xs text-muted-foreground mb-4">
                          Start conversations with businesses or get support messages here
                        </p>
                        <Button size="sm" variant="outline" onClick={() => navigate('/chat')}>
                          <MessageSquare className="h-4 w-4 mr-2" />
                          Start New Conversation
                        </Button>
                      </div>
                    )}
                  </div>
                </ScrollArea>

                {/* Quick Message Composer */}
                {messages && messages.length > 0 && (
                  <div className="mt-4 pt-4 border-t">
                    <div className="flex items-center gap-2">
                      <Input 
                        placeholder="Type a quick message..." 
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        className="flex-1"
                      />
                      <Button size="sm" disabled={!messageText.trim()}>
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
}