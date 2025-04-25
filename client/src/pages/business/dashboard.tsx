import * as React from "react";
import { useLanguage } from "@/hooks/use-language";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation } from "wouter";

export const BusinessDashboard: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { currentUser, isLoading, logout } = useFirebaseAuth();
  const [, setLocation] = useLocation();
  const [orders, setOrders] = React.useState([]);
  const [analytics, setAnalytics] = React.useState(null);
  const [activeTab, setActiveTab] = React.useState("orders");

  // Redirect if not authenticated
  React.useEffect(() => {
    if (!isLoading && !currentUser) {
      setLocation("/business/auth");
    }
  }, [currentUser, isLoading, setLocation]);

  // Handle sign out
  const handleSignOut = async () => {
    try {
      // Use the logout function from the useFirebaseAuth hook
      await logout();
      toast({
        title: t('success'),
        description: t('business.dashboard.signedOut'),
      });
      setLocation("/business/auth");
    } catch (error) {
      console.error(error);
      toast({
        title: t('error'),
        description: t('business.dashboard.signOutFailed'),
        variant: "destructive"
      });
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="container mx-auto p-4 flex justify-center items-center h-screen">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p>{t('business.dashboard.loading')}</p>
        </div>
      </div>
    );
  }

  // Main dashboard content
  return (
    <div className="container mx-auto p-4 mb-20">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">{t('business.dashboard.title')}</h1>
          <p className="text-muted-foreground">
            {t('business.dashboard.welcome')}, {currentUser?.displayName || currentUser?.email}
          </p>
        </div>
        <Button variant="outline" onClick={handleSignOut}>
          {t('business.dashboard.signOut')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xl">{t('business.dashboard.totalOrders')}</CardTitle>
            <CardDescription>{t('business.dashboard.todayStats')}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">0</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xl">{t('business.dashboard.revenue')}</CardTitle>
            <CardDescription>{t('business.dashboard.todayStats')}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">$0.00</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xl">{t('business.dashboard.customers')}</CardTitle>
            <CardDescription>{t('business.dashboard.todayStats')}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">0</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="orders" className="w-full" onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="orders">{t('business.dashboard.tabs.orders')}</TabsTrigger>
          <TabsTrigger value="analytics">{t('business.dashboard.tabs.analytics')}</TabsTrigger>
          <TabsTrigger value="profile">{t('business.dashboard.tabs.profile')}</TabsTrigger>
        </TabsList>
        
        <TabsContent value="orders" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.dashboard.recentOrders')}</CardTitle>
              <CardDescription>
                {t('business.dashboard.recentOrdersDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {orders && orders.length > 0 ? (
                <div className="rounded-md border">
                  <div className="bg-muted px-4 py-2 grid grid-cols-5 font-medium">
                    <div>{t('business.dashboard.orderNumber')}</div>
                    <div>{t('business.dashboard.customer')}</div>
                    <div>{t('business.dashboard.date')}</div>
                    <div>{t('business.dashboard.status')}</div>
                    <div>{t('business.dashboard.total')}</div>
                  </div>
                  {/* Order rows would go here */}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>{t('business.dashboard.noOrders')}</p>
                  <Button variant="outline" className="mt-4">
                    {t('business.dashboard.refreshData')}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="analytics" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.dashboard.analytics')}</CardTitle>
              <CardDescription>
                {t('business.dashboard.analyticsDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[300px] flex items-center justify-center">
              <p className="text-muted-foreground">{t('business.dashboard.comingSoon')}</p>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.dashboard.businessProfile')}</CardTitle>
              <CardDescription>
                {t('business.dashboard.businessProfileDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium mb-2">{t('business.dashboard.businessContact')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-muted-foreground">
                        {t('business.dashboard.email')}
                      </p>
                      <p>{currentUser?.email || '-'}</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-muted-foreground">
                        {t('business.dashboard.phone')}
                      </p>
                      <p>-</p>
                    </div>
                  </div>
                </div>
                <Button variant="outline">
                  {t('business.dashboard.editProfile')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default BusinessDashboard;