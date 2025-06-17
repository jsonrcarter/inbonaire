import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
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
  Users,
  Mail,
  UserPlus,
  Settings,
  Heart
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

  // Error boundary effect
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error('Dashboard error:', event.error);
      setHasError(true);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled promise rejection:', event.reason);
      event.preventDefault(); // Prevent the default handling
      setHasError(true);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  // Show error state if there's an error
  if (hasError) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Dashboard" />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold">Something went wrong</h2>
            <p className="text-muted-foreground">Please refresh the page to try again.</p>
            <Button onClick={() => window.location.reload()}>
              Refresh Page
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Show loading state while authentication is being checked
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-96" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Use demo data when no user is authenticated
  const displayUser = user || {
    fullName: "Demo User",
    username: "demo",
    email: "demo@inbonaire.com"
  };

  const showDemoPrompt = !user;

  // Safe navigation wrapper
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
          <h1 className="text-2xl font-bold mb-2">Welcome back, {displayUser.fullName || displayUser.username}!</h1>
          <p className="text-muted-foreground">
            {showDemoPrompt ? "Explore the demo dashboard below. " : ""}
            Here's your activity overview and recent updates.
          </p>
          {showDemoPrompt && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => safeNavigate('/demo-login')}>
                Quick Demo Login
              </Button>
              <Button size="sm" variant="outline" onClick={() => safeNavigate('/auth')}>
                Create Account
              </Button>
            </div>
          )}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-primary">12</div>
                  <div className="text-sm text-muted-foreground">Total Orders</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-green-600">3</div>
                  <div className="text-sm text-muted-foreground">Active Reservations</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-blue-600">5</div>
                  <div className="text-sm text-muted-foreground">Upcoming Events</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-orange-600">8</div>
                  <div className="text-sm text-muted-foreground">Favorites</div>
                </CardContent>
              </Card>
            </div>

            {/* Activity Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              
              {/* Favorites Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-orange-600">Favorites</CardTitle>
                  <Heart className="h-5 w-5 text-orange-500" />
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-3">
                      <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                        <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center text-white font-bold">🍽️</div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Ocean View Restaurant</p>
                          <p className="text-xs text-muted-foreground">Seafood • 4.8★ • $$$</p>
                        </div>
                        <Heart className="h-4 w-4 text-red-500 fill-current" />
                      </div>
                      
                      <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                        <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center text-white font-bold">🌺</div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Island Wellness Spa</p>
                          <p className="text-xs text-muted-foreground">Spa • 4.9★ • $$</p>
                        </div>
                        <Heart className="h-4 w-4 text-red-500 fill-current" />
                      </div>
                      
                      <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                        <div className="w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center text-white font-bold">🎨</div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Art Gallery Bonaire</p>
                          <p className="text-xs text-muted-foreground">Culture • 4.7★ • Free</p>
                        </div>
                        <Heart className="h-4 w-4 text-red-500 fill-current" />
                      </div>
                      
                      <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                        <div className="w-12 h-12 bg-yellow-500 rounded-lg flex items-center justify-center text-white font-bold">☕</div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Island Cafe</p>
                          <p className="text-xs text-muted-foreground">Coffee • 4.6★ • $</p>
                        </div>
                        <Heart className="h-4 w-4 text-red-500 fill-current" />
                      </div>
                      
                      <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                        <div className="w-12 h-12 bg-red-500 rounded-lg flex items-center justify-center text-white font-bold">🏖️</div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Beach Villa Rentals</p>
                          <p className="text-xs text-muted-foreground">Rental • 4.8★ • $$$</p>
                        </div>
                        <Heart className="h-4 w-4 text-red-500 fill-current" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Notifications Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-blue-600">Notifications</CardTitle>
                  <div className="relative">
                    <Bell className="h-5 w-5 text-blue-500" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full"></div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-3">
                      <div className="flex items-start space-x-3 p-3 rounded-lg bg-blue-50 border-l-4 border-blue-500">
                        <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
                          <UserPlus className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Friend Request</p>
                          <p className="text-xs text-muted-foreground">Sarah Martinez sent you a friend request</p>
                          <p className="text-xs text-blue-600">2 min ago</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-3 p-3 rounded-lg bg-green-50 border-l-4 border-green-500">
                        <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center">
                          <Calendar className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Event Invitation</p>
                          <p className="text-xs text-muted-foreground">Beach Cleanup Festival - Tomorrow 9AM</p>
                          <p className="text-xs text-green-600">1 hour ago</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-3 p-3 rounded-lg bg-orange-50 border-l-4 border-orange-500">
                        <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center">
                          <Gift className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">Gift Request</p>
                          <p className="text-xs text-muted-foreground">Alex wants to trade books with you</p>
                          <p className="text-xs text-orange-600">3 hours ago</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Orders Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-green-600">Orders</CardTitle>
                  <ShoppingCart className="h-5 w-5 text-green-500" />
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-4">
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-green-50 to-blue-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center text-white font-bold">🍽️</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Ocean View Restaurant</p>
                            <p className="text-xs text-muted-foreground">Order #OV-1234</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-green-600">$45.99</p>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                          <div className="bg-green-500 h-2 rounded-full" style={{width: '75%'}}></div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-green-600 font-medium">Preparing • 15 min</span>
                          <span className="text-xs text-muted-foreground">Seafood Platter</span>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-yellow-50 to-orange-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-12 h-12 bg-yellow-500 rounded-lg flex items-center justify-center text-white font-bold">☕</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Island Cafe</p>
                            <p className="text-xs text-muted-foreground">Order #IC-5678</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-blue-600">$12.50</p>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                          <div className="bg-blue-500 h-2 rounded-full" style={{width: '25%'}}></div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-blue-600 font-medium">Confirmed • 5 min</span>
                          <span className="text-xs text-muted-foreground">Coffee & Pastry</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Requests & Invites Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-purple-600">Requests & Invites</CardTitle>
                  <div className="relative">
                    <Mail className="h-5 w-5 text-purple-500" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full flex items-center justify-center">
                      <span className="text-xs text-white font-bold">4</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-3">
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-purple-50 to-pink-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center text-white font-bold">🎉</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Beach Cleanup Festival</p>
                            <p className="text-xs text-muted-foreground">Event Invitation from Ocean Conservation</p>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-1 mb-2">
                          <div className="bg-purple-500 h-1 rounded-full" style={{width: '100%'}}></div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-purple-600 font-medium">Tomorrow 9AM</span>
                          <div className="flex space-x-1">
                            <Button size="sm" className="h-6 px-2 text-xs">Accept</Button>
                            <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Decline</Button>
                          </div>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-blue-50 to-cyan-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold">SM</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Gift Request</p>
                            <p className="text-xs text-muted-foreground">Sarah Martinez wants to trade books</p>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-1 mb-2">
                          <div className="bg-blue-500 h-1 rounded-full" style={{width: '75%'}}></div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-blue-600 font-medium">Pending Response</span>
                          <div className="flex space-x-1">
                            <Button size="sm" className="h-6 px-2 text-xs">Accept</Button>
                            <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Decline</Button>
                          </div>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-green-50 to-emerald-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center text-white font-bold">🍽️</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Dinner Invitation</p>
                            <p className="text-xs text-muted-foreground">Ocean View Restaurant group dinner</p>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-1 mb-2">
                          <div className="bg-green-500 h-1 rounded-full" style={{width: '50%'}}></div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-green-600 font-medium">Tonight 7PM</span>
                          <div className="flex space-x-1">
                            <Button size="sm" className="h-6 px-2 text-xs">Accept</Button>
                            <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Decline</Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Challenges Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-orange-600">Challenges</CardTitle>
                  <TrendingUp className="h-5 w-5 text-orange-500" />
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-4">
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-orange-50 to-yellow-50">
                        <div className="flex items-center space-x-3 mb-3">
                          <div className="w-16 h-16 bg-gradient-to-br from-green-400 to-emerald-600 rounded-lg flex items-center justify-center text-white font-bold text-2xl">🌱</div>
                          <div className="flex-1">
                            <p className="font-bold text-sm">30-Day Eco Challenge</p>
                            <p className="text-xs text-muted-foreground">Reduce plastic use and carbon footprint</p>
                            <p className="text-xs text-orange-600 font-medium">Day 12/30 • Active</p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span>Progress</span>
                            <span className="font-medium">40%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-green-500 h-2 rounded-full" style={{width: '40%'}}></div>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-green-600">8 tasks completed</span>
                            <Button size="sm" className="h-6 px-2 text-xs">Continue</Button>
                          </div>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-blue-50 to-purple-50">
                        <div className="flex items-center space-x-3 mb-3">
                          <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold text-2xl">🏪</div>
                          <div className="flex-1">
                            <p className="font-bold text-sm">Local Business Tour</p>
                            <p className="text-xs text-muted-foreground">Visit 5 unique local businesses</p>
                            <p className="text-xs text-blue-600 font-medium">3/5 • In Progress</p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span>Progress</span>
                            <span className="font-medium">60%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-blue-500 h-2 rounded-full" style={{width: '60%'}}></div>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-blue-600">2 more to go</span>
                            <Button size="sm" className="h-6 px-2 text-xs">View Map</Button>
                          </div>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-purple-50 to-pink-50">
                        <div className="flex items-center space-x-3 mb-3">
                          <div className="w-16 h-16 bg-gradient-to-br from-purple-400 to-pink-600 rounded-lg flex items-center justify-center text-white font-bold text-2xl">📚</div>
                          <div className="flex-1">
                            <p className="font-bold text-sm">Knowledge Quest</p>
                            <p className="text-xs text-muted-foreground">Learn about Bonaire culture</p>
                            <p className="text-xs text-purple-600 font-medium">✓ Completed</p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span>Progress</span>
                            <span className="font-medium">100%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-purple-500 h-2 rounded-full" style={{width: '100%'}}></div>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-purple-600">Reward earned: 500 points</span>
                            <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Certificate</Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Trading & Rentals Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-cyan-600">Trading & Rentals</CardTitle>
                  <div className="flex items-center space-x-1">
                    <Gift className="h-4 w-4 text-cyan-500" />
                    <Home className="h-4 w-4 text-cyan-500" />
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-3">
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-cyan-50 to-blue-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-blue-400 to-cyan-600 rounded-lg flex items-center justify-center text-white font-bold">🚲</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Bicycle Trade</p>
                            <p className="text-xs text-muted-foreground">Mountain bike for surfboard</p>
                            <p className="text-xs text-yellow-600 font-medium">Pending • Posted 2 days ago</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-cyan-600">3 interested users</span>
                          <Button size="sm" className="h-6 px-2 text-xs">View Offers</Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-green-50 to-emerald-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-green-400 to-emerald-600 rounded-lg flex items-center justify-center text-white font-bold">🏠</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Beach House Rental</p>
                            <p className="text-xs text-muted-foreground">Weekend getaway • 2 bedrooms</p>
                            <p className="text-xs text-green-600 font-medium">Available • $120/night</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-green-600">5 bookings this month</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Manage</Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-purple-50 to-pink-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-purple-400 to-pink-600 rounded-lg flex items-center justify-center text-white font-bold">📚</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Book Exchange</p>
                            <p className="text-xs text-muted-foreground">Travel guides collection</p>
                            <p className="text-xs text-purple-600 font-medium">✓ Completed trade</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-purple-600">Traded with Sarah M.</span>
                          <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Review</Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-orange-50 to-red-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-orange-400 to-red-600 rounded-lg flex items-center justify-center text-white font-bold">🏄</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Surfboard Rental</p>
                            <p className="text-xs text-muted-foreground">Professional equipment • Daily</p>
                            <p className="text-xs text-orange-600 font-medium">Booked • Dec 23-25</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-orange-600">$25/day • 3 days</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Contact</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Rentals Card */}
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => safeNavigate('/rentals')}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Rentals</CardTitle>
                  <Home className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">1</div>
                  <p className="text-xs text-muted-foreground">1 active booking</p>
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-muted-foreground">Beach Villa Weekend</span>
                      <span className="text-blue-600 font-medium">Dec 23-25</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-muted-foreground">$120/night</span>
                      <span className="text-green-600 font-medium">Confirmed</span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Button variant="outline" size="sm" className="w-full">
                      Find Rentals
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Bookings Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-emerald-600">Bookings</CardTitle>
                  <Calendar className="h-5 w-5 text-emerald-500" />
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-3">
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-emerald-50 to-green-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-emerald-400 to-green-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">🍽️</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Ocean View Restaurant</p>
                            <p className="text-xs text-muted-foreground">Table for 4 • Window seating</p>
                            <p className="text-xs text-emerald-600 font-medium">Confirmed • Tonight 7:30 PM</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-emerald-600">Reservation #R2401</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Modify</Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-blue-50 to-cyan-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-blue-400 to-cyan-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">🏨</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Seaside Resort</p>
                            <p className="text-xs text-muted-foreground">Deluxe room • Ocean view</p>
                            <p className="text-xs text-blue-600 font-medium">Check-in • Dec 23-25</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-blue-600">3 nights • $360 total</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Details</Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-orange-50 to-yellow-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-orange-400 to-yellow-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">🚗</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Car Rental</p>
                            <p className="text-xs text-muted-foreground">Compact SUV • Automatic</p>
                            <p className="text-xs text-orange-600 font-medium">Pickup • Dec 24 10 AM</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-orange-600">Island Explorer Rentals</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Contact</Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg p-3 bg-gradient-to-r from-purple-50 to-pink-50">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-14 h-14 bg-gradient-to-br from-purple-400 to-pink-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">🏄</div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Dive Tour</p>
                            <p className="text-xs text-muted-foreground">Advanced certification • Equipment included</p>
                            <p className="text-xs text-purple-600 font-medium">✓ Completed • Dec 20</p>
                          </div>
                          <div className="text-right">
                            <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-purple-600">Bonaire Diving Adventures</span>
                          <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Review</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Friends Card */}
              <Card className="h-96">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-bold text-pink-600">Friends</CardTitle>
                  <div className="relative">
                    <Users className="h-5 w-5 text-pink-500" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full flex items-center justify-center">
                      <span className="text-xs text-white font-bold">3</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-80 overflow-y-auto px-4">
                    <div className="space-y-3">
                      <div 
                        className="border rounded-lg p-3 bg-gradient-to-r from-pink-50 to-rose-50 cursor-pointer hover:bg-gradient-to-r hover:from-pink-100 hover:to-rose-100 transition-colors"
                        onClick={() => setSelectedFriend({ name: 'Sarah Martinez', status: 'online', avatar: 'SM', location: 'Kralendijk', mutual: 8 })}
                      >
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="relative">
                            <div className="w-12 h-12 bg-gradient-to-br from-pink-400 to-rose-600 rounded-full flex items-center justify-center text-white font-bold">SM</div>
                            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></div>
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Sarah Martinez</p>
                            <p className="text-xs text-muted-foreground">Online • Kralendijk</p>
                            <p className="text-xs text-pink-600 font-medium">8 mutual friends</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-pink-600">Active 2 min ago</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Message</Button>
                        </div>
                      </div>
                      
                      <div 
                        className="border rounded-lg p-3 bg-gradient-to-r from-blue-50 to-cyan-50 cursor-pointer hover:bg-gradient-to-r hover:from-blue-100 hover:to-cyan-100 transition-colors"
                        onClick={() => setSelectedFriend({ name: 'Alex Kumar', status: 'online', avatar: 'AK', location: 'Bonaire', mutual: 5 })}
                      >
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="relative">
                            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-cyan-600 rounded-full flex items-center justify-center text-white font-bold">AK</div>
                            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></div>
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Alex Kumar</p>
                            <p className="text-xs text-muted-foreground">Online • Bonaire</p>
                            <p className="text-xs text-blue-600 font-medium">5 mutual friends</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-blue-600">Active now</span>
                          <Button size="sm" className="h-6 px-2 text-xs">Message</Button>
                        </div>
                      </div>
                      
                      <div 
                        className="border rounded-lg p-3 bg-gradient-to-r from-purple-50 to-indigo-50 cursor-pointer hover:bg-gradient-to-r hover:from-purple-100 hover:to-indigo-100 transition-colors"
                        onClick={() => setSelectedFriend({ name: 'Mike Rodriguez', status: 'away', avatar: 'MR', location: 'Rincon', mutual: 12 })}
                      >
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="relative">
                            <div className="w-12 h-12 bg-gradient-to-br from-purple-400 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold">MR</div>
                            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-yellow-500 border-2 border-white rounded-full"></div>
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Mike Rodriguez</p>
                            <p className="text-xs text-muted-foreground">Away • Rincon</p>
                            <p className="text-xs text-purple-600 font-medium">12 mutual friends</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-purple-600">Last seen 1h ago</span>
                          <Button size="sm" variant="outline" className="h-6 px-2 text-xs">View Profile</Button>
                        </div>
                      </div>
                      
                      <div 
                        className="border rounded-lg p-3 bg-gradient-to-r from-green-50 to-emerald-50 cursor-pointer hover:bg-gradient-to-r hover:from-green-100 hover:to-emerald-100 transition-colors"
                        onClick={() => setSelectedFriend({ name: 'Emma Wilson', status: 'offline', avatar: 'EW', location: 'Antriol', mutual: 3 })}
                      >
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="relative">
                            <div className="w-12 h-12 bg-gradient-to-br from-green-400 to-emerald-600 rounded-full flex items-center justify-center text-white font-bold">EW</div>
                            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-gray-400 border-2 border-white rounded-full"></div>
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">Emma Wilson</p>
                            <p className="text-xs text-muted-foreground">Offline • Antriol</p>
                            <p className="text-xs text-green-600 font-medium">3 mutual friends</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-green-600">Last seen yesterday</span>
                          <Button size="sm" variant="outline" className="h-6 px-2 text-xs">Send Gift</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="messages" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[600px]">
              {/* Conversations List */}
              <Card className="lg:col-span-1">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Messages</CardTitle>
                    <Button size="sm" variant="outline">
                      New Chat
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="space-y-1 max-h-[500px] overflow-y-auto">
                    {/* Active conversation */}
                    <div className="flex items-start space-x-3 p-3 bg-primary/10 border-l-2 border-primary cursor-pointer">
                      <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        OV
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">Ocean View Restaurant</p>
                          <p className="text-xs text-muted-foreground">2 min</p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">Your order is ready for pickup!</p>
                        <div className="flex items-center mt-1">
                          <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                          <span className="text-xs text-blue-600">New message</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-3 hover:bg-muted/50 cursor-pointer transition-colors">
                      <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        SM
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">Sarah Martinez</p>
                          <p className="text-xs text-muted-foreground">1h</p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">Hey! Are you going to the beach cleanup tomorrow?</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-3 hover:bg-muted/50 cursor-pointer transition-colors">
                      <div className="w-10 h-10 bg-purple-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        IC
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">Island Cafe</p>
                          <p className="text-xs text-muted-foreground">3h</p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">Your table reservation for tonight at 7PM is confirmed!</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-3 hover:bg-muted/50 cursor-pointer transition-colors">
                      <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        AK
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">Alex Kumar</p>
                          <p className="text-xs text-muted-foreground">1d</p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">Thanks for the book recommendation!</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-3 hover:bg-muted/50 cursor-pointer transition-colors">
                      <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        WC
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">Wellness Center</p>
                          <p className="text-xs text-muted-foreground">2d</p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">Reminder: Your spa appointment is scheduled</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Chat Interface */}
              <Card className="lg:col-span-2">
                <CardHeader className="pb-3 border-b">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      OV
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">Ocean View Restaurant</p>
                      <p className="text-xs text-muted-foreground">Online • Last seen 2 minutes ago</p>
                    </div>
                    <div className="flex space-x-2">
                      <Button size="sm" variant="outline">
                        <Bell className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline">
                        <Settings className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="p-0">
                  {/* Messages Area */}
                  <div className="h-[400px] overflow-y-auto p-4 space-y-4">
                    {/* Received message */}
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                        OV
                      </div>
                      <div className="flex-1">
                        <div className="bg-muted rounded-lg p-3 max-w-xs">
                          <p className="text-sm">Hello! Thank you for your order. We're preparing your Seafood Platter now.</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">2:30 PM</p>
                      </div>
                    </div>
                    
                    {/* Sent message */}
                    <div className="flex items-start space-x-3 justify-end">
                      <div className="flex-1 flex justify-end">
                        <div className="bg-primary text-primary-foreground rounded-lg p-3 max-w-xs">
                          <p className="text-sm">Great! How long until it's ready?</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <p className="text-xs text-muted-foreground">2:31 PM</p>
                    </div>
                    
                    {/* Received message */}
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                        OV
                      </div>
                      <div className="flex-1">
                        <div className="bg-muted rounded-lg p-3 max-w-xs">
                          <p className="text-sm">Your order will be ready in about 15 minutes. We'll notify you when it's ready for pickup!</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">2:32 PM</p>
                      </div>
                    </div>
                    
                    {/* Latest message */}
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                        OV
                      </div>
                      <div className="flex-1">
                        <div className="bg-green-50 border border-green-200 rounded-lg p-3 max-w-xs">
                          <p className="text-sm font-medium text-green-800">🍽️ Your order is ready for pickup!</p>
                          <p className="text-sm text-green-700">Thank you for choosing Ocean View Restaurant. Please come to the counter to collect your Seafood Platter.</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">2:45 PM • Just now</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Message Input */}
                  <div className="border-t p-4">
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 relative">
                        <input
                          type="text"
                          placeholder="Type a message..."
                          className="w-full px-3 py-2 border border-input rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                      <Button size="sm">
                        <MessageCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Friend Details Dialog */}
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
              
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Button className="flex items-center space-x-2">
                    <MessageCircle className="h-4 w-4" />
                    <span>Message</span>
                  </Button>
                  <Button variant="outline" className="flex items-center space-x-2">
                    <UserPlus className="h-4 w-4" />
                    <span>View Profile</span>
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="outline" className="flex items-center space-x-2">
                    <Gift className="h-4 w-4" />
                    <span>Send Gift</span>
                  </Button>
                  <Button variant="outline" className="flex items-center space-x-2">
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </Button>
                </div>
              </div>
              
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground">
                  {selectedFriend.status === 'online' ? 'Active now' : 
                   selectedFriend.status === 'away' ? 'Last seen 1 hour ago' : 'Last seen yesterday'}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
  } catch (error) {
    console.error('Dashboard render error:', error);
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Dashboard" />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold">Dashboard Error</h2>
            <p className="text-muted-foreground">Unable to load dashboard. Please refresh the page.</p>
            <Button onClick={() => window.location.reload()}>
              Refresh Page
            </Button>
          </div>
        </div>
      </div>
    );
  }
}