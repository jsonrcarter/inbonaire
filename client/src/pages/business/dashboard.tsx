import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { signOutUser, getCurrentUserIdToken, isAuthenticated } from "@/lib/firebase";

export default function BusinessDashboard() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { t } = useLanguage();

  // Check if user is authenticated
  useEffect(() => {
    if (!isAuthenticated()) {
      navigate("/business/auth");
    }
  }, [navigate]);

  // Fetch business account data
  const { data: businessAccount, isLoading, error } = useQuery({
    queryKey: ["/api/business/account"],
    queryFn: async () => {
      const idToken = await getCurrentUserIdToken();
      if (!idToken) throw new Error("Not authenticated");
      
      const response = await fetch("/api/business/account", {
        headers: {
          "Authorization": `Bearer ${idToken}`
        }
      });
      
      if (!response.ok) {
        throw new Error("Failed to fetch business account");
      }
      
      return response.json();
    },
    retry: 1,
    enabled: isAuthenticated()
  });

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOutUser();
      toast({
        title: t("business.dashboard.signedOut"),
        description: t("business.dashboard.signedOutMessage"),
      });
      navigate("/business/auth");
    } catch (err) {
      console.error("Sign out error:", err);
      toast({
        variant: "destructive",
        title: t("business.dashboard.error"),
        description: t("business.dashboard.signOutError"),
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("business.dashboard.error")}</CardTitle>
            <CardDescription>{t("business.dashboard.errorLoading")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-red-500">{error instanceof Error ? error.message : t("business.dashboard.unknownError")}</p>
            <Button onClick={() => navigate("/business/auth")} className="mt-4">
              {t("business.dashboard.backToLogin")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">{t("business.dashboard.title")}</h1>
        <Button variant="outline" onClick={handleSignOut}>
          {t("business.dashboard.signOut")}
        </Button>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="overview">{t("business.dashboard.overview")}</TabsTrigger>
          <TabsTrigger value="orders">{t("business.dashboard.orders")}</TabsTrigger>
          <TabsTrigger value="analytics">{t("business.dashboard.analytics")}</TabsTrigger>
          <TabsTrigger value="settings">{t("business.dashboard.settings")}</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>{t("business.dashboard.recentOrders")}</CardTitle>
                <CardDescription>{t("business.dashboard.last24Hours")}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-bold">
                  {businessAccount?.recentOrdersCount || 0}
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>{t("business.dashboard.revenue")}</CardTitle>
                <CardDescription>{t("business.dashboard.thisMonth")}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-bold">
                  ${businessAccount?.monthlyRevenue || "0.00"}
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>{t("business.dashboard.unreadMessages")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-bold">
                  {businessAccount?.unreadMessagesCount || 0}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <CardTitle>{t("business.dashboard.ordersManagement")}</CardTitle>
              <CardDescription>{t("business.dashboard.ordersDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {t("business.dashboard.noOrders")}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle>{t("business.dashboard.analyticsTitle")}</CardTitle>
              <CardDescription>{t("business.dashboard.analyticsDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {t("business.dashboard.analyticsPlaceholder")}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>{t("business.dashboard.settingsTitle")}</CardTitle>
              <CardDescription>{t("business.dashboard.settingsDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium">{t("business.dashboard.businessName")}</h3>
                  <p>{businessAccount?.businessName || t("business.dashboard.notSet")}</p>
                </div>
                
                <div>
                  <h3 className="font-medium">{t("business.dashboard.email")}</h3>
                  <p>{businessAccount?.email || t("business.dashboard.notSet")}</p>
                </div>
                
                <div>
                  <h3 className="font-medium">{t("business.dashboard.subscription")}</h3>
                  <p>{businessAccount?.subscriptionPlan || t("business.dashboard.freePlan")}</p>
                </div>
                
                <Button variant="outline">
                  {t("business.dashboard.editProfile")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}