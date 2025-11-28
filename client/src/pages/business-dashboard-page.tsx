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
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Store, 
  Settings, 
  Lock, 
  Unlock, 
  Clock, 
  Heart, 
  Award, 
  Star, 
  Clock3, 
  ShieldCheck,
  Save,
  Edit,
  Eye,
  Coins,
  Calendar
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { BusinessUpload } from "@/components/business/business-upload";
import { ServiceDashboard } from "@/components/business/service-dashboard";
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";
import { UtensilsCrossed } from "lucide-react";
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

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
                <p className="text-muted-foreground">Manage your business</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {businessAccount?.subscriptionTier || "Basic Plan"}
              </Badge>
              <Button size="sm" onClick={() => navigate("/business-settings")}>
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
            </div>
          </div>

        <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="menu-items" data-testid="tab-menu-items">Menu Items</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Business Overview</CardTitle>
                <CardDescription>View your business performance at a glance</CardDescription>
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

                {/* Ad Credit Balance Card */}
                {creditInfo && (
                  <Card className="mt-4 border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 dark:border-emerald-800" data-testid="ad-credit-balance-card">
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
                            <p className="text-3xl font-bold text-emerald-800 dark:text-emerald-200" data-testid="credit-balance-amount">
                              ${creditInfo.balance}
                            </p>
                            {creditInfo.expiresAt && !creditInfo.isExpired && (
                              <div className="flex items-center gap-1 mt-1">
                                <Calendar className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                                  Expires: {new Date(creditInfo.expiresAt).toLocaleDateString()}
                                </p>
                              </div>
                            )}
                            {creditInfo.isExpired && (
                              <p className="text-xs text-red-500 mt-1">Credit expired</p>
                            )}
                          </div>
                        </div>
                        <div>
                          <Badge 
                            variant={creditInfo.hasCredit ? "default" : "secondary"}
                            className={creditInfo.hasCredit ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                          >
                            {creditInfo.hasCredit ? 'Active' : 'No Credit'}
                          </Badge>
                        </div>
                      </div>
                      {creditInfo.hasCredit && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-3">
                          Use your credits to promote your business with advertisements
                        </p>
                      )}
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>

            {/* Teams App Notice */}
            <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/30 dark:border-blue-800">
              <CardHeader>
                <CardTitle className="text-blue-800 dark:text-blue-200 flex items-center gap-2">
                  <Store className="h-5 w-5" />
                  Advanced Business Management
                </CardTitle>
                <CardDescription className="text-blue-700 dark:text-blue-300">
                  Access advanced features through inBonaire Teams
                </CardDescription>
              </CardHeader>
              <CardContent className="text-blue-700 dark:text-blue-300">
                <p className="mb-3">
                  For comprehensive business management, use the <strong>inBonaire Teams</strong> companion app to access:
                </p>
                <ul className="space-y-2 mb-4">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                    <span><strong>Inventory Management</strong> - Track stock levels, manage products, and get restock alerts</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                    <span><strong>Analytics Dashboard</strong> - Detailed insights, reports, and performance metrics</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                    <span><strong>Customer Relationship Program (CRP)</strong> - Loyalty programs and customer engagement</span>
                  </li>
                </ul>
                <p className="text-sm">
                  All data syncs automatically between inBonaire and Teams apps in real-time.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="menu-items">
            <MenuItemsTabContent businessAccount={businessAccount} />
          </TabsContent>

          <TabsContent value="orders">
            <Card>
              <CardHeader>
                <CardTitle>Recent Orders</CardTitle>
                <CardDescription>Manage your recent orders</CardDescription>
              </CardHeader>
              <CardContent>
                {/* Orders content will be implemented separately */}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="upload">
            <BusinessUpload business={business} businessAccount={businessAccount} />
          </TabsContent>
        </Tabs>
        </div>
      )}
    </div>
  );
}