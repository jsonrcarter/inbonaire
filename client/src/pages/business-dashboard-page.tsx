
import * as React from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle, 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Store, 
  Settings, 
  Image,
  Clock, 
  Package,
  ShoppingCart,
  Megaphone,
  Calendar,
  Users,
  MapPin,
  Star,
  MessageSquare,
  Eye,
  Coins,
  FileText
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { BusinessUpload } from "@/components/business/business-upload";
import { ServiceDashboard } from "@/components/business/service-dashboard";
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";

interface BusinessCreditInfo {
  balance: string;
  creditType: string | null;
  expiresAt: string | null;
  hasCredit: boolean;
  isExpired?: boolean;
}

export default function BusinessDashboardPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading, error, hasBusinessAccount } = useBusinessAccount();
  const [activeTab, setActiveTab] = React.useState("overview");

  const { data: creditInfo } = useQuery<BusinessCreditInfo>({
    queryKey: ['/api/business/credits', business?.id],
    enabled: !!business?.id
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-12 bg-muted rounded"></div>
            <div className="h-32 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-6">
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            {error.message || "An error occurred while loading your business account."}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto py-6">
        <Alert>
          <AlertTitle>Authentication Required</AlertTitle>
          <AlertDescription>
            Please sign in to access your business dashboard.
            <Button 
              variant="link" 
              className="px-0 text-primary"
              onClick={() => navigate("/auth")}
            >
              Sign in now
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!hasBusinessAccount) {
    return (
      <div className="container mx-auto py-6">
        <Alert>
          <AlertTitle>No Business Account Found</AlertTitle>
          <AlertDescription>
            You don't have a business account yet. Create one to access the dashboard.
            <Button 
              variant="link" 
              className="px-0 text-primary"
              onClick={() => navigate("/business-setup")}
            >
              Create Business Account
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  // Check if this is a service business to render the appropriate dashboard
  const isServiceBusiness = business?.businessType === 'SERVICE';

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      {isServiceBusiness ? (
        <ServiceDashboard businessAccount={businessAccount} business={business} />
      ) : (
        <div className="container mx-auto py-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Store className="h-8 w-8" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">{business?.name || "Business Dashboard"}</h1>
                <p className="text-muted-foreground">Manage your business operations</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {businessAccount?.subscriptionTier || "Basic Plan"}
              </Badge>
            </div>
          </div>

          <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4 lg:grid-cols-8">
              <TabsTrigger value="overview" className="flex items-center gap-1">
                <Store className="h-4 w-4" />
                <span className="hidden sm:inline">Overview</span>
              </TabsTrigger>
              <TabsTrigger value="profile" className="flex items-center gap-1">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Profile</span>
              </TabsTrigger>
              <TabsTrigger value="menu" className="flex items-center gap-1">
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Menu</span>
              </TabsTrigger>
              <TabsTrigger value="orders" className="flex items-center gap-1">
                <ShoppingCart className="h-4 w-4" />
                <span className="hidden sm:inline">Orders</span>
              </TabsTrigger>
              <TabsTrigger value="advertising" className="flex items-center gap-1">
                <Megaphone className="h-4 w-4" />
                <span className="hidden sm:inline">Advertising</span>
              </TabsTrigger>
              <TabsTrigger value="challenges" className="flex items-center gap-1">
                <Star className="h-4 w-4" />
                <span className="hidden sm:inline">Challenges</span>
              </TabsTrigger>
              <TabsTrigger value="bookings" className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Bookings</span>
              </TabsTrigger>
              <TabsTrigger value="inventory" className="flex items-center gap-1">
                <Package className="h-4 w-4" />
                <span className="hidden sm:inline">Inventory</span>
              </TabsTrigger>
            </TabsList>

            {/* OVERVIEW TAB */}
            <TabsContent value="overview" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Business Overview</CardTitle>
                  <CardDescription>Quick stats and recent activity</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-3">
                    <Card className="border-slate-200 bg-slate-50/50">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-slate-600 font-medium">Monthly Revenue</p>
                            <p className="text-2xl font-bold text-slate-800">$1,250.00</p>
                            <p className="text-xs text-slate-500 mt-1">+12% from last month</p>
                          </div>
                          <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center">
                            <span className="text-slate-600 text-xl">💰</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-slate-50/50">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-slate-600 font-medium">Total Orders</p>
                            <p className="text-2xl font-bold text-slate-800">42</p>
                            <p className="text-xs text-slate-500 mt-1">+8 this week</p>
                          </div>
                          <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center">
                            <span className="text-slate-600 text-xl">📋</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-slate-50/50">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-slate-600 font-medium">Active Customers</p>
                            <p className="text-2xl font-bold text-slate-800">124</p>
                            <p className="text-xs text-slate-500 mt-1">+15 new this month</p>
                          </div>
                          <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center">
                            <span className="text-slate-600 text-xl">👥</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {creditInfo && (
                    <Card className="mt-4 border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
                              <Coins className="h-6 w-6 text-emerald-600" />
                            </div>
                            <div>
                              <p className="text-sm text-emerald-700 font-medium">
                                {creditInfo.creditType === 'AD_ONLY' ? 'Advertisement Credit' : 'Business Credit'}
                              </p>
                              <p className="text-3xl font-bold text-emerald-800">
                                ${creditInfo.balance}
                              </p>
                            </div>
                          </div>
                          <Badge variant={creditInfo.hasCredit ? "default" : "secondary"}>
                            {creditInfo.hasCredit ? 'Active' : 'No Credit'}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </CardContent>
              </Card>

              <Card className="border-blue-200 bg-blue-50/50">
                <CardHeader>
                  <CardTitle className="text-blue-800 flex items-center gap-2">
                    <Store className="h-5 w-5" />
                    Advanced Business Management
                  </CardTitle>
                  <CardDescription className="text-blue-700">
                    Access advanced features through inBonaire Teams
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-blue-700">
                  <p className="mb-3">
                    For comprehensive business management, use the <strong>inBonaire Teams</strong> companion app to access:
                  </p>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2">
                      <span className="text-blue-600 mt-1">•</span>
                      <span><strong>Inventory Management</strong> - Track stock levels, manage products</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-blue-600 mt-1">•</span>
                      <span><strong>Analytics Dashboard</strong> - Detailed insights and performance metrics</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-blue-600 mt-1">•</span>
                      <span><strong>Customer Relationship Program</strong> - Loyalty programs</span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>

            {/* PROFILE & BRANDING TAB */}
            <TabsContent value="profile" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Profile & Branding</CardTitle>
                  <CardDescription>Manage your business identity and contact information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <Image className="h-6 w-6" />
                      Profile Photo & Logo
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <Image className="h-6 w-6" />
                      Cover/Banner Image
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <FileText className="h-6 w-6" />
                      Business Description
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <MapPin className="h-6 w-6" />
                      Location & Address
                    </Button>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Contact Information</h3>
                    <div className="space-y-2">
                      <p><strong>Email:</strong> {business?.email || "Not set"}</p>
                      <p><strong>Phone:</strong> {business?.phone || "Not set"}</p>
                      <p><strong>Website:</strong> {business?.website || "Not set"}</p>
                      <p><strong>Address:</strong> {business?.address || "Not set"}</p>
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Business Hours</h3>
                    <Button variant="outline" className="w-full">
                      <Clock className="h-4 w-4 mr-2" />
                      Configure Opening Hours
                    </Button>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Photo Gallery</h3>
                    <Button variant="outline" className="w-full">
                      <Image className="h-4 w-4 mr-2" />
                      Manage Business Photos
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* MENU MANAGEMENT TAB */}
            <TabsContent value="menu">
              <MenuItemsTabContent businessAccount={businessAccount} />
            </TabsContent>

            {/* ORDERS TAB */}
            <TabsContent value="orders" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Order Management</CardTitle>
                  <CardDescription>Configure service options and manage orders</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-3 gap-4">
                    <Card className="border">
                      <CardContent className="p-4">
                        <h4 className="font-semibold mb-2">Dine-In</h4>
                        <p className="text-sm text-muted-foreground mb-3">Table service orders</p>
                        <Button variant="outline" size="sm" className="w-full">Configure</Button>
                      </CardContent>
                    </Card>
                    <Card className="border">
                      <CardContent className="p-4">
                        <h4 className="font-semibold mb-2">Pickup</h4>
                        <p className="text-sm text-muted-foreground mb-3">Customer pickup orders</p>
                        <Button variant="outline" size="sm" className="w-full">Configure</Button>
                      </CardContent>
                    </Card>
                    <Card className="border">
                      <CardContent className="p-4">
                        <h4 className="font-semibold mb-2">Delivery</h4>
                        <p className="text-sm text-muted-foreground mb-3">Delivery service setup</p>
                        <Button variant="outline" size="sm" className="w-full">Configure</Button>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Recent Orders</h3>
                    <div className="text-center py-8 text-muted-foreground">
                      <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No recent orders</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ADVERTISING TAB */}
            <TabsContent value="advertising" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Advertising & Promotions</CardTitle>
                  <CardDescription>Promote your business with deals and advertisements</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Card className="border border-orange-200 bg-orange-50/50">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Megaphone className="h-5 w-5 text-orange-600" />
                          <h4 className="font-semibold">Banner Ads</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          Slideshow banner advertisements - $40/month
                        </p>
                        <Button variant="outline" size="sm" className="w-full">Create Banner Ad</Button>
                      </CardContent>
                    </Card>

                    <Card className="border border-green-200 bg-green-50/50">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Star className="h-5 w-5 text-green-600" />
                          <h4 className="font-semibold">Deal of the Week</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          Featured weekly promotion - $15/week
                        </p>
                        <Button variant="outline" size="sm" className="w-full">Create Deal</Button>
                      </CardContent>
                    </Card>

                    <Card className="border border-purple-200 bg-purple-50/50">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Clock className="h-5 w-5 text-purple-600" />
                          <h4 className="font-semibold">Happy Hour</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          Time-based special offers
                        </p>
                        <Button variant="outline" size="sm" className="w-full">Set Happy Hour</Button>
                      </CardContent>
                    </Card>

                    <Card className="border border-blue-200 bg-blue-50/50">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText className="h-5 w-5 text-blue-600" />
                          <h4 className="font-semibold">Featured Posts</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          Daily/weekly/monthly specials
                        </p>
                        <Button variant="outline" size="sm" className="w-full">Create Post</Button>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Active Promotions</h3>
                    <div className="text-center py-8 text-muted-foreground">
                      <Megaphone className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No active promotions</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* CHALLENGES TAB */}
            <TabsContent value="challenges" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Community Challenges</CardTitle>
                  <CardDescription>Engage customers with interactive challenges</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <Star className="h-6 w-6" />
                      Photo Contest
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <MapPin className="h-6 w-6" />
                      Check-In Challenge
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <ShoppingCart className="h-6 w-6" />
                      Purchase Goal
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <MessageSquare className="h-6 w-6" />
                      Trivia Challenge
                    </Button>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Active Challenges</h3>
                    <div className="text-center py-8 text-muted-foreground">
                      <Star className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No active challenges</p>
                      <Button variant="outline" size="sm" className="mt-4">Create Challenge</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* BOOKINGS TAB */}
            <TabsContent value="bookings" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Booking & Reservations</CardTitle>
                  <CardDescription>Manage table bookings and reservations</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <Users className="h-6 w-6" />
                      Table Management
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <Clock className="h-6 w-6" />
                      Availability Settings
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <Calendar className="h-6 w-6" />
                      Booking Calendar
                    </Button>
                    <Button variant="outline" className="h-20 flex flex-col gap-2">
                      <FileText className="h-6 w-6" />
                      Cancellation Policy
                    </Button>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Recent Bookings</h3>
                    <div className="text-center py-8 text-muted-foreground">
                      <Calendar className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No recent bookings</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* INVENTORY TAB */}
            <TabsContent value="inventory" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Inventory Management</CardTitle>
                  <CardDescription>Track stock levels and manage inventory</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-12">
                    <Package className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <h3 className="text-lg font-semibold mb-2">Advanced Inventory in Teams App</h3>
                    <p className="text-muted-foreground mb-4">
                      Access full inventory management features in the inBonaire Teams companion app
                    </p>
                    <div className="space-y-2">
                      <p className="text-sm">• Barcode scanning</p>
                      <p className="text-sm">• Stock level tracking</p>
                      <p className="text-sm">• Restock alerts</p>
                      <p className="text-sm">• Supplier management</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
