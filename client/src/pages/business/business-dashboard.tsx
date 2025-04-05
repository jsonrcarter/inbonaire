import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Business } from "@shared/schema";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  CalendarDays,
  MessageSquare,
  Menu as MenuIcon,
  Package,
  ReceiptText,
  Settings,
  Store,
  Tag,
  UserCircle,
} from "lucide-react";

const BusinessDashboard: React.FC = () => {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");

  // Fetch business profile
  const {
    data: business,
    isLoading,
    error,
  } = useQuery<Business>({
    queryKey: ["/api/business/profile"],
    retry: false,
  });

  // Handle authentication errors
  useEffect(() => {
    if (error) {
      // Redirect to login if unauthorized
      if ((error as any).status === 401) {
        setLocation("/business/login");
      }
    }
  }, [error, setLocation]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="flex flex-col items-center justify-center h-screen p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Not Authorized</CardTitle>
            <CardDescription>
              You need to log in or register your business first.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => setLocation("/business/login")}
            >
              Login
            </Button>
            <Button
              onClick={() => setLocation("/business/register")}
            >
              Register Business
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navigation */}
      <div className="bg-primary text-primary-foreground py-3 px-4 flex justify-between items-center shadow-md">
        <div className="flex items-center space-x-2">
          <Store className="h-6 w-6" />
          <span className="font-bold text-lg">InBonairePro</span>
        </div>
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="icon">
            <MessageSquare className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon">
            <UserCircle className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Business Info Bar */}
      <div className="bg-muted py-4 px-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">{business.name}</h1>
            <p className="text-sm text-muted-foreground">
              {business.businessType} · {business.priceRange}
            </p>
          </div>
          <div>
            <Button variant="outline" size="sm" onClick={() => setLocation("/business/settings")}>
              <Settings className="h-4 w-4 mr-2" /> Settings
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content with Tabs */}
      <div className="container mx-auto p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid grid-cols-6 mb-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="menu">Menu</TabsTrigger>
            <TabsTrigger value="deals">Deals</TabsTrigger>
            <TabsTrigger value="events">Events</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Quick Status */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Today's Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                  <p className="text-xs text-muted-foreground">
                    +0% from yesterday
                  </p>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setActiveTab("orders")}
                  >
                    View All Orders
                  </Button>
                </CardFooter>
              </Card>

              {/* Revenue Card */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Revenue (Today)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">$0.00</div>
                  <p className="text-xs text-muted-foreground">
                    +0% from yesterday
                  </p>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setActiveTab("analytics")}
                  >
                    View Analytics
                  </Button>
                </CardFooter>
              </Card>

              {/* Active Deals */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Active Deals
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">0</div>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setActiveTab("deals")}
                  >
                    Manage Deals
                  </Button>
                </CardFooter>
              </Card>
            </div>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <Button
                    variant="outline"
                    className="h-24 flex flex-col items-center justify-center space-y-2"
                    onClick={() => setLocation("/business/orders/new")}
                  >
                    <ReceiptText className="h-8 w-8" />
                    <span>New Order</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-24 flex flex-col items-center justify-center space-y-2"
                    onClick={() => setLocation("/business/menu/edit")}
                  >
                    <MenuIcon className="h-8 w-8" />
                    <span>Edit Menu</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-24 flex flex-col items-center justify-center space-y-2"
                    onClick={() => setLocation("/business/deals/new")}
                  >
                    <Tag className="h-8 w-8" />
                    <span>Create Deal</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-24 flex flex-col items-center justify-center space-y-2"
                    onClick={() => setLocation("/business/events/new")}
                  >
                    <CalendarDays className="h-8 w-8" />
                    <span>Add Event</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Subscription Status */}
            <Card>
              <CardHeader>
                <CardTitle>Subscription</CardTitle>
                <CardDescription>
                  Current Plan: {business.subscriptionTier || "None"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm">
                  {business.subscriptionTier === "PREMIUM" ? (
                    "You're enjoying all premium features of InBonairePro."
                  ) : business.subscriptionTier === "BASIC" ? (
                    "Upgrade to Premium for additional features like analytics and priority listing."
                  ) : (
                    "Subscribe to unlock business tools and increase your visibility on inBonaire."
                  )}
                </p>
              </CardContent>
              <CardFooter>
                {business.subscriptionTier !== "PREMIUM" && (
                  <Button onClick={() => setLocation("/business/upgrade")}>
                    Upgrade Subscription
                  </Button>
                )}
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="orders" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Orders</CardTitle>
                <CardDescription>
                  Manage your customer orders
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p>No orders to display.</p>
              </CardContent>
              <CardFooter>
                <Button onClick={() => setLocation("/business/orders")}>
                  View All Orders
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="menu" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Menu Management</CardTitle>
                <CardDescription>
                  Create and manage your menus, categories, and items
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p>No menus to display.</p>
              </CardContent>
              <CardFooter>
                <Button onClick={() => setLocation("/business/menu")}>
                  Manage Menu
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="deals" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Promotions & Deals</CardTitle>
                <CardDescription>
                  Create special offers for your customers
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p>No active deals.</p>
              </CardContent>
              <CardFooter>
                <Button onClick={() => setLocation("/business/deals")}>
                  Manage Deals
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="events" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Events</CardTitle>
                <CardDescription>
                  Create and manage your events
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p>No events to display.</p>
              </CardContent>
              <CardFooter>
                <Button onClick={() => setLocation("/business/events")}>
                  Manage Events
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Analytics & Insights</CardTitle>
                <CardDescription>
                  View business performance metrics
                </CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center py-4">
                <div className="text-center">
                  <BarChart3 className="h-16 w-16 mx-auto text-muted-foreground" />
                  <h3 className="mt-4 text-lg font-medium">No data available</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Start receiving orders to see your analytics.
                  </p>
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  variant="outline"
                  onClick={() => setLocation("/business/analytics")}
                >
                  View Detailed Analytics
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default BusinessDashboard;