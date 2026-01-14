import * as React from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useUrlTab } from "@/hooks/use-url-tab";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import jsQR from "jsqr";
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
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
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
  FileText,
  TrendingUp,
  Heart,
  BarChart3,
  Upload,
  ChefHat,
  Plus,
  AlertTriangle,
  Utensils,
  Receipt,
  Gift,
  Camera,
  Trophy,
  CreditCard,
  Building2,
  Phone,
  Mail,
  Globe,
  DollarSign,
  Truck,
  PieChart,
  Activity
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { BusinessUpload } from "@/components/business/business-upload";
import { ServiceDashboard } from "@/components/business/service-dashboard";
import { RestaurantDashboard } from "@/components/business/restaurant-dashboard";
import { RetailDashboard } from "@/components/business/retail-dashboard";
import { RestaurantPOS } from "@/components/business/pos/restaurant-pos-new";

interface Reservation {
  id: number;
  businessId: number;
  bookingDate: string;
  startTime: string;
  notes: string | null;
  status: string;
}
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";
import { CRPTabContent } from "@/components/business/crp-tab-content";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { BusinessOrderSettings } from "@/components/business-order-settings";
import BusinessChallengeManager from "@/components/business-challenge-manager";
import { BusinessManagementTabs } from "@/components/business/management-tabs";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface BusinessCreditInfo {
  balance: string;
  creditType: string | null;
  expiresAt: string | null;
  hasCredit: boolean;
  isExpired?: boolean;
}

interface Challenge {
  id: number;
  title: string;
  description: string;
  type: string;
  status: 'ACTIVE' | 'COMPLETED' | 'UPCOMING' | 'DRAFT';
  startDate: Date;
  endDate: Date;
  participants: number;
  maxParticipants?: number;
  prize: string;
  imageUrl?: string;
  requirements?: string;
  createdAt: Date;
}

export default function BusinessDashboardPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading, error, hasBusinessAccount } = useBusinessAccount();
  const urlTab = useUrlTab();
  const [activeTab, setActiveTab] = React.useState("overview");
  const { toast } = useToast();
  const [challenges, setChallenges] = React.useState<Challenge[]>([]);

  const [chefName, setChefName] = React.useState(business?.chefName || "");
  const [chefBio, setChefBio] = React.useState(business?.chefBio || "");
  const [chefPhotoUrl, setChefPhotoUrl] = React.useState(business?.chefPhotoUrl || "");
  const [isChefDialogOpen, setIsChefDialogOpen] = React.useState(false);
  const [isSavingChef, setIsSavingChef] = React.useState(false);

  const [businessDescription, setBusinessDescription] = React.useState(business?.description || "");
  const [cuisineCategories, setCuisineCategories] = React.useState<string[]>(business?.cuisineCategories || []);
  const [isEditingProfile, setIsEditingProfile] = React.useState(false);
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);

  const [operatingHours, setOperatingHours] = React.useState<Record<string, {open: string, close: string, closed: boolean}>>({
    Monday: { open: "09:00", close: "22:00", closed: false },
    Tuesday: { open: "09:00", close: "22:00", closed: false },
    Wednesday: { open: "09:00", close: "22:00", closed: false },
    Thursday: { open: "09:00", close: "22:00", closed: false },
    Friday: { open: "09:00", close: "22:00", closed: false },
    Saturday: { open: "10:00", close: "23:00", closed: false },
    Sunday: { open: "10:00", close: "21:00", closed: false },
  });
  const [isEditingHours, setIsEditingHours] = React.useState(false);
  const [isSavingHours, setIsSavingHours] = React.useState(false);

  React.useEffect(() => {
    if (business) {
      setChefName(business.chefName || "");
      setChefBio(business.chefBio || "");
      setChefPhotoUrl(business.chefPhotoUrl || "");
      setBusinessDescription(business.description || "");
      setCuisineCategories(business.cuisineCategories || []);
      if (business.operatingHours) {
        setOperatingHours(business.operatingHours as any);
      }
    }
  }, [business]);

  const handleSaveChefProfile = async () => {
    if (!business?.id) return;
    setIsSavingChef(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${business.id}`, {
        chefName,
        chefBio,
        chefPhotoUrl
      });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: "Chef profile saved successfully!" });
      setIsChefDialogOpen(false);
    } catch (error) {
      toast({ title: "Failed to save chef profile", variant: "destructive" });
    } finally {
      setIsSavingChef(false);
    }
  };

  const handleSaveBusinessProfile = async () => {
    if (!business?.id) return;
    setIsSavingProfile(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${business.id}`, {
        description: businessDescription,
        cuisineCategories
      });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: "Business profile saved successfully!" });
      setIsEditingProfile(false);
    } catch (error) {
      toast({ title: "Failed to save business profile", variant: "destructive" });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveOperatingHours = async () => {
    if (!business?.id) return;
    setIsSavingHours(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${business.id}`, {
        operatingHours
      });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: "Operating hours saved successfully!" });
      setIsEditingHours(false);
    } catch (error) {
      toast({ title: "Failed to save operating hours", variant: "destructive" });
    } finally {
      setIsSavingHours(false);
    }
  };

  const availableCuisineTypes = [
    "Caribbean", "Seafood", "Local Cuisine", "Fine Dining", "Italian", "Mexican", 
    "Asian", "American", "Vegetarian", "Vegan", "BBQ", "Fast Food", "Café", "Bakery"
  ];

  const MIN_CUISINE_CATEGORIES = 1;
  const MAX_CUISINE_CATEGORIES = 2;
  
  const toggleCuisineCategory = (category: string) => {
    setCuisineCategories(prev => {
      if (prev.includes(category)) {
        if (prev.length <= MIN_CUISINE_CATEGORIES) {
          toast({ 
            title: "Minimum categories required", 
            description: `You must have at least ${MIN_CUISINE_CATEGORIES} category selected.`,
            variant: "destructive" 
          });
          return prev;
        }
        return prev.filter(c => c !== category);
      } else {
        if (prev.length >= MAX_CUISINE_CATEGORIES) {
          toast({ 
            title: "Maximum categories reached", 
            description: `You can only select up to ${MAX_CUISINE_CATEGORIES} categories.`,
            variant: "destructive" 
          });
          return prev;
        }
        return [...prev, category];
      }
    });
  };

  const { data: creditInfo } = useQuery<BusinessCreditInfo>({
    queryKey: ['/api/business/credits', business?.id],
    enabled: !!business?.id
  });

  const handleChallengeCreate = React.useCallback((data: any) => {
    const newChallenge: Challenge = {
      id: Date.now(),
      title: data.title,
      description: data.description,
      type: data.type,
      status: 'DRAFT',
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      participants: 0,
      maxParticipants: data.maxParticipants,
      prize: data.prize,
      imageUrl: data.imageUrl,
      requirements: data.requirements,
      createdAt: new Date(),
    };
    setChallenges(prev => [...prev, newChallenge]);
    toast({ title: "Challenge created successfully!" });
  }, [toast]);

  const handleChallengeUpdate = React.useCallback((id: number, data: any) => {
    setChallenges(prev => prev.map(c => 
      c.id === id ? {
        ...c,
        title: data.title,
        description: data.description,
        type: data.type,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        prize: data.prize,
        imageUrl: data.imageUrl,
        requirements: data.requirements,
        maxParticipants: data.maxParticipants,
      } : c
    ));
    toast({ title: "Challenge updated successfully!" });
  }, [toast]);

  const handleChallengeDelete = React.useCallback((id: number) => {
    setChallenges(prev => prev.filter(c => c.id !== id));
    toast({ title: "Challenge deleted successfully!" });
  }, [toast]);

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

  const businessType = business?.businessType;

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader />

      {businessType === 'SERVICE' ? (
        <ServiceDashboard key={urlTab} businessAccount={businessAccount} business={business} initialTab={urlTab} />
      ) : businessType === 'RESTAURANT' ? (
        <RestaurantDashboard key={urlTab} businessAccount={businessAccount} business={business} initialTab={urlTab} />
      ) : businessType === 'SHOP' ? (
        <RetailDashboard key={urlTab} businessAccount={businessAccount} business={business} initialTab={urlTab} />
      ) : (
        <div className="min-h-screen">
          {/* Header Section */}
          <div className="container mx-auto px-6 py-6">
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
          </div>

          <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
            {/* Sticky Tab Bar */}
            <div className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
              <div className="container mx-auto px-6">
                <ScrollArea className="w-full whitespace-nowrap">
                  <TabsList className="inline-flex w-max h-12 p-1 bg-transparent">
                    <TabsTrigger value="overview" className="flex items-center gap-2 px-4" data-testid="tab-overview">
                      <Store className="h-4 w-4" />
                      <span>Overview</span>
                    </TabsTrigger>
                    <TabsTrigger value="orders" className="flex items-center gap-2 px-4" data-testid="tab-orders">
                      <Receipt className="h-4 w-4" />
                      <span>Orders</span>
                    </TabsTrigger>
                    <TabsTrigger value="marketing" className="flex items-center gap-2 px-4" data-testid="tab-marketing">
                      <Megaphone className="h-4 w-4" />
                      <span>Marketing</span>
                    </TabsTrigger>
                    <TabsTrigger value="engagement" className="flex items-center gap-2 px-4" data-testid="tab-engagement">
                      <Heart className="h-4 w-4" />
                      <span>Engagement</span>
                    </TabsTrigger>
                    <TabsTrigger value="settings" className="flex items-center gap-2 px-4" data-testid="tab-settings">
                      <Settings className="h-4 w-4" />
                      <span>Settings</span>
                    </TabsTrigger>
                    <TabsTrigger value="analytics" className="flex items-center gap-2 px-4" data-testid="tab-analytics">
                      <BarChart3 className="h-4 w-4" />
                      <span>Analytics</span>
                    </TabsTrigger>
                    <TabsTrigger value="media" className="flex items-center gap-2 px-4" data-testid="tab-media">
                      <Camera className="h-4 w-4" />
                      <span>Media</span>
                    </TabsTrigger>
                    <TabsTrigger value="scanner" className="flex items-center gap-2 px-4" data-testid="tab-scanner">
                      <Eye className="h-4 w-4" />
                      <span>Scanner</span>
                    </TabsTrigger>
                  </TabsList>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              </div>
            </div>

            {/* Content Area with consistent padding */}
            <div className="container mx-auto px-6 py-6">
              {/* OVERVIEW TAB */}
              <TabsContent value="overview" className="space-y-6 mt-0">
                {/* Stats Cards Row */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground font-medium">Today's Revenue</p>
                        <p className="text-2xl font-bold">$0.00</p>
                        <p className="text-xs text-muted-foreground mt-1">Updated just now</p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                        <DollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground font-medium">Pending Orders</p>
                        <p className="text-2xl font-bold">0</p>
                        <p className="text-xs text-muted-foreground mt-1">No pending orders</p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                        <ShoppingCart className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground font-medium">Active Customers</p>
                        <p className="text-2xl font-bold">0</p>
                        <p className="text-xs text-muted-foreground mt-1">This month</p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                        <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground font-medium">Low Stock Alerts</p>
                        <p className="text-2xl font-bold">0</p>
                        <p className="text-xs text-muted-foreground mt-1">All items in stock</p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                        <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Ad Credit Balance Card */}
              {creditInfo && (
                <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center">
                          <Coins className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div>
                          <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                            {creditInfo.creditType === 'AD_ONLY' ? 'Advertisement Credit' : 'Business Credit'}
                          </p>
                          <p className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">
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

                <Separator className="my-6" />

                {/* Quick Actions Grid */}
                <Card>
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                    <CardDescription>Common tasks for managing your business</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-4">
                      {quickActions.map((action, index) => (
                        <Button 
                          key={index}
                          variant="outline" 
                          className="h-20 flex flex-col gap-2 hover:bg-muted/50"
                          onClick={action.action}
                          data-testid={`quick-action-${action.label.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          <action.icon className={`h-5 w-5 ${action.color}`} />
                          <span className="text-xs text-center">{action.label}</span>
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Separator className="my-6" />

                {/* Recent Activity Feed */}
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Activity</CardTitle>
                    <CardDescription>Latest updates from your business</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8 text-muted-foreground">
                      <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No recent activity</p>
                      <p className="text-sm mt-1">Activity from orders, reviews, and check-ins will appear here</p>
                    </div>
                  </CardContent>
                </Card>

                <Separator className="my-6" />

                {/* Teams App Notice */}
                <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
                  <CardHeader>
                    <CardTitle className="text-blue-800 dark:text-blue-300 flex items-center gap-2">
                      <Store className="h-5 w-5" />
                      Advanced Business Management
                    </CardTitle>
                    <CardDescription className="text-blue-700 dark:text-blue-400">
                      Access advanced features through inBonaire Teams
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-blue-700 dark:text-blue-400">
                    <p className="mb-3">
                      For comprehensive business management, use the <strong>inBonaire Teams</strong> companion app to access:
                    </p>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                        <span><strong>Inventory Management</strong> - Track stock levels, manage products</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                        <span><strong>Analytics Dashboard</strong> - Detailed insights and performance metrics</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                        <span><strong>Customer Relationship Program</strong> - Loyalty programs</span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>
              </TabsContent>

            {/* MENU & PRODUCTS TAB */}
            <TabsContent value="menu" className="space-y-6 mt-6">
              <MenuItemsTabContent businessAccount={businessAccount} />
            </TabsContent>

            {/* ORDERS & FULFILLMENT TAB */}
            <TabsContent value="orders" className="space-y-6 mt-6">
              <Tabs defaultValue="active" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="active">
                    {businessType === 'RESTAURANT' ? 'POS System' : 'Active Orders'}
                  </TabsTrigger>
                  <TabsTrigger value="history">Order History</TabsTrigger>
                  <TabsTrigger value="reservations">Bookings</TabsTrigger>
                  <TabsTrigger value="settings">Service Settings</TabsTrigger>
                  <TabsTrigger value="fulfillment">Fulfillment</TabsTrigger>
                </TabsList>

                <TabsContent value="active">
                  {businessType === 'RESTAURANT' ? (
                    <RestaurantPOS businessId={business?.id} />
                  ) : (
                    <Card>
                      <CardHeader>
                        <CardTitle>Active Orders</CardTitle>
                        <CardDescription>Real-time order management</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-center py-12 text-muted-foreground">
                          <ShoppingCart className="h-16 w-16 mx-auto mb-4 opacity-50" />
                          <h3 className="text-lg font-semibold mb-2">No Active Orders</h3>
                          <p className="text-sm">New orders will appear here in real-time</p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="history">
                  <Card>
                    <CardHeader>
                      <CardTitle>Order History</CardTitle>
                      <CardDescription>View past orders and analytics</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-center py-12 text-muted-foreground">
                        <Receipt className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-semibold mb-2">No Order History</h3>
                        <p className="text-sm">Completed orders will be recorded here</p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="reservations">
                  <Card>
                    <CardHeader>
                      <CardTitle>Bookings & Reservations</CardTitle>
                      <CardDescription>Manage table bookings and reservations</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-center py-12 text-muted-foreground">
                        <Calendar className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-semibold mb-2">No Active Bookings</h3>
                        <p className="text-sm">Upcoming reservations will appear here</p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="settings">
                  {business?.id && <BusinessOrderSettings businessId={business.id} />}
                </TabsContent>

                <TabsContent value="fulfillment">
                  <Card>
                    <CardHeader>
                      <CardTitle>Fulfillment Options</CardTitle>
                      <CardDescription>Configure delivery zones, pickup instructions, and table management</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid md:grid-cols-3 gap-4">
                        <Card className="border">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <MapPin className="h-5 w-5 text-blue-600" />
                              <h4 className="font-semibold">Delivery Zones</h4>
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">Define areas where you deliver</p>
                            <Button variant="outline" size="sm" className="w-full">Configure Zones</Button>
                          </CardContent>
                        </Card>
                        <Card className="border">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <Store className="h-5 w-5 text-green-600" />
                              <h4 className="font-semibold">Pickup Instructions</h4>
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">Set pickup location details</p>
                            <Button variant="outline" size="sm" className="w-full">Edit Instructions</Button>
                          </CardContent>
                        </Card>
                        <Card className="border">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <Users className="h-5 w-5 text-purple-600" />
                              <h4 className="font-semibold">Table Management</h4>
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">Manage dine-in tables</p>
                            <Button variant="outline" size="sm" className="w-full">Manage Tables</Button>
                          </CardContent>
                        </Card>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* MARKETING & PROMOTIONS TAB */}
            <TabsContent value="marketing" className="space-y-6 mt-6">
              <Tabs defaultValue="active" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="active">Active Promotions</TabsTrigger>
                  <TabsTrigger value="create">Create Promotion</TabsTrigger>
                  <TabsTrigger value="challenges">Challenges</TabsTrigger>
                  <TabsTrigger value="credits">Ad Credits</TabsTrigger>
                </TabsList>

                <TabsContent value="active">
                  <Card>
                    <CardHeader>
                      <CardTitle>Active Promotions</CardTitle>
                      <CardDescription>View and manage your current promotions</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-center py-12 text-muted-foreground">
                        <Megaphone className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-semibold mb-2">No Active Promotions</h3>
                        <p className="text-sm mb-4">Create a promotion to start attracting customers</p>
                        <Button onClick={() => {
                          const tabsTrigger = document.querySelector('[value="create"]') as HTMLElement;
                          tabsTrigger?.click();
                        }}>Create Promotion</Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="create">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Card className="border-orange-200 bg-orange-50/50 dark:bg-orange-950/20">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-900/50 flex items-center justify-center">
                            <Megaphone className="h-5 w-5 text-orange-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold">Banner Ads</h4>
                            <p className="text-sm text-muted-foreground">$40/month</p>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                          Slideshow banner advertisements on the homepage
                        </p>
                        <Button variant="outline" className="w-full">Create Banner Ad</Button>
                      </CardContent>
                    </Card>

                    <Card className="border-green-200 bg-green-50/50 dark:bg-green-950/20">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/50 flex items-center justify-center">
                            <Star className="h-5 w-5 text-green-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold">Deal of the Week</h4>
                            <p className="text-sm text-muted-foreground">$15/week</p>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                          Featured weekly promotion in deals section
                        </p>
                        <Button variant="outline" className="w-full">Create Deal</Button>
                      </CardContent>
                    </Card>

                    <Card className="border-purple-200 bg-purple-50/50 dark:bg-purple-950/20">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center">
                            <Clock className="h-5 w-5 text-purple-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold">Happy Hour</h4>
                            <p className="text-sm text-muted-foreground">Custom pricing</p>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                          Time-based special offers and discounts
                        </p>
                        <Button variant="outline" className="w-full">Set Happy Hour</Button>
                      </CardContent>
                    </Card>

                    <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                            <FileText className="h-5 w-5 text-blue-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold">Featured Posts</h4>
                            <p className="text-sm text-muted-foreground">Daily $5.50 / Weekly $17.50 / Monthly $40</p>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                          Highlight your business in the feed
                        </p>
                        <Button variant="outline" className="w-full">Create Post</Button>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="challenges">
                  {business?.id && (
                    <BusinessChallengeManager 
                      businessId={business.id}
                      challenges={challenges}
                      onChallengeCreate={handleChallengeCreate}
                      onChallengeUpdate={handleChallengeUpdate}
                      onChallengeDelete={handleChallengeDelete}
                    />
                  )}
                </TabsContent>

                <TabsContent value="credits">
                  <Card>
                    <CardHeader>
                      <CardTitle>Ad Credit Management</CardTitle>
                      <CardDescription>View and manage your advertising credits</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {creditInfo ? (
                        <div className="grid md:grid-cols-3 gap-4">
                          <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30">
                            <CardContent className="p-6">
                              <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium mb-1">Current Balance</p>
                              <p className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">${creditInfo.balance}</p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-6">
                              <p className="text-sm text-muted-foreground font-medium mb-1">Credit Type</p>
                              <p className="text-lg font-semibold">
                                {creditInfo.creditType === 'AD_ONLY' ? 'Ads Only' : 'General Credit'}
                              </p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-6">
                              <p className="text-sm text-muted-foreground font-medium mb-1">Expiration</p>
                              <p className="text-lg font-semibold">
                                {creditInfo.expiresAt ? new Date(creditInfo.expiresAt).toLocaleDateString() : 'No expiration'}
                              </p>
                            </CardContent>
                          </Card>
                        </div>
                      ) : (
                        <div className="text-center py-8 text-muted-foreground">
                          <Coins className="h-12 w-12 mx-auto mb-2 opacity-50" />
                          <p>No ad credits available</p>
                          <Button variant="outline" className="mt-4">Purchase Credits</Button>
                        </div>
                      )}
                      
                      {/* Credit Transaction History */}
                      {business?.id && <CreditTransactionHistory businessId={business.id} />}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* CUSTOMER ENGAGEMENT TAB */}
            <TabsContent value="engagement" className="space-y-6 mt-6">
              <Tabs defaultValue="crp" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="crp">Loyalty Program</TabsTrigger>
                  <TabsTrigger value="reviews">Reviews</TabsTrigger>
                  <TabsTrigger value="bookings">Bookings</TabsTrigger>
                  <TabsTrigger value="insights">Customer Insights</TabsTrigger>
                </TabsList>

                <TabsContent value="crp">
                  <CRPTabContent businessAccount={businessAccount} />
                </TabsContent>

                <TabsContent value="reviews">
                  <Card>
                    <CardHeader>
                      <CardTitle>Reviews & Ratings</CardTitle>
                      <CardDescription>Manage customer feedback</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-center py-12 text-muted-foreground">
                        <Star className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-semibold mb-2">No Reviews Yet</h3>
                        <p className="text-sm">Customer reviews will appear here</p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="bookings">
                  <Card>
                    <CardHeader>
                      <CardTitle>Bookings & Reservations</CardTitle>
                      <CardDescription>Manage table bookings and appointments</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid md:grid-cols-2 gap-4">
                        <Button variant="outline" className="h-20 flex flex-col gap-2">
                          <Users className="h-6 w-6" />
                          Table Management
                        </Button>
                        <Button variant="outline" className="h-20 flex flex-col gap-2">
                          <Calendar className="h-6 w-6" />
                          Booking Calendar
                        </Button>
                        <Button variant="outline" className="h-20 flex flex-col gap-2">
                          <Clock className="h-6 w-6" />
                          Availability Settings
                        </Button>
                        <Button variant="outline" className="h-20 flex flex-col gap-2">
                          <FileText className="h-6 w-6" />
                          Cancellation Policy
                        </Button>
                      </div>
                      <Separator />
                      <div>
                        <h4 className="font-semibold mb-3">Recent Bookings</h4>
                        <div className="text-center py-8 text-muted-foreground">
                          <Calendar className="h-12 w-12 mx-auto mb-2 opacity-50" />
                          <p>No recent bookings</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="insights">
                  <Card>
                    <CardHeader>
                      <CardTitle>Customer Insights</CardTitle>
                      <CardDescription>Understand your customer base</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">0</p>
                            <p className="text-sm text-muted-foreground">Top Customers</p>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">0</p>
                            <p className="text-sm text-muted-foreground">Avg. Visits/Month</p>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">$0</p>
                            <p className="text-sm text-muted-foreground">Avg. Order Value</p>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">0</p>
                            <p className="text-sm text-muted-foreground">Customer Segments</p>
                          </CardContent>
                        </Card>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* BUSINESS SETTINGS TAB */}
            <TabsContent value="settings" className="space-y-6 mt-6">
              <Tabs defaultValue="profile" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="profile">Business Profile</TabsTrigger>
                  <TabsTrigger value="hours">Operating Hours</TabsTrigger>
                  <TabsTrigger value="chef">Chef Profile</TabsTrigger>
                  <TabsTrigger value="frontpage">Front Page</TabsTrigger>
                  <TabsTrigger value="payment">Payment</TabsTrigger>
                </TabsList>

                <TabsContent value="profile">
                  <Card>
                    <CardHeader>
                      <CardTitle>Business Profile</CardTitle>
                      <CardDescription>Manage your business information</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <div className="flex items-center gap-3">
                            <Building2 className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Business Name</p>
                              <p className="font-medium">{business?.name || "Not set"}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Mail className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Email</p>
                              <p className="font-medium">{business?.email || "Not set"}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Phone className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Phone</p>
                              <p className="font-medium">{business?.phone || "Not set"}</p>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-4">
                          <div className="flex items-center gap-3">
                            <Globe className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Website</p>
                              <p className="font-medium">{business?.website || "Not set"}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <MapPin className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Address</p>
                              <p className="font-medium">{business?.address || "Not set"}</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Separator />

                      <div className="space-y-4">
                        <div>
                          <Label className="text-sm font-medium">Business Description</Label>
                          {isEditingProfile ? (
                            <Textarea 
                              value={businessDescription}
                              onChange={(e) => setBusinessDescription(e.target.value)}
                              placeholder="Describe your business, what makes it special, and what customers can expect..."
                              rows={4}
                              className="mt-2"
                              data-testid="input-business-description"
                            />
                          ) : (
                            <p className="text-muted-foreground mt-1">
                              {business?.description || "No description set. Click edit to add one."}
                            </p>
                          )}
                        </div>

                        {business?.businessType === 'restaurant' && (
                          <div>
                            <Label className="text-sm font-medium">Cuisine Categories</Label>
                            {isEditingProfile ? (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {availableCuisineTypes.map((category) => (
                                  <Badge 
                                    key={category}
                                    variant={cuisineCategories.includes(category) ? "default" : "outline"}
                                    className="cursor-pointer"
                                    onClick={() => toggleCuisineCategory(category)}
                                    data-testid={`badge-cuisine-${category.toLowerCase().replace(/\s/g, '-')}`}
                                  >
                                    {category}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {(business?.cuisineCategories || []).length > 0 ? (
                                  (business?.cuisineCategories as string[] || []).map((cat) => (
                                    <Badge key={cat} variant="secondary">{cat}</Badge>
                                  ))
                                ) : (
                                  <p className="text-muted-foreground">No cuisine categories set</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <Separator />

                      <div className="flex gap-2">
                        {isEditingProfile ? (
                          <>
                            <Button onClick={handleSaveBusinessProfile} disabled={isSavingProfile} data-testid="button-save-profile">
                              {isSavingProfile ? "Saving..." : "Save Changes"}
                            </Button>
                            <Button variant="outline" onClick={() => setIsEditingProfile(false)} data-testid="button-cancel-profile">
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button variant="outline" onClick={() => setIsEditingProfile(true)} data-testid="button-edit-description">
                              Edit Description & Categories
                            </Button>
                            <Button onClick={() => navigate("/business-profile-edit")} data-testid="button-edit-profile">
                              Edit Full Profile
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="hours">
                  <Card>
                    <CardHeader>
                      <CardTitle>Operating Hours</CardTitle>
                      <CardDescription>Set your business hours for each day</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {!isEditingHours ? (
                        <>
                          <div className="space-y-4">
                            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                              <div key={day} className="flex items-center justify-between py-2 border-b last:border-0">
                                <span className="font-medium">{day}</span>
                                <span className="text-muted-foreground">
                                  {operatingHours[day]?.closed 
                                    ? "Closed" 
                                    : `${operatingHours[day]?.open || "09:00"} - ${operatingHours[day]?.close || "22:00"}`}
                                </span>
                              </div>
                            ))}
                          </div>
                          <Button variant="outline" className="mt-4 w-full" onClick={() => setIsEditingHours(true)}>
                            <Clock className="h-4 w-4 mr-2" />
                            Edit Operating Hours
                          </Button>
                        </>
                      ) : (
                        <div className="space-y-4">
                          {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                            <div key={day} className="flex items-center gap-4 py-2 border-b last:border-0">
                              <span className="font-medium w-24">{day}</span>
                              <label className="flex items-center gap-2">
                                <input 
                                  type="checkbox" 
                                  checked={operatingHours[day]?.closed || false}
                                  onChange={(e) => setOperatingHours(prev => ({
                                    ...prev,
                                    [day]: { ...prev[day], closed: e.target.checked }
                                  }))}
                                  className="rounded"
                                />
                                <span className="text-sm">Closed</span>
                              </label>
                              {!operatingHours[day]?.closed && (
                                <>
                                  <Input 
                                    type="time" 
                                    value={operatingHours[day]?.open || "09:00"}
                                    onChange={(e) => setOperatingHours(prev => ({
                                      ...prev,
                                      [day]: { ...prev[day], open: e.target.value }
                                    }))}
                                    className="w-32"
                                    data-testid={`input-hours-open-${day.toLowerCase()}`}
                                  />
                                  <span>to</span>
                                  <Input 
                                    type="time" 
                                    value={operatingHours[day]?.close || "22:00"}
                                    onChange={(e) => setOperatingHours(prev => ({
                                      ...prev,
                                      [day]: { ...prev[day], close: e.target.value }
                                    }))}
                                    className="w-32"
                                    data-testid={`input-hours-close-${day.toLowerCase()}`}
                                  />
                                </>
                              )}
                            </div>
                          ))}
                          <div className="flex gap-2 mt-4">
                            <Button onClick={handleSaveOperatingHours} disabled={isSavingHours} data-testid="button-save-hours">
                              {isSavingHours ? "Saving..." : "Save Hours"}
                            </Button>
                            <Button variant="outline" onClick={() => setIsEditingHours(false)} data-testid="button-cancel-hours">
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="chef">
                  <Card>
                    <CardHeader>
                      <CardTitle>Chef Profile</CardTitle>
                      <CardDescription>Showcase your head chef (for restaurants)</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {chefName ? (
                        <div className="space-y-6">
                          <div className="flex gap-6">
                            {chefPhotoUrl && (
                              <div className="w-32 h-48 flex-shrink-0">
                                <img 
                                  src={chefPhotoUrl} 
                                  alt={chefName}
                                  className="w-full h-full object-cover rounded-lg"
                                />
                              </div>
                            )}
                            <div className="flex-1">
                              <h3 className="text-xl font-semibold mb-2">{chefName}</h3>
                              <p className="text-muted-foreground">{chefBio || "No bio provided."}</p>
                            </div>
                          </div>
                          <Button variant="outline" onClick={() => setIsChefDialogOpen(true)} data-testid="button-edit-chef">
                            Edit Chef Profile
                          </Button>
                        </div>
                      ) : (
                        <div className="text-center py-12">
                          <ChefHat className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                          <h3 className="text-lg font-semibold mb-2">No Chef Profile</h3>
                          <p className="text-muted-foreground mb-4">Add a chef profile to personalize your restaurant</p>
                          <Button variant="outline" onClick={() => setIsChefDialogOpen(true)} data-testid="button-add-chef">
                            Add Chef Profile
                          </Button>
                        </div>
                      )}

                      <Dialog open={isChefDialogOpen} onOpenChange={setIsChefDialogOpen}>
                        <DialogContent className="max-w-lg">
                          <DialogHeader>
                            <DialogTitle>{chefName ? "Edit" : "Add"} Chef Profile</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label htmlFor="chef-name">Chef Name</Label>
                              <Input 
                                id="chef-name"
                                value={chefName}
                                onChange={(e) => setChefName(e.target.value)}
                                placeholder="e.g., Chef Carlos Rodriguez"
                                data-testid="input-chef-name"
                              />
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="chef-photo">Chef Photo URL</Label>
                              <Input 
                                id="chef-photo"
                                value={chefPhotoUrl}
                                onChange={(e) => setChefPhotoUrl(e.target.value)}
                                placeholder="https://example.com/chef-photo.jpg"
                                data-testid="input-chef-photo"
                              />
                              <p className="text-xs text-muted-foreground">Enter a URL for the chef's photo (portrait orientation recommended)</p>
                              {chefPhotoUrl && (
                                <div className="mt-2">
                                  <img 
                                    src={chefPhotoUrl} 
                                    alt="Preview"
                                    className="w-20 h-28 object-cover rounded"
                                    onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                  />
                                </div>
                              )}
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="chef-bio">Chef Bio</Label>
                              <Textarea 
                                id="chef-bio"
                                value={chefBio}
                                onChange={(e) => setChefBio(e.target.value)}
                                placeholder="Describe the chef's background, experience, and culinary philosophy..."
                                rows={4}
                                data-testid="input-chef-bio"
                              />
                              <p className="text-xs text-muted-foreground">{chefBio.length}/500 characters</p>
                            </div>

                            <div className="flex gap-2 pt-4">
                              <Button onClick={handleSaveChefProfile} disabled={isSavingChef || !chefName} data-testid="button-save-chef">
                                {isSavingChef ? "Saving..." : "Save Chef Profile"}
                              </Button>
                              <Button variant="outline" onClick={() => setIsChefDialogOpen(false)} data-testid="button-cancel-chef">
                                Cancel
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="frontpage">
                  <BusinessManagementTabs business={business} />
                </TabsContent>

                <TabsContent value="payment">
                  <Card>
                    <CardHeader>
                      <CardTitle>Payment & Banking</CardTitle>
                      <CardDescription>Manage payment methods and banking details</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid md:grid-cols-2 gap-4">
                        <Card className="border">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <CreditCard className="h-5 w-5 text-blue-600" />
                              <h4 className="font-semibold">Payment Methods</h4>
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">Configure accepted payment methods</p>
                            <Button variant="outline" size="sm" className="w-full">Configure</Button>
                          </CardContent>
                        </Card>
                        <Card className="border">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <DollarSign className="h-5 w-5 text-green-600" />
                              <h4 className="font-semibold">Bank Account</h4>
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">Link your bank for payouts</p>
                            <Button variant="outline" size="sm" className="w-full">Link Account</Button>
                          </CardContent>
                        </Card>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* ANALYTICS & REPORTS TAB */}
            <TabsContent value="analytics" className="space-y-6 mt-6">
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">Total Revenue</p>
                      <TrendingUp className="h-4 w-4 text-green-600" />
                    </div>
                    <p className="text-2xl font-bold">$0.00</p>
                    <p className="text-xs text-muted-foreground">This month</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">Total Orders</p>
                      <ShoppingCart className="h-4 w-4 text-blue-600" />
                    </div>
                    <p className="text-2xl font-bold">0</p>
                    <p className="text-xs text-muted-foreground">This month</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">Avg Order Value</p>
                      <DollarSign className="h-4 w-4 text-purple-600" />
                    </div>
                    <p className="text-2xl font-bold">$0.00</p>
                    <p className="text-xs text-muted-foreground">Per order</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">Customer Rating</p>
                      <Star className="h-4 w-4 text-amber-500" />
                    </div>
                    <p className="text-2xl font-bold">--</p>
                    <p className="text-xs text-muted-foreground">No reviews yet</p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5" />
                      Revenue Analytics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-center justify-center text-muted-foreground">
                      <div className="text-center">
                        <PieChart className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p>No revenue data available</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" />
                      Order Trends
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-center justify-center text-muted-foreground">
                      <div className="text-center">
                        <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p>No order data available</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Menu Performance</CardTitle>
                  <CardDescription>See which items are selling best</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 text-muted-foreground">
                    <Utensils className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No menu performance data available yet</p>
                    <p className="text-sm mt-1">Start receiving orders to see your bestsellers</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* MEDIA & GALLERY TAB */}
            <TabsContent value="media" className="space-y-6 mt-6">
              <Tabs defaultValue="gallery" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="gallery">Photo Gallery</TabsTrigger>
                  <TabsTrigger value="upload">Upload Center</TabsTrigger>
                  <TabsTrigger value="profile-media">Profile Media</TabsTrigger>
                </TabsList>

                <TabsContent value="gallery">
                  <Card>
                    <CardHeader>
                      <CardTitle>Photo Gallery</CardTitle>
                      <CardDescription>Manage images displayed on your business page</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-center py-12">
                        <Image className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                        <h3 className="text-lg font-semibold mb-2">No Photos Yet</h3>
                        <p className="text-muted-foreground mb-4">Upload photos to showcase your business</p>
                        <Button variant="outline">
                          <Upload className="h-4 w-4 mr-2" />
                          Upload Photos
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="upload">
                  <BusinessUpload business={business as any} businessAccount={businessAccount as any} />
                </TabsContent>

                <TabsContent value="profile-media">
                  <Card>
                    <CardHeader>
                      <CardTitle>Profile Media</CardTitle>
                      <CardDescription>Manage your logo, cover image, and profile photos</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid md:grid-cols-3 gap-4">
                        <Card className="border">
                          <CardContent className="p-4 text-center">
                            <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
                              <Store className="h-10 w-10 text-muted-foreground" />
                            </div>
                            <h4 className="font-semibold mb-1">Logo / Profile</h4>
                            <p className="text-xs text-muted-foreground mb-3">Square image, 400x400px</p>
                            <Button variant="outline" size="sm" className="w-full">Upload</Button>
                          </CardContent>
                        </Card>
                        <Card className="border">
                          <CardContent className="p-4 text-center">
                            <div className="w-full h-20 mb-3 rounded-lg bg-muted flex items-center justify-center">
                              <Image className="h-10 w-10 text-muted-foreground" />
                            </div>
                            <h4 className="font-semibold mb-1">Cover Image</h4>
                            <p className="text-xs text-muted-foreground mb-3">Wide image, 1200x400px</p>
                            <Button variant="outline" size="sm" className="w-full">Upload</Button>
                          </CardContent>
                        </Card>
                        <Card className="border">
                          <CardContent className="p-4 text-center">
                            <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
                              <ChefHat className="h-10 w-10 text-muted-foreground" />
                            </div>
                            <h4 className="font-semibold mb-1">Chef Photo</h4>
                            <p className="text-xs text-muted-foreground mb-3">Portrait image, 400x500px</p>
                            <Button variant="outline" size="sm" className="w-full">Upload</Button>
                          </CardContent>
                        </Card>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* SCANNER TAB */}
            <TabsContent value="scanner" className="space-y-6 mt-6">
              <QRScannerSection businessId={business?.id} />
            </TabsContent>
            </div>
          </Tabs>
        </div>
      )}
    </div>
  );
}

// QR Scanner Section Component
function QRScannerSection({ businessId }: { businessId?: number }) {
  const [scanResult, setScanResult] = React.useState<any>(null);
  const [isValidating, setIsValidating] = React.useState(false);
  const [manualCode, setManualCode] = React.useState('');
  const [scanType, setScanType] = React.useState<'ticket' | 'pool' | 'challenge' | 'product'>('ticket');
  const [isCameraActive, setIsCameraActive] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [scanHistory, setScanHistory] = React.useState<Array<{ type: string; code: string; valid: boolean; timestamp: Date }>>([]);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const scanIntervalRef = React.useRef<number | null>(null);
  const { toast } = useToast();

  const validateQRCode = async (qrData: string, type: string) => {
    setIsValidating(true);
    try {
      // Check if this is a secure token (starts with type prefix like eve_, poo_, cha_, ord_, pro_, gif_, qr_)
      const isSecureToken = /^(eve_|poo_|cha_|ord_|pro_|gif_|qr_)/i.test(qrData);
      
      let result;
      if (isSecureToken) {
        // Use the new secure token validation endpoint
        const res = await apiRequest('POST', '/api/qr/tokens/validate', { token: qrData });
        result = await res.json();
        // Normalize response format
        if (result.valid) {
          result.type = result.qrType?.toLowerCase() || type;
          result.data = result;
        }
      } else {
        // Fall back to legacy validation endpoint
        const res = await apiRequest('POST', '/api/qr/validate', { qrData, type, businessId });
        result = await res.json();
      }
      
      setScanResult(result);
      
      setScanHistory(prev => [{ 
        type: result.type || type, 
        code: qrData.slice(0, 30) + (qrData.length > 30 ? '...' : ''), 
        valid: result.valid, 
        timestamp: new Date() 
      }, ...prev.slice(0, 9)]);
      
      if (result.valid) {
        toast({ title: "Valid QR Code", description: `${result.type || type} validated successfully` });
      } else {
        toast({ title: "Invalid QR Code", description: result.message || result.error || "Code not recognized", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to validate QR code", variant: "destructive" });
      setScanResult({ valid: false, message: "Validation failed" });
    } finally {
      setIsValidating(false);
    }
  };

  const startCamera = async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsCameraActive(true);
      
      scanIntervalRef.current = window.setInterval(() => {
        scanFrame();
      }, 500);
    } catch (error: any) {
      setCameraError(error.message || 'Could not access camera');
      toast({ title: "Camera Error", description: "Could not access camera. Please check permissions.", variant: "destructive" });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setIsCameraActive(false);
  };

  const scanFrame = () => {
    if (!videoRef.current || !canvasRef.current || isValidating) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx || video.videoWidth === 0) return;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert'
    });
    
    if (code && code.data) {
      stopCamera();
      validateQRCode(code.data, scanType);
    }
  };

  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const markTicketUsed = async (ticketId: number) => {
    try {
      const res = await apiRequest('POST', `/api/tickets/${ticketId}/use`);
      await res.json();
      toast({ title: "Ticket Marked as Used", description: "Entry has been recorded" });
      setScanResult({ ...scanResult, data: { ...scanResult.data, isUsed: true, status: 'USED' } });
    } catch (error: any) {
      toast({ title: "Error", description: error?.message || "Failed to mark ticket as used", variant: "destructive" });
    }
  };

  const handleManualSubmit = () => {
    if (!manualCode.trim()) return;
    validateQRCode(manualCode.trim(), scanType);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            QR Code Scanner
          </CardTitle>
          <CardDescription>
            Scan customer QR codes for tickets, pool shares, challenges, and products
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Scan Type Selection */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button
              variant={scanType === 'ticket' ? 'default' : 'outline'}
              onClick={() => setScanType('ticket')}
              className="flex items-center gap-2"
            >
              <Receipt className="h-4 w-4" />
              Tickets
            </Button>
            <Button
              variant={scanType === 'pool' ? 'default' : 'outline'}
              onClick={() => setScanType('pool')}
              className="flex items-center gap-2"
            >
              <Users className="h-4 w-4" />
              Pool Shares
            </Button>
            <Button
              variant={scanType === 'challenge' ? 'default' : 'outline'}
              onClick={() => setScanType('challenge')}
              className="flex items-center gap-2"
            >
              <Trophy className="h-4 w-4" />
              Challenges
            </Button>
            <Button
              variant={scanType === 'product' ? 'default' : 'outline'}
              onClick={() => setScanType('product')}
              className="flex items-center gap-2"
            >
              <Package className="h-4 w-4" />
              Products
            </Button>
          </div>

          {/* Camera Scanner */}
          <div className="border-2 rounded-lg overflow-hidden bg-black relative">
            {isCameraActive ? (
              <>
                <video 
                  ref={videoRef} 
                  className="w-full aspect-video object-cover"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-48 h-48 border-2 border-white/50 rounded-lg" />
                </div>
                <Button 
                  variant="destructive" 
                  size="sm" 
                  className="absolute bottom-4 right-4"
                  onClick={stopCamera}
                >
                  Stop Camera
                </Button>
              </>
            ) : (
              <div className="p-8 text-center bg-muted/30">
                <Camera className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-semibold mb-2">Camera Scanner</h3>
                {cameraError ? (
                  <p className="text-sm text-red-500 mb-4">{cameraError}</p>
                ) : (
                  <p className="text-sm text-muted-foreground mb-4">
                    Click to activate camera and scan QR codes
                  </p>
                )}
                <Button onClick={startCamera}>
                  <Camera className="h-4 w-4 mr-2" />
                  Start Camera
                </Button>
              </div>
            )}
          </div>

          {/* Manual Entry */}
          <div className="space-y-3">
            <Label>Or enter code manually</Label>
            <div className="flex gap-2">
              <Input
                placeholder={`Enter ${scanType} code...`}
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleManualSubmit()}
              />
              <Button 
                onClick={handleManualSubmit}
                disabled={isValidating || !manualCode.trim()}
              >
                {isValidating ? (
                  <div className="h-4 w-4 border-2 border-white border-t-transparent animate-spin rounded-full" />
                ) : (
                  'Validate'
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scan Result */}
      {scanResult && (
        <Card className={scanResult.valid ? 'border-green-500' : 'border-red-500'}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {scanResult.valid ? (
                <>
                  <div className="h-8 w-8 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center">
                    <Eye className="h-4 w-4 text-green-600" />
                  </div>
                  Valid {scanResult.type}
                </>
              ) : (
                <>
                  <div className="h-8 w-8 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center">
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                  </div>
                  Invalid Code
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {scanResult.valid && scanResult.type === 'ticket' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Event</p>
                    <p className="font-medium">{scanResult.data?.eventTitle || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Ticket #</p>
                    <p className="font-medium">{scanResult.data?.ticketNumber || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Date</p>
                    <p className="font-medium">{scanResult.data?.eventDate ? new Date(scanResult.data.eventDate).toLocaleDateString() : 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge variant={scanResult.data?.isUsed ? 'secondary' : 'default'}>
                      {scanResult.data?.isUsed ? 'USED' : scanResult.data?.status}
                    </Badge>
                  </div>
                </div>
                {!scanResult.data?.isUsed && (
                  <Button 
                    className="w-full" 
                    onClick={() => markTicketUsed(scanResult.data?.id)}
                  >
                    Mark as Used - Allow Entry
                  </Button>
                )}
                {scanResult.data?.isUsed && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Ticket Already Used</AlertTitle>
                    <AlertDescription>This ticket has already been scanned for entry.</AlertDescription>
                  </Alert>
                )}
              </div>
            )}

            {scanResult.valid && scanResult.type === 'pool' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Pool Code</p>
                    <p className="font-medium">{scanResult.data?.poolCode || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge>{scanResult.data?.status}</Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total Amount</p>
                    <p className="font-medium">${parseFloat(scanResult.data?.totalAmount || '0').toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Collected</p>
                    <p className="font-medium">${parseFloat(scanResult.data?.collectedAmount || '0').toFixed(2)}</p>
                  </div>
                </div>
              </div>
            )}

            {scanResult.valid && (scanResult.type === 'challenge' || scanResult.type === 'product') && (
              <div className="text-sm">
                <p className="text-muted-foreground">Code Data</p>
                <p className="font-medium font-mono">{scanResult.data?.qrData}</p>
              </div>
            )}

            {!scanResult.valid && (
              <p className="text-sm text-muted-foreground">{scanResult.message || "The scanned code is not valid or not recognized."}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Scans */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Scans</CardTitle>
          <CardDescription>Last 10 scans from this session</CardDescription>
        </CardHeader>
        <CardContent>
          {scanHistory.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Eye className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">No scans yet</p>
              <p className="text-xs mt-1">Scan history will appear here</p>
            </div>
          ) : (
            <div className="space-y-2">
              {scanHistory.map((scan, index) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      scan.valid ? 'bg-green-100 dark:bg-green-900/50' : 'bg-red-100 dark:bg-red-900/50'
                    }`}>
                      {scan.valid ? (
                        <Eye className="h-4 w-4 text-green-600" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-sm capitalize">{scan.type}</p>
                      <p className="text-xs text-muted-foreground font-mono">{scan.code}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={scan.valid ? 'default' : 'destructive'} className="text-xs">
                      {scan.valid ? 'Valid' : 'Invalid'}
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {scan.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Credit Transaction History Component
function CreditTransactionHistory({ businessId }: { businessId: number }) {
  const { data: transactions = [], isLoading } = useQuery<Array<{
    id: number;
    amount: string;
    transactionType: 'CREDIT' | 'DEBIT';
    origin: string;
    description: string;
    createdAt: string;
  }>>({
    queryKey: ['/api/business/credits', businessId, 'transactions'],
    queryFn: async () => {
      const res = await fetch(`/api/business/credits/${businessId}/transactions?limit=20`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  if (isLoading) {
    return (
      <div className="mt-6">
        <h3 className="font-semibold mb-4">Transaction History</h3>
        <div className="animate-pulse space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-12 bg-muted rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="mt-6">
        <h3 className="font-semibold mb-4">Transaction History</h3>
        <div className="text-center py-6 text-muted-foreground border rounded-lg">
          <Receipt className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No transactions yet</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <h3 className="font-semibold mb-4">Transaction History</h3>
      <div className="space-y-2">
        {transactions.map((transaction) => (
          <div 
            key={transaction.id} 
            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
            data-testid={`credit-transaction-${transaction.id}`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                transaction.transactionType === 'CREDIT' 
                  ? 'bg-emerald-100 dark:bg-emerald-900/50' 
                  : 'bg-red-100 dark:bg-red-900/50'
              }`}>
                {transaction.transactionType === 'CREDIT' ? (
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Receipt className="h-4 w-4 text-red-600" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium">{transaction.description}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(transaction.createdAt).toLocaleDateString()} at {new Date(transaction.createdAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
            <div className={`font-semibold ${
              transaction.transactionType === 'CREDIT' ? 'text-emerald-600' : 'text-red-600'
            }`}>
              {transaction.transactionType === 'CREDIT' ? '+' : '-'}${parseFloat(transaction.amount).toFixed(2)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}