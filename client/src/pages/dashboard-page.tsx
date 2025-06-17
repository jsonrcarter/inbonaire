import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bell,
  ShoppingCart,
  Calendar,
  MessageCircle,
  TrendingUp,
  Gift,
  Home,
  Clock,
  Star,
  Users
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");

  // Show login prompt if no user is authenticated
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

  return (
    <div className="min-h-screen bg-background">
      <AppHeader 
        title="Dashboard" 
        rightContent={
          <div className="relative">
            <Button variant="ghost" size="sm" className="p-0 h-8 w-8 rounded-full">
              <Bell className="h-4 w-4" />
            </Button>
            <div className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full flex items-center justify-center">
              <span className="text-xs text-white font-medium">3</span>
            </div>
          </div>
        }
      />

      <div className="container mx-auto px-4 py-6 pb-20">
        {/* Welcome Message */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-2">Welcome back, {user.fullName || user.username}!</h1>
          <p className="text-muted-foreground">Here's your activity overview and recent updates.</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-primary">0</div>
                  <div className="text-sm text-muted-foreground">Total Orders</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-green-600">0</div>
                  <div className="text-sm text-muted-foreground">Active Reservations</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-blue-600">0</div>
                  <div className="text-sm text-muted-foreground">Upcoming Events</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-orange-600">0</div>
                  <div className="text-sm text-muted-foreground">Favorites</div>
                </CardContent>
              </Card>
            </div>

            {/* Activity Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Orders Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/orders')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Orders</CardTitle>
                  <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No recent orders</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      View All Orders
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Events Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/events')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Events</CardTitle>
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No upcoming events</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Browse Events
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Challenges Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/challenges')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Challenges</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No active challenges</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Join Challenges
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Trading Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/trading')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Trading</CardTitle>
                  <Gift className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No active trades</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Start Trading
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Rentals Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/rentals')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Rentals</CardTitle>
                  <Home className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No rental bookings</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Find Rentals
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Bookings Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/bookings')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Bookings</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No upcoming bookings</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Make Booking
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Friends Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/friends')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Friends</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">No friends added yet</p>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Find Friends
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="activity" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No recent activity to show</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Start exploring restaurants and events to see your activity here!
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="messages" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Messages</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <MessageCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No messages yet</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Messages from businesses and other users will appear here
                  </p>
                  <Button className="mt-4" onClick={() => navigate('/chat')}>
                    Start Chatting
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}