import { useEffect } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Store, ShoppingCart, BarChart2, MessageSquare, Settings, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function BusinessDashboardPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading, error, hasBusinessAccount } = useBusinessAccount();
  
  // Redirect if user is not authenticated or not a business account
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    } else if (user.role !== "BUSINESS") {
      navigate("/");
    }
  }, [user, navigate]);
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Business Dashboard" showSearch={false} />
        <div className="p-4">
          <Skeleton className="h-40 w-full rounded-lg mb-4" />
          <div className="grid grid-cols-2 gap-4 mb-4">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Business Dashboard" showSearch={false} />
        <div className="p-4">
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              There was a problem loading your business account information.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }
  
  if (!hasBusinessAccount) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Business Dashboard" showSearch={false} />
        <div className="p-4">
          <Alert>
            <Store className="h-4 w-4 mr-2" />
            <AlertTitle>Business Account Setup</AlertTitle>
            <AlertDescription>
              You need to complete your business profile setup to access the business features.
            </AlertDescription>
          </Alert>
          <Button 
            className="w-full mt-4"
            onClick={() => navigate("/business-setup")}
          >
            Complete Business Setup
          </Button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <AppHeader title="Business Dashboard" showSearch={false} />
      
      <div className="p-4">
        <Card className="mb-4 bg-primary text-white">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl">{business?.name}</CardTitle>
              <Badge variant="secondary" className="text-primary">
                {businessAccount?.subscriptionTier === 'premium' ? 'Premium' : 'Basic'}
              </Badge>
            </div>
            <CardDescription className="text-primary-foreground/80">
              {business?.description || "Complete your business profile"}
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-2">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-primary-foreground/80">Email</p>
                <p className="font-medium">{business?.email || "Not set"}</p>
              </div>
              <div>
                <p className="text-primary-foreground/80">Phone</p>
                <p className="font-medium">{business?.phone || "Not set"}</p>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              variant="secondary" 
              size="sm" 
              className="w-full"
              onClick={() => navigate("/business-profile-edit")}
            >
              Edit Profile
            </Button>
          </CardFooter>
        </Card>
        
        <h2 className="font-semibold text-lg mb-3">Business Operations</h2>
        
        <div className="grid grid-cols-2 gap-4 mb-5">
          <Card className="hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => navigate("/business-orders")}>
            <CardHeader className="p-3 pb-1">
              <div className="flex items-center">
                <ShoppingCart className="h-5 w-5 mr-2 text-primary" />
                <CardTitle className="text-base">Orders</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              <p className="text-3xl font-bold">0</p>
              <p className="text-muted-foreground text-sm">Pending Orders</p>
            </CardContent>
          </Card>
          
          <Card className="hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => navigate("/business-messages")}>
            <CardHeader className="p-3 pb-1">
              <div className="flex items-center">
                <MessageSquare className="h-5 w-5 mr-2 text-primary" />
                <CardTitle className="text-base">Messages</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              <p className="text-3xl font-bold">0</p>
              <p className="text-muted-foreground text-sm">Unread Messages</p>
            </CardContent>
          </Card>
        </div>
        
        <h2 className="font-semibold text-lg mb-3">Quick Actions</h2>
        
        <div className="space-y-3">
          <Card className="hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => navigate("/business-analytics")}>
            <CardContent className="p-3 flex items-center justify-between">
              <div className="flex items-center">
                <BarChart2 className="h-5 w-5 mr-3 text-primary" />
                <div>
                  <p className="font-medium">Analytics & Insights</p>
                  <p className="text-sm text-muted-foreground">View your business performance</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
          
          <Card className="hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => navigate("/business-settings")}>
            <CardContent className="p-3 flex items-center justify-between">
              <div className="flex items-center">
                <Settings className="h-5 w-5 mr-3 text-primary" />
                <div>
                  <p className="font-medium">Business Settings</p>
                  <p className="text-sm text-muted-foreground">Manage payment info & preferences</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}