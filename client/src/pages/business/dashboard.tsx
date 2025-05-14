
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { formatCurrency } from "@/lib/utils/formatting";
import { format } from "date-fns";

interface Order {
  id: number;
  customerName: string;
  total: number;
  status: string;
  createdAt: string;
  items: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
}

export const BusinessDashboard: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { currentUser, isLoading } = useFirebaseAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = React.useState("orders");

  const { data: orders, isLoading: ordersLoading, error: ordersError, refetch: refetchOrders } = useQuery({
    queryKey: ["orders"],
    queryFn: async () => {
      const response = await fetch("/api/business/orders", {
        headers: {
          'Authorization': `Bearer ${await currentUser?.getIdToken()}`
        }
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to fetch orders");
      }
      return response.json();
    },
    enabled: !!currentUser,
    refetchInterval: 30000,
    retry: 3,
    onError: (error) => {
      toast({
        title: "Error fetching orders",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const handleStatusUpdate = async (orderId: number, newStatus: string) => {
    try {
      const response = await fetch(`/api/business/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await currentUser?.getIdToken()}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (!response.ok) {
        throw new Error('Failed to update order status');
      }

      refetchOrders();
      toast({
        title: "Order Updated",
        description: `Order #${orderId} status changed to ${newStatus}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update order status",
        variant: "destructive"
      });
    }
  };
  
  // Set up WebSocket connection for real-time updates
  useEffect(() => {
    if (!currentUser) return;
    
    const ws = new WebSocket(`wss://${window.location.host}/ws`);
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'ORDER_UPDATE') {
        refetchOrders();
      }
    };
    
    return () => ws.close();
  }, [currentUser]);

  // This function is already defined above
  const handlePromotionSubmit = async (data: any) => {
    try {
      const formData = new FormData();
      formData.append('title', data.title);
      formData.append('description', data.description);
      if (data.image?.[0]) {
        formData.append('image', data.image[0]);
      }

      const response = await fetch('/api/business/promotions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await currentUser?.getIdToken()}`
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error('Failed to create promotion');
      }

      toast({
        title: "Success",
        description: "Promotion created successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create promotion",
        variant: "destructive"
      });
    }
  };

  const handleOrderStatusUpdate = async (orderId: number, newStatus: string) => {
    try {
      const response = await fetch(`/api/business/orders/${orderId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });

      if (!response.ok) throw new Error("Failed to update order status");

      toast({
        title: t("business.dashboard.statusUpdated"),
        description: t("business.dashboard.orderStatusChangeSuccess"),
      });

      refetchOrders();
    } catch (error) {
      toast({
        title: t("business.dashboard.error"),
        description: t("business.dashboard.orderStatusChangeFailed"),
        variant: "destructive"
      });
    }
  };

  // Redirect if not authenticated
  React.useEffect(() => {
    if (!isLoading && !currentUser) {
      setLocation("/business/auth");
    }
  }, [currentUser, isLoading, setLocation]);

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      PENDING: "warning",
      CONFIRMED: "default",
      PREPARING: "primary",
      READY: "success",
      COMPLETED: "secondary",
      CANCELLED: "destructive"
    };

    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  return (
    <div className="p-4 space-y-4">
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
              {ordersLoading ? (
                <div className="text-center py-8">
                  <p>{t('business.dashboard.loading')}</p>
                </div>
              ) : orders && orders.length > 0 ? (
                <div className="space-y-4">
                  {orders.map((order: Order) => (
                    <Card key={order.id} className="p-4">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-medium">Order #{order.id}</h3>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(order.createdAt), "PPp")}
                          </p>
                        </div>
                        {getStatusBadge(order.status)}
                      </div>
                      
                      <div className="space-y-2 mb-4">
                        <p><strong>Customer:</strong> {order.customerName}</p>
                        <p><strong>Total:</strong> {formatCurrency(order.total)}</p>
                      </div>

                      <div className="space-y-2 mb-4">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-sm">
                            <span>{item.quantity}x {item.name}</span>
                            <span>{formatCurrency(item.price * item.quantity)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2 justify-end">
                        {order.status === "PENDING" && (
                          <>
                            <Button
                              variant="outline"
                              onClick={() => handleOrderStatusUpdate(order.id, "CANCELLED")}
                            >
                              {t('business.dashboard.reject')}
                            </Button>
                            <Button
                              onClick={() => handleOrderStatusUpdate(order.id, "CONFIRMED")}
                            >
                              {t('business.dashboard.accept')}
                            </Button>
                          </>
                        )}
                        {order.status === "CONFIRMED" && (
                          <Button
                            onClick={() => handleOrderStatusUpdate(order.id, "PREPARING")}
                          >
                            {t('business.dashboard.startPreparing')}
                          </Button>
                        )}
                        {order.status === "PREPARING" && (
                          <Button
                            onClick={() => handleOrderStatusUpdate(order.id, "READY")}
                          >
                            {t('business.dashboard.markReady')}
                          </Button>
                        )}
                        {order.status === "READY" && (
                          <Button
                            onClick={() => handleOrderStatusUpdate(order.id, "COMPLETED")}
                          >
                            {t('business.dashboard.complete')}
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>{t('business.dashboard.noOrders')}</p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => refetchOrders()}
                  >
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
            <CardContent>
              {/* Analytics content will be implemented separately */}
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
              {/* Profile content will be implemented separately */}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default BusinessDashboard;
