import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Store, Clock, CheckCircle, XCircle, Package, ShoppingCart, Receipt, ClipboardList, UtensilsCrossed, Briefcase, Car, Ticket } from "lucide-react";
import { formatCurrency } from "@/lib/utils/formatting";
import { useLanguage } from "@/hooks/use-language";
import { RestaurantPOS } from "@/components/business/pos/restaurant-pos-new";
import { RetailPOS } from "@/components/business/pos/retail-pos";
import { ServicesPOS } from "@/components/business/pos/services-pos";
import { RentalPOS } from "@/components/business/pos/rental-pos";
import { EventsPOS } from "@/components/business/pos/events-pos";
import { OrderManagement } from "@/components/business/order-management";

export default function OrdersPage() {
  const { user } = useAuth();
  const { business, businessAccount, isLoading: isBusinessLoading } = useBusinessAccount();
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("orders");
  
  const isBusinessUser = user?.role === 'BUSINESS';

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
      case 'COMPLETED': return t('orders.completed');
      case 'CANCELLED': return t('orders.cancelled');
      case 'READY': return t('orders.readyForPickup');
      case 'PREPARING': return t('orders.preparing');
      case 'PENDING': return t('orders.pending');
      default: return status;
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader title={t('orders.orders')} showBackButton={false} />
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardContent className="text-center py-12">
              <Store className="h-16 w-16 mx-auto mb-4 opacity-20" />
              <p className="text-muted-foreground mb-4">{t('orders.signInToView')}</p>
              <Button onClick={() => navigate('/auth')}>{t('auth.login')}</Button>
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
                  <span className="text-sm text-muted-foreground">{t('checkout.total')}</span>
                  <span className="font-semibold">{formatCurrency(order.totalAmount || 0)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  const businessType = business?.businessType?.toLowerCase() || '';

  const renderPOSTabs = () => {
    if (!business || !businessAccount) {
      return (
        <Card>
          <CardContent className="text-center py-12">
            <Store className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="text-muted-foreground">{t('orders.loadingBusiness', 'Loading business data...')}</p>
          </CardContent>
        </Card>
      );
    }

    if (businessType === 'restaurant' || businessType === 'food') {
      return (
        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-auto p-1">
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>Orders</span>
            </TabsTrigger>
            <TabsTrigger value="restaurant-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <UtensilsCrossed className="h-4 w-4" />
              <span>Restaurant POS</span>
            </TabsTrigger>
            <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Store className="h-4 w-4" />
              <span>Retail POS</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-4">
            <OrderManagement businessId={business.id} businessType="restaurant" />
          </TabsContent>
          <TabsContent value="restaurant-pos" className="mt-4">
            <RestaurantPOS businessAccount={businessAccount} business={business} />
          </TabsContent>
          <TabsContent value="retail-pos" className="mt-4">
            <RetailPOS businessAccount={businessAccount} business={business} />
          </TabsContent>
        </Tabs>
      );
    }

    if (businessType === 'retail' || businessType === 'shopping') {
      return (
        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-auto p-1">
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>Orders</span>
            </TabsTrigger>
            <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Store className="h-4 w-4" />
              <span>Retail POS</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-4">
            <OrderManagement businessId={business.id} businessType="retail" />
          </TabsContent>
          <TabsContent value="retail-pos" className="mt-4">
            <RetailPOS businessAccount={businessAccount} business={business} />
          </TabsContent>
        </Tabs>
      );
    }

    if (businessType === 'service' || businessType === 'services') {
      return (
        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="grid w-full grid-cols-4 h-auto p-1">
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>Orders</span>
            </TabsTrigger>
            <TabsTrigger value="services-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Briefcase className="h-4 w-4" />
              <span>Services POS</span>
            </TabsTrigger>
            <TabsTrigger value="rental-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Car className="h-4 w-4" />
              <span>Rental POS</span>
            </TabsTrigger>
            <TabsTrigger value="events-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Ticket className="h-4 w-4" />
              <span>Events POS</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-4">
            <OrderManagement businessId={business.id} businessType="service" />
          </TabsContent>
          <TabsContent value="services-pos" className="mt-4">
            <ServicesPOS businessAccount={businessAccount} business={business} />
          </TabsContent>
          <TabsContent value="rental-pos" className="mt-4">
            <RentalPOS businessAccount={businessAccount} business={business} />
          </TabsContent>
          <TabsContent value="events-pos" className="mt-4">
            <EventsPOS businessAccount={businessAccount} business={business} />
          </TabsContent>
        </Tabs>
      );
    }

    return (
      <Tabs defaultValue="orders" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-auto p-1">
          <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
            <ClipboardList className="h-4 w-4" />
            <span>Orders</span>
          </TabsTrigger>
          <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Store className="h-4 w-4" />
            <span>Retail POS</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="orders" className="mt-4">
          <OrderManagement businessId={business.id} businessType="retail" />
        </TabsContent>
        <TabsContent value="retail-pos" className="mt-4">
          <RetailPOS businessAccount={businessAccount} business={business} />
        </TabsContent>
      </Tabs>
    );
  };

  if (isBusinessUser) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader title={t('orders.orders')} showBackButton={false} />
        
        <div className="container mx-auto px-4 py-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="orders" className="flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                {t('orders.businessOrders', 'Business Orders')}
              </TabsTrigger>
              <TabsTrigger value="purchases" className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                {t('orders.myPurchases')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="orders">
              <div className="mb-4">
                <h2 className="text-lg font-semibold">{t('orders.ordersAndPOS', 'Orders & Point of Sale')} - {business?.name || t('business.dashboard.yourBusiness')}</h2>
                <p className="text-sm text-muted-foreground">{t('orders.manageOrdersAndPOS', 'Manage orders and process sales')}</p>
              </div>
              {isBusinessLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-64 w-full" />
                </div>
              ) : (
                renderPOSTabs()
              )}
            </TabsContent>

            <TabsContent value="purchases">
              <div className="mb-4">
                <h2 className="text-lg font-semibold">{t('orders.myPurchases')}</h2>
                <p className="text-sm text-muted-foreground">{t('orders.ordersFromOthers')}</p>
              </div>
              <OrdersList 
                orders={myPurchases} 
                loading={loadingPurchases}
                emptyMessage={t('orders.noPurchasesYet')}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader title={t('orders.myOrders')} showBackButton={false} />
      
      <div className="container mx-auto px-4 py-6">
        <OrdersList 
          orders={myPurchases} 
          loading={loadingPurchases}
          emptyMessage={t('orders.noOrdersExplore')}
        />
      </div>
    </div>
  );
}
