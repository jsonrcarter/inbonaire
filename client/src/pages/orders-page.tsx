import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Store, Clock, CheckCircle, XCircle, Package, MapPin, Phone, Mail, ShoppingCart, Receipt } from "lucide-react";
import { formatCurrency } from "@/lib/utils/formatting";
import { useLanguage } from "@/hooks/use-language";

export default function OrdersPage() {
  const { user } = useAuth();
  const { business, businessAccount, isLoading: isBusinessLoading } = useBusinessAccount();
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("incoming");
  
  const isBusinessUser = user?.role === 'BUSINESS';

  const { data: incomingOrders = [], isLoading: loadingIncoming } = useQuery<any[]>({
    queryKey: [`/api/business/orders/${business?.id}`],
    enabled: isBusinessUser && !!business?.id,
  });

  const { data: myPurchases = [], isLoading: loadingPurchases } = useQuery<any[]>({
    queryKey: ['/api/orders'],
    enabled: !!user,
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'CANCELLED':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'READY':
        return <Package className="h-5 w-5 text-blue-500" />;
      case 'PREPARING':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED': return 'bg-green-500';
      case 'CANCELLED': return 'bg-red-500';
      case 'READY': return 'bg-blue-500';
      case 'PREPARING': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'COMPLETED': return 'Completed';
      case 'CANCELLED': return 'Cancelled';
      case 'READY': return 'Ready for Pickup';
      case 'PREPARING': return 'Preparing';
      case 'PENDING': return 'Pending';
      default: return status;
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Orders" showBackButton={false} />
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardContent className="text-center py-12">
              <Store className="h-16 w-16 mx-auto mb-4 opacity-20" />
              <p className="text-muted-foreground mb-4">Please sign in to view your orders</p>
              <Button onClick={() => navigate('/auth')}>Sign In</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const OrdersList = ({ orders, loading, emptyMessage }: { orders: any[], loading: boolean, emptyMessage: string }) => {
    if (loading) {
      return (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-4 bg-muted rounded w-3/4 mb-3"></div>
                <div className="h-3 bg-muted rounded w-1/2 mb-2"></div>
                <div className="h-3 bg-muted rounded w-2/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      );
    }

    if (orders.length === 0) {
      return (
        <Card>
          <CardContent className="text-center py-12">
            <ShoppingCart className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="text-muted-foreground">{emptyMessage}</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="space-y-4">
        {orders.map((order) => (
          <Card key={order.id} className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold">Order #{order.id}</h3>
                  <p className="text-sm text-muted-foreground">
                    {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusIcon(order.status)}
                  <Badge variant="outline" className={getStatusColor(order.status)}>
                    {getStatusText(order.status)}
                  </Badge>
                </div>
              </div>
              
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total</span>
                  <span className="font-semibold">{formatCurrency(order.totalAmount || 0)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  // Business user view with tabs for incoming orders and personal purchases
  if (isBusinessUser) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <AppHeader title="Orders" showBackButton={false} />
        
        <div className="container mx-auto px-4 py-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="incoming" className="flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                Incoming Orders
              </TabsTrigger>
              <TabsTrigger value="purchases" className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                My Purchases
              </TabsTrigger>
            </TabsList>

            <TabsContent value="incoming">
              <div className="mb-4">
                <h2 className="text-lg font-semibold">Orders for {business?.name || 'Your Business'}</h2>
                <p className="text-sm text-muted-foreground">Manage orders received by your business</p>
              </div>
              <OrdersList 
                orders={incomingOrders} 
                loading={loadingIncoming || isBusinessLoading}
                emptyMessage="No incoming orders yet"
              />
            </TabsContent>

            <TabsContent value="purchases">
              <div className="mb-4">
                <h2 className="text-lg font-semibold">My Purchases</h2>
                <p className="text-sm text-muted-foreground">Orders you've made from other businesses</p>
              </div>
              <OrdersList 
                orders={myPurchases} 
                loading={loadingPurchases}
                emptyMessage="You haven't made any purchases yet"
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    );
  }

  // Consumer user view (should not reach here based on navigation, but fallback)
  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader title="My Orders" showBackButton={false} />
      
      <div className="container mx-auto px-4 py-6">
        <OrdersList 
          orders={myPurchases} 
          loading={loadingPurchases}
          emptyMessage="No orders yet. Start exploring local businesses!"
        />
      </div>
    </div>
  );
}