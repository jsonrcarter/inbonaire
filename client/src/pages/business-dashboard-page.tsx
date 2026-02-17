import * as React from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useUrlTab } from "@/hooks/use-url-tab";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import jsQR from "jsqr";
import QRCode from "qrcode";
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
  PieChart,
  Activity,
  QrCode,
  Download,
  Copy
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { BusinessUpload } from "@/components/business/business-upload";
import { ServiceDashboard } from "@/components/business/service-dashboard";
import { RestaurantDashboard } from "@/components/business/restaurant-dashboard";
import { RetailDashboard } from "@/components/business/retail-dashboard";
import { RestaurantPOS } from "@/components/business/pos/restaurant-pos-new";
import { format, subDays, startOfDay, isToday } from "date-fns";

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
import { StaffManagementTab } from "@/components/business/staff-management-tab";
import { BusinessOrderSettings } from "@/components/business-order-settings";
import BusinessChallengeManager from "@/components/business-challenge-manager";
import { BusinessManagementTabs } from "@/components/business/management-tabs";
import { SpecialOffersManager } from "@/components/business/special-offers-manager";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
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

function BusinessAnalyticsTab({ businessId }: { businessId: number }) {
  const { data: orders = [] } = useQuery<any[]>({
    queryKey: ['/api/business/orders', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/orders/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  const totalRevenue = orders.reduce((sum: number, o: any) => sum + (Number(o.total) || Number(o.totalAmount) || 0), 0);
  const totalOrders = orders.length;
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const customerCount = new Set(orders.map((o: any) => o.customerId || o.userId).filter(Boolean)).size;

  const statusCounts: Record<string, number> = {
    PENDING: 0, CONFIRMED: 0, PREPARING: 0, READY: 0, COMPLETED: 0, CANCELLED: 0,
  };
  orders.forEach((o: any) => {
    if (o.status && statusCounts[o.status] !== undefined) {
      statusCounts[o.status]++;
    }
  });

  const statusColors: Record<string, string> = {
    PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    PREPARING: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    READY: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    COMPLETED: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
    CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };

  const recentOrders = [...orders]
    .sort((a: any, b: any) => new Date(b.createdAt || b.orderDate || 0).getTime() - new Date(a.createdAt || a.orderDate || 0).getTime())
    .slice(0, 10);

  const last7Days = React.useMemo(() => {
    const days: { label: string; revenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const day = subDays(new Date(), i);
      const dayStart = startOfDay(day);
      const dayEnd = new Date(dayStart.getTime() + 86400000);
      const dayRevenue = orders
        .filter((o: any) => {
          const d = new Date(o.createdAt || o.orderDate || 0);
          return d >= dayStart && d < dayEnd;
        })
        .reduce((sum: number, o: any) => sum + (Number(o.total) || Number(o.totalAmount) || 0), 0);
      days.push({ label: format(day, "EEE MM/dd"), revenue: dayRevenue });
    }
    return days;
  }, [orders]);

  const maxDayRevenue = Math.max(...last7Days.map(d => d.revenue), 1);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">Total Revenue</p>
                <p className="text-2xl font-bold">${totalRevenue.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground mt-1">All time</p>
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
                <p className="text-sm text-muted-foreground font-medium">Total Orders</p>
                <p className="text-2xl font-bold">{totalOrders}</p>
                <p className="text-xs text-muted-foreground mt-1">All time</p>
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
                <p className="text-sm text-muted-foreground font-medium">Avg Order Value</p>
                <p className="text-2xl font-bold">${avgOrderValue.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground mt-1">Per order</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-orange-600 dark:text-orange-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">Customer Count</p>
                <p className="text-2xl font-bold">{customerCount}</p>
                <p className="text-xs text-muted-foreground mt-1">Unique customers</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Orders by Status</CardTitle>
          <CardDescription>Breakdown of all orders by their current status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {Object.entries(statusCounts).map(([status, count]) => (
              <div key={status} className="flex items-center gap-2">
                <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${statusColors[status]}`}>
                  {status}: {count}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Orders</CardTitle>
          <CardDescription>Latest 10 orders</CardDescription>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-20" />
              <p>No orders yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left p-3 font-medium">Order #</th>
                    <th className="text-left p-3 font-medium">Customer</th>
                    <th className="text-left p-3 font-medium">Items</th>
                    <th className="text-left p-3 font-medium">Total</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="text-left p-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {recentOrders.map((order: any) => (
                    <tr key={order.id}>
                      <td className="p-3 font-mono text-xs">#{order.id}</td>
                      <td className="p-3">{order.customerName || order.customerId || "—"}</td>
                      <td className="p-3">{order.items?.length || order.itemCount || "—"}</td>
                      <td className="p-3 font-medium">${(Number(order.total) || Number(order.totalAmount) || 0).toFixed(2)}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[order.status] || "bg-gray-100 text-gray-800"}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="p-3 text-muted-foreground text-xs">
                        {order.createdAt || order.orderDate
                          ? format(new Date(order.createdAt || order.orderDate), "MMM dd, yyyy")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Revenue by Day</CardTitle>
          <CardDescription>Last 7 days of revenue</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {last7Days.map((day, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-24 shrink-0">{day.label}</span>
                <div className="flex-1 h-6 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary/80 rounded-full transition-all"
                    style={{ width: `${Math.max((day.revenue / maxDayRevenue) * 100, day.revenue > 0 ? 3 : 0)}%` }}
                  />
                </div>
                <span className="text-xs font-medium w-20 text-right">${day.revenue.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CustomerQRCodeSection({ businessId, businessName }: { businessId?: number, businessName?: string }) {
  const [qrCodeUrl, setQrCodeUrl] = React.useState<string>("");
  const { toast } = useToast();
  
  const tabUrl = businessId ? `${window.location.origin}/start-tab/${businessId}` : "";
  
  React.useEffect(() => {
    if (tabUrl) {
      QRCode.toDataURL(tabUrl, { 
        width: 300,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' }
      }).then(setQrCodeUrl).catch(console.error);
    }
  }, [tabUrl]);

  const handleDownloadQR = () => {
    if (!qrCodeUrl) return;
    const link = document.createElement('a');
    link.download = `${businessName || 'business'}-order-qr.png`;
    link.href = qrCodeUrl;
    link.click();
    toast({ title: "QR Code Downloaded" });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(tabUrl);
    toast({ title: "Link Copied", description: "Share this link with customers" });
  };

  if (!businessId) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>No business selected</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 items-center">
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        {qrCodeUrl ? (
          <img src={qrCodeUrl} alt="Customer Order QR Code" className="w-48 h-48" />
        ) : (
          <div className="w-48 h-48 bg-muted animate-pulse rounded" />
        )}
      </div>
      <div className="flex-1 space-y-4">
        <div>
          <h4 className="font-medium mb-1">How it works:</h4>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            <li>Customer scans QR code with their phone</li>
            <li>They log in and start their own tab</li>
            <li>They can browse menu and add items</li>
            <li>Friends can join with the pool code to split the bill</li>
          </ol>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleDownloadQR} disabled={!qrCodeUrl}>
            <Download className="h-4 w-4 mr-2" />
            Download QR
          </Button>
          <Button variant="outline" onClick={handleCopyLink}>
            <Copy className="h-4 w-4 mr-2" />
            Copy Link
          </Button>
        </div>
        <div className="text-xs text-muted-foreground break-all">
          <span className="font-medium">Direct Link:</span> {tabUrl}
        </div>
      </div>
    </div>
  );
}

export default function BusinessDashboardPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading, error, hasBusinessAccount } = useBusinessAccount();
  const urlTab = useUrlTab();
  const [activeTab, setActiveTab] = React.useState("overview");
  const { toast } = useToast();
  const [challenges, setChallenges] = React.useState<Challenge[]>([]);

  const { data: businessOrders = [] } = useQuery<any[]>({
    queryKey: ['/api/business/orders', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/business/orders/${business!.id}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!business?.id
  });

  const todaysRevenue = React.useMemo(() => {
    return businessOrders
      .filter((o: any) => {
        try { return isToday(new Date(o.createdAt || o.orderDate)); } catch { return false; }
      })
      .reduce((sum: number, o: any) => sum + (Number(o.total) || Number(o.totalAmount) || 0), 0);
  }, [businessOrders]);

  const activeCustomerCount = React.useMemo(() => {
    const ids = new Set(businessOrders.map((o: any) => o.customerId || o.userId).filter(Boolean));
    return ids.size;
  }, [businessOrders]);

  const pendingOrderCount = React.useMemo(() => {
    return businessOrders.filter((o: any) => o.status === 'PENDING').length;
  }, [businessOrders]);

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
    "Local Soul Food", "Fine Dining", "International", "Fast Food", "Food Truck", "Home Kitchen", "Bakery"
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

  const quickActions = [
    { label: "New Menu Item", icon: Plus, color: "text-blue-600", action: () => setActiveTab("marketing") },
    { label: "Create Post", icon: Megaphone, color: "text-purple-600", action: () => setActiveTab("marketing") },
  ];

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
                    <TabsTrigger value="staff" className="flex items-center gap-2 px-4" data-testid="tab-my-team">
                      <Users className="h-4 w-4" />
                      <span>My Team</span>
                    </TabsTrigger>
                    <TabsTrigger value="overview" className="flex items-center gap-2 px-4" data-testid="tab-overview">
                      <Store className="h-4 w-4" />
                      <span>Overview</span>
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
                          <p className="text-2xl font-bold">${todaysRevenue.toFixed(2)}</p>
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
                          <p className="text-sm text-muted-foreground font-medium">Active Customers</p>
                          <p className="text-2xl font-bold">{activeCustomerCount}</p>
                          <p className="text-xs text-muted-foreground mt-1">From orders</p>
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

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground font-medium">Pending Orders</p>
                          <p className="text-2xl font-bold">{pendingOrderCount}</p>
                          <p className="text-xs text-muted-foreground mt-1">Awaiting action</p>
                        </div>
                        <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                          <ShoppingCart className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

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

                {/* Customer QR Code Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <QrCode className="h-5 w-5 text-primary" />
                      Customer Order QR Code
                    </CardTitle>
                    <CardDescription>
                      Let customers scan this QR code to start their own tab and place orders
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <CustomerQRCodeSection businessId={business?.id} businessName={business?.name} />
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

              {/* MARKETING TAB */}
              <TabsContent value="marketing" className="space-y-6 mt-6">
                <Tabs defaultValue="campaigns" className="w-full">
                  <TabsList className="mb-4">
                    <TabsTrigger value="campaigns">Promotions</TabsTrigger>
                    <TabsTrigger value="gallery">Photo Gallery</TabsTrigger>
                    <TabsTrigger value="upload">Upload Center</TabsTrigger>
                    <TabsTrigger value="profile-media">Profile Media</TabsTrigger>
                  </TabsList>

                  <TabsContent value="campaigns" className="space-y-6">
                    {/* Special Offers Manager - $3/day paid to inBonaire */}
                    <SpecialOffersManager businessId={business?.id || 0} />

                    <div className="grid md:grid-cols-3 gap-6 mt-8">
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
                          <Button variant="outline" className="w-full" onClick={() => setActiveTab("marketing")}>Create Deal</Button>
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
                          <Button variant="outline" className="w-full" onClick={() => setActiveTab("marketing")}>Set Happy Hour</Button>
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
                          <Button variant="outline" className="w-full" onClick={() => setActiveTab("marketing")}>Create Post</Button>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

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
                          <Button variant="outline" onClick={() => setActiveTab("media")}>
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
                              <Button variant="outline" size="sm" className="w-full" onClick={() => { toast({ title: "Upload Logo", description: "Use the Media tab to upload your logo" }); setActiveTab("media"); }}>Upload</Button>
                            </CardContent>
                          </Card>
                          <Card className="border">
                            <CardContent className="p-4 text-center">
                              <div className="w-full h-20 mb-3 rounded-lg bg-muted flex items-center justify-center">
                                <Image className="h-10 w-10 text-muted-foreground" />
                              </div>
                              <h4 className="font-semibold mb-1">Cover Image</h4>
                              <p className="text-xs text-muted-foreground mb-3">Wide image, 1200x400px</p>
                              <Button variant="outline" size="sm" className="w-full" onClick={() => { toast({ title: "Upload Cover Image", description: "Use the Media tab to upload your cover image" }); setActiveTab("media"); }}>Upload</Button>
                            </CardContent>
                          </Card>
                          <Card className="border">
                            <CardContent className="p-4 text-center">
                              <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
                                <ChefHat className="h-10 w-10 text-muted-foreground" />
                              </div>
                              <h4 className="font-semibold mb-1">Chef Photo</h4>
                              <p className="text-xs text-muted-foreground mb-3">Portrait image, 400x500px</p>
                              <Button variant="outline" size="sm" className="w-full" onClick={() => { toast({ title: "Upload Chef Photo", description: "Use the Media tab to upload the chef photo" }); setActiveTab("media"); }}>Upload</Button>
                            </CardContent>
                          </Card>
                        </div>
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
                    <TabsTrigger value="challenges">My Challenges</TabsTrigger>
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
                    <BusinessBookingsPanel businessId={business?.id} />
                  </TabsContent>

                  <TabsContent value="insights">
                    <Card>
                      <CardHeader>
                        <CardTitle>Customer Insights</CardTitle>
                        <CardDescription>Understand your customer behavior</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-center py-12 text-muted-foreground">
                          <BarChart3 className="h-16 w-16 mx-auto mb-4 opacity-50" />
                          <h3 className="text-lg font-semibold mb-2">No Data Available</h3>
                          <p className="text-sm">Insights will appear as you get more customers</p>
                        </div>
                      </CardContent>
                    </Card>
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
                </Tabs>
              </TabsContent>

              {/* SCANNER TAB */}
              <TabsContent value="scanner" className="space-y-6 mt-6">
                <QRScannerSection businessId={business?.id} />
              </TabsContent>

              {/* MY TEAM TAB - Staff Management for all business types */}
              <TabsContent value="staff" className="space-y-6 mt-6">
                <StaffManagementTab />
              </TabsContent>

              <TabsContent value="analytics" className="space-y-6 mt-6">
                {business?.id ? (
                  <BusinessAnalyticsTab businessId={business.id} />
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <BarChart3 className="h-12 w-12 mx-auto mb-2 opacity-20" />
                    <p>No business data available</p>
                  </div>
                )}
              </TabsContent>

              {/* SETTINGS TAB */}
              <TabsContent value="settings" className="space-y-6 mt-6">
                <div className="space-y-6">
                  {/* Vacation Mode Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5" />
                        Vacation Mode
                      </CardTitle>
                      <CardDescription>
                        Temporarily mark your business as closed. Customers will see that you're on vacation.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <VacationModeControl businessId={businessAccount?.id} />
                    </CardContent>
                  </Card>

                  {/* Business Info Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Building2 className="h-5 w-5" />
                        Business Information
                      </CardTitle>
                      <CardDescription>
                        Your business details and account information
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Business Name</Label>
                          <p className="text-base font-medium">{business?.name || 'N/A'}</p>
                        </div>
                        <Separator />
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Business Type</Label>
                          <p className="text-base font-medium">{business?.businessType || 'N/A'}</p>
                        </div>
                        <Separator />
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Created Date</Label>
                          <p className="text-base font-medium">
                            {business?.createdAt 
                              ? new Date(business.createdAt).toLocaleDateString()
                              : 'N/A'
                            }
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      )}
    </div>
  );
}

function BusinessBookingsPanel({ businessId }: { businessId?: number }) {
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const { toast } = useToast();
  
  const { data: bookings = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/bookings/business', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/bookings/business/${businessId}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch bookings');
      return res.json();
    },
    enabled: !!businessId,
  });

  const filteredBookings = statusFilter === 'ALL' 
    ? bookings 
    : bookings.filter((b: any) => b.status === statusFilter);

  const pendingCount = bookings.filter((b: any) => b.status === 'PENDING').length;
  const confirmedCount = bookings.filter((b: any) => b.status === 'CONFIRMED').length;
  const completedCount = bookings.filter((b: any) => b.status === 'COMPLETED').length;
  const cancelledCount = bookings.filter((b: any) => b.status === 'CANCELLED').length;

  const handleStatusUpdate = async (bookingId: number, newStatus: string) => {
    try {
      await apiRequest("PATCH", `/api/bookings/${bookingId}/status`, { status: newStatus });
      queryClient.invalidateQueries({ queryKey: ['/api/bookings/business', businessId] });
      toast({
        title: `Booking ${newStatus.toLowerCase()}`,
        description: `The appointment has been ${newStatus.toLowerCase()}.`,
      });
    } catch (err) {
      toast({
        title: "Update Failed",
        description: "Could not update the booking status.",
        variant: "destructive",
      });
    }
  };

  const formatBookingDate = (booking: any) => {
    const dateStr = booking.startTime;
    if (!dateStr) return 'Date TBD';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatBookingTime = (booking: any) => {
    const dateStr = booking.startTime;
    if (!dateStr) return 'Time TBD';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bookings & Appointments</CardTitle>
        <CardDescription>Manage incoming bookings and appointment requests</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 text-center">
            <p className="text-2xl font-bold text-yellow-600">{pendingCount}</p>
            <p className="text-xs text-yellow-600 font-medium">Pending</p>
          </div>
          <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-center">
            <p className="text-2xl font-bold text-green-600">{confirmedCount}</p>
            <p className="text-xs text-green-600 font-medium">Confirmed</p>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-center">
            <p className="text-2xl font-bold text-blue-600">{completedCount}</p>
            <p className="text-xs text-blue-600 font-medium">Completed</p>
          </div>
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-center">
            <p className="text-2xl font-bold text-red-600">{cancelledCount}</p>
            <p className="text-xs text-red-600 font-medium">Cancelled</p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'default' : 'outline'}
              onClick={() => setStatusFilter(status)}
              className="text-xs"
            >
              {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
              {status === 'PENDING' && pendingCount > 0 && (
                <Badge className="ml-1 h-5 px-1.5 text-xs" variant="secondary">{pendingCount}</Badge>
              )}
            </Button>
          ))}
        </div>

        <Separator />

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 border rounded-lg animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-muted rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-sm font-medium">
              {statusFilter === 'ALL' ? 'No bookings yet' : `No ${statusFilter.toLowerCase()} bookings`}
            </p>
            <p className="text-xs mt-1">Bookings from customers will appear here</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {filteredBookings.map((booking: any) => {
              const isPast = booking.startTime ? new Date(booking.startTime) < new Date() : false;
              
              return (
                <div 
                  key={booking.id}
                  className={`p-4 border rounded-lg ${isPast ? 'opacity-70' : ''} ${
                    booking.status === 'PENDING' ? 'border-yellow-300 bg-yellow-50/50 dark:bg-yellow-900/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm">{booking.fullName}</p>
                        <Badge 
                          variant={
                            booking.status === 'CONFIRMED' ? 'default' : 
                            booking.status === 'PENDING' ? 'secondary' : 
                            booking.status === 'CANCELLED' ? 'destructive' : 'outline'
                          }
                          className="text-[10px] h-5"
                        >
                          {booking.status}
                        </Badge>
                      </div>
                      
                      {booking.serviceName && (
                        <p className="text-xs font-medium text-primary mb-1">{booking.serviceName}</p>
                      )}
                      
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatBookingDate(booking)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatBookingTime(booking)}
                        </span>
                        {booking.staffName && (
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {booking.staffName}
                          </span>
                        )}
                        {booking.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {booking.phone}
                          </span>
                        )}
                      </div>

                      {booking.totalAmount && Number(booking.totalAmount) > 0 && (
                        <p className="text-xs font-medium text-green-600 mt-1">
                          ${Number(booking.totalAmount).toFixed(2)}
                        </p>
                      )}

                      {booking.notes && (
                        <p className="text-xs text-muted-foreground mt-1 italic">"{booking.notes}"</p>
                      )}
                    </div>

                    {booking.status === 'PENDING' && (
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="default"
                          className="h-8 text-xs bg-green-600 hover:bg-green-700"
                          onClick={() => handleStatusUpdate(booking.id, 'CONFIRMED')}
                        >
                          Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8 text-xs"
                          onClick={() => handleStatusUpdate(booking.id, 'CANCELLED')}
                        >
                          Reject
                        </Button>
                      </div>
                    )}

                    {booking.status === 'CONFIRMED' && !isPast && (
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => handleStatusUpdate(booking.id, 'COMPLETED')}
                        >
                          Complete
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleStatusUpdate(booking.id, 'CANCELLED')}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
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
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setIsCameraActive(true);
        startScanning();
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError(err.message || "Failed to access camera");
      toast({ title: "Camera Error", description: "Please ensure camera permissions are granted", variant: "destructive" });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (scanIntervalRef.current) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startScanning = () => {
    if (scanIntervalRef.current) window.clearInterval(scanIntervalRef.current);
    
    scanIntervalRef.current = window.setInterval(() => {
      if (videoRef.current && canvasRef.current && isCameraActive) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (context && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.height = video.videoHeight;
          canvas.width = video.videoWidth;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });
          
          if (code) {
            stopCamera();
            validateQRCode(code.data, scanType);
          }
        }
      }
    }, 500);
  };

  React.useEffect(() => {
    return () => stopCamera();
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              QR Scanner
            </CardTitle>
            <CardDescription>Scan customer QR codes for tickets, payments, or challenges</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button 
                variant={scanType === 'ticket' ? 'default' : 'outline'} 
                size="sm" 
                onClick={() => setScanType('ticket')}
              >
                Tickets
              </Button>
              <Button 
                variant={scanType === 'product' ? 'default' : 'outline'} 
                size="sm" 
                onClick={() => setScanType('product')}
              >
                Products
              </Button>
              <Button 
                variant={scanType === 'challenge' ? 'default' : 'outline'} 
                size="sm" 
                onClick={() => setScanType('challenge')}
              >
                Challenges
              </Button>
            </div>

            <div className="aspect-square relative rounded-xl overflow-hidden bg-black border-2 border-dashed border-muted-foreground/25">
              {isCameraActive ? (
                <>
                  <video ref={videoRef} className="w-full h-full object-cover" playsInline />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute inset-0 border-2 border-primary/50 m-12 pointer-events-none rounded-lg animate-pulse" />
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
                  <Camera className="h-12 w-12 mb-4 opacity-20" />
                  {cameraError ? (
                    <p className="text-destructive text-sm mb-4">{cameraError}</p>
                  ) : (
                    <p className="text-sm mb-4">Camera is inactive</p>
                  )}
                  <Button onClick={startCamera}>
                    <Camera className="h-4 w-4 mr-2" />
                    Activate Camera
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Manual Entry</Label>
              <div className="flex gap-2">
                <Input 
                  placeholder="Enter code manually..." 
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
                <Button 
                  disabled={!manualCode || isValidating}
                  onClick={() => validateQRCode(manualCode, scanType)}
                >
                  Validate
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Validation Result</CardTitle>
            </CardHeader>
            <CardContent>
              {isValidating ? (
                <div className="flex flex-col items-center py-12">
                  <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                  <p className="text-muted-foreground animate-pulse">Validating Code...</p>
                </div>
              ) : scanResult ? (
                <div className={`p-6 rounded-xl border-2 ${scanResult.valid ? 'bg-green-50/50 border-green-200 dark:bg-green-950/20 dark:border-green-800' : 'bg-destructive/5 border-destructive/20'}`}>
                  <div className="flex items-center gap-4 mb-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${scanResult.valid ? 'bg-green-100 text-green-600' : 'bg-destructive/10 text-destructive'}`}>
                      {scanResult.valid ? <Trophy className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
                    </div>
                    <div>
                      <h3 className={`text-lg font-bold ${scanResult.valid ? 'text-green-800 dark:text-green-300' : 'text-destructive'}`}>
                        {scanResult.valid ? 'Validation Successful' : 'Validation Failed'}
                      </h3>
                      <p className="text-sm text-muted-foreground">Type: {scanResult.type || scanType}</p>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    {scanResult.message && <p>{scanResult.message}</p>}
                    {scanResult.data && (
                      <pre className="mt-4 p-3 bg-background/50 rounded-lg text-xs overflow-auto max-h-40">
                        {JSON.stringify(scanResult.data, null, 2)}
                      </pre>
                    )}
                  </div>
                  <Button variant="outline" className="w-full mt-6" onClick={() => setScanResult(null)}>Clear Result</Button>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>Scan a code to see results</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Scans</CardTitle>
            </CardHeader>
            <CardContent>
              {scanHistory.length > 0 ? (
                <div className="space-y-3">
                  {scanHistory.map((scan, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-muted/50">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${scan.valid ? 'bg-green-500' : 'bg-destructive'}`} />
                        <div>
                          <p className="text-sm font-medium capitalize">{scan.type}</p>
                          <p className="text-xs text-muted-foreground font-mono">{scan.code}</p>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted-foreground">{scan.timestamp.toLocaleTimeString()}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p className="text-sm">No recent scans</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function CreditTransactionHistory({ businessId }: { businessId: number }) {
  const { data: transactions, isLoading } = useQuery<any[]>({
    queryKey: ['/api/business/credits', businessId, 'transactions'],
    queryFn: async () => {
      const res = await fetch(`/api/business/credits/${businessId}/transactions?limit=20`);
      if (!res.ok) throw new Error('Failed to fetch transactions');
      return res.json();
    }
  });

  if (isLoading) return <div className="animate-pulse h-40 bg-muted rounded-lg"></div>;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <Activity className="h-5 w-4" />
        Transaction History
      </h3>
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left p-3 font-medium">Date</th>
              <th className="text-left p-3 font-medium">Type</th>
              <th className="text-left p-3 font-medium">Amount</th>
              <th className="text-left p-3 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {transactions?.map((tx) => (
              <tr key={tx.id}>
                <td className="p-3 text-muted-foreground">
                  {new Date(tx.createdAt).toLocaleDateString()}
                </td>
                <td className="p-3">
                  <Badge variant={tx.transactionType === 'CREDIT' ? 'default' : 'secondary'}>
                    {tx.transactionType}
                  </Badge>
                </td>
                <td className={`p-3 font-medium ${tx.transactionType === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {tx.transactionType === 'CREDIT' ? '+' : '-'}${tx.amount}
                </td>
                <td className="p-3 text-muted-foreground">{tx.reason || tx.origin}</td>
              </tr>
            ))}
            {(!transactions || transactions.length === 0) && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-muted-foreground">
                  No transaction history found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function VacationModeControl({ businessId }: { businessId?: number }) {
  const { toast } = useToast();

  // Query to get current vacation status
  const { data: vacationData, isLoading: isLoadingStatus } = useQuery({
    queryKey: ['/api/business', businessId, 'vacation'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/vacation`);
      if (!res.ok) throw new Error('Failed to fetch vacation status');
      return res.json();
    },
    enabled: !!businessId,
  });

  // Mutation to update vacation status
  const vacationMutation = useMutation({
    mutationFn: async (isOnVacation: boolean) => {
      return await apiRequest("POST", `/api/business/${businessId}/vacation`, {
        isOnVacation,
      });
    },
    onSuccess: (_data, isOnVacation) => {
      queryClient.invalidateQueries({
        queryKey: ['/api/business', businessId, 'vacation'],
      });
      toast({
        title: "Vacation mode updated",
        description: isOnVacation
          ? "Your business is now marked as on vacation"
          : "Your business is now visible to customers",
      });
    },
    onError: () => {
      toast({
        title: "Failed to update vacation mode",
        variant: "destructive",
      });
    },
  });

  const handleToggleVacation = async (checked: boolean) => {
    vacationMutation.mutate(checked);
  };

  if (isLoadingStatus) {
    return (
      <div className="flex items-center gap-4">
        <div className="h-6 w-10 bg-muted rounded animate-pulse" />
        <div className="h-4 w-48 bg-muted rounded animate-pulse" />
      </div>
    );
  }

  const isOnVacation = vacationData?.isOnVacation || false;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Switch
            checked={isOnVacation}
            onCheckedChange={handleToggleVacation}
            disabled={vacationMutation.isPending}
          />
          <Label className="text-base font-medium">
            {isOnVacation ? "On Vacation" : "Business Open"}
          </Label>
        </div>
      </div>

      <div className="p-4 rounded-lg border">
        {isOnVacation ? (
          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">Your business is currently marked as on vacation</p>
              <p className="text-sm text-muted-foreground mt-1">
                Customers will see that you're temporarily closed and won't be able to place new orders.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <Store className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">Your business is active and visible to customers</p>
              <p className="text-sm text-muted-foreground mt-1">
                Customers can browse your business and place orders.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
