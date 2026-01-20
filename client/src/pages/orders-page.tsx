import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useOpenTabsStore } from "@/lib/open-tabs-store";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Store, Clock, CheckCircle, XCircle, Package, ShoppingCart, Receipt, ClipboardList, UtensilsCrossed, Briefcase, Car, Ticket, CreditCard, Users, Plus, X, CalendarCheck, RefreshCw, Star, Edit } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useCartStore } from "@/lib/cart-store";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  const { toast } = useToast();
  const { addItem, clearCart } = useCartStore();
  const queryClient = useQueryClient();
  
  const [showRatingDialog, setShowRatingDialog] = useState(false);
  const [ratingOrder, setRatingOrder] = useState<any>(null);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [showModifyDialog, setShowModifyDialog] = useState(false);
  const [modifyOrder, setModifyOrder] = useState<any>(null);
  
  const isBusinessUser = user?.role === 'BUSINESS';

  const { data: myPurchases = [], isLoading: loadingPurchases } = useQuery<any[]>({
    queryKey: ['/api/orders'],
    enabled: !!user,
  });

  const { data: myBookings = [], isLoading: loadingBookings } = useQuery<any[]>({
    queryKey: ['/api/bookings'],
    enabled: !!user,
  });
  
  const cancelOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      return apiRequest("PATCH", `/api/orders/${orderId}/status`, { status: "CANCELLED" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
      toast({ title: "Order Cancelled", description: "Your order has been cancelled successfully" });
    },
    onError: () => {
      toast({ title: "Cannot Cancel", description: "Order is too far along to cancel", variant: "destructive" });
    }
  });
  
  const submitReviewMutation = useMutation({
    mutationFn: async ({ orderId, rating, review }: { orderId: number; rating: number; review: string }) => {
      return apiRequest("POST", `/api/orders/${orderId}/review`, { rating, review });
    },
    onSuccess: () => {
      setShowRatingDialog(false);
      setRatingOrder(null);
      setRating(5);
      setReviewText("");
      toast({ title: "Review Submitted", description: "Thank you for your feedback!" });
    }
  });
  
  const handleReorder = (order: any) => {
    clearCart();
    if (order.items && Array.isArray(order.items)) {
      order.items.forEach((item: any) => {
        addItem({
          menuItemId: item.menuItemId || item.id,
          name: item.name,
          price: item.price || item.unitPrice,
          quantity: item.quantity || 1,
          businessId: order.businessId,
          businessName: order.businessName || 'Business',
          imageUrl: item.imageUrl
        });
      });
      toast({ title: "Items Added to Cart", description: `${order.items.length} items from your previous order` });
      navigate('/cart');
    } else {
      toast({ title: "Reorder Failed", description: "Order items not available", variant: "destructive" });
    }
  };
  
  const canCancelOrder = (order: any) => {
    const gracePeriodMs = 5 * 60 * 1000;
    const orderDate = new Date(order.createdAt);
    const now = new Date();
    return order.status === 'PENDING' && (now.getTime() - orderDate.getTime()) < gracePeriodMs;
  };
  
  const canModifyOrder = (order: any) => {
    const modifyWindowMs = 10 * 60 * 1000;
    const orderDate = new Date(order.createdAt);
    const now = new Date();
    return order.status === 'PENDING' && (now.getTime() - orderDate.getTime()) < modifyWindowMs;
  };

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
              
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => handleReorder(order)}
                >
                  <RefreshCw className="h-4 w-4 mr-1" />
                  Reorder
                </Button>
                
                {canCancelOrder(order) && (
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="text-red-600 hover:text-red-700"
                    onClick={() => cancelOrderMutation.mutate(order.id)}
                    disabled={cancelOrderMutation.isPending}
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Cancel
                  </Button>
                )}
                
                {canModifyOrder(order) && (
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      setModifyOrder(order);
                      setShowModifyDialog(true);
                    }}
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    Modify
                  </Button>
                )}
                
                {order.status === 'COMPLETED' && !order.hasReview && (
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="text-amber-600 hover:text-amber-700"
                    onClick={() => {
                      setRatingOrder(order);
                      setShowRatingDialog(true);
                    }}
                  >
                    <Star className="h-4 w-4 mr-1" />
                    Rate Order
                  </Button>
                )}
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
        <Tabs defaultValue="restaurant-pos" className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-auto p-1">
            <TabsTrigger value="restaurant-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <UtensilsCrossed className="h-4 w-4" />
              <span>Restaurant POS</span>
            </TabsTrigger>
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
        <Tabs defaultValue="retail-pos" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-auto p-1">
            <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Store className="h-4 w-4" />
              <span>Retail POS</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>Orders</span>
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
        <Tabs defaultValue="services-pos" className="w-full">
          <TabsList className="grid w-full grid-cols-4 h-auto p-1">
            <TabsTrigger value="services-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Briefcase className="h-4 w-4" />
              <span>Services POS</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>Orders</span>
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
      <Tabs defaultValue="retail-pos" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-auto p-1">
          <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Store className="h-4 w-4" />
            <span>Retail POS</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
            <ClipboardList className="h-4 w-4" />
            <span>Orders</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="retail-pos" className="mt-4">
          <RetailPOS businessAccount={businessAccount} business={business} />
        </TabsContent>
        <TabsContent value="orders" className="mt-4">
          <OrderManagement businessId={business.id} businessType="retail" />
        </TabsContent>
      </Tabs>
    );
  };

  if (isBusinessUser) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader title={t('orders.orders')} showBackButton={false} />
        
        <div className="container mx-auto px-4 py-6">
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
        </div>
      </div>
    );
  }

  // Fetch open tabs from API
  const { data: apiOpenTabs = [], isLoading: loadingTabs, refetch: refetchTabs } = useQuery<any[]>({
    queryKey: ['/api/user/open-tabs'],
    enabled: !!user,
  });
  
  // Fallback to local store if API returns empty
  const localOpenTabs = useOpenTabsStore((state) => state.getActiveTabs());
  const localCloseTab = useOpenTabsStore((state) => state.closeTab);
  
  const realOpenTabs = apiOpenTabs.length > 0 ? apiOpenTabs : localOpenTabs;
  
  // Demo open tabs for preview when no real tabs exist
  const demoOpenTabs = [
    {
      id: 'tab-001',
      businessName: 'Beach Bar & Grill',
      openedAt: new Date(Date.now() - 1000 * 60 * 45), // 45 min ago
      items: [
        { name: 'Margarita', quantity: 2, price: 12.50 },
        { name: 'Fish Tacos', quantity: 1, price: 15.00 },
      ],
      total: 40.00,
      status: 'active'
    },
    {
      id: 'tab-002',
      businessName: 'Sunset Lounge',
      openedAt: new Date(Date.now() - 1000 * 60 * 120), // 2 hours ago
      items: [
        { name: 'Mojito', quantity: 3, price: 10.00 },
        { name: 'Nachos', quantity: 1, price: 12.00 },
      ],
      total: 42.00,
      status: 'active'
    }
  ];

  const allTabs = realOpenTabs.length > 0 ? realOpenTabs : demoOpenTabs;
  const hasRealTabs = realOpenTabs.length > 0;
  
  const TabManagement = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Active Tabs
        </h3>
        <Badge variant="secondary">{allTabs.length} Open</Badge>
      </div>
      
      {!hasRealTabs && (
        <div className="text-xs text-muted-foreground mb-2 p-2 bg-muted/50 rounded-lg">
          <div className="flex items-center gap-1 mb-1">
            <Badge variant="outline" className="text-xs">Preview Mode</Badge>
          </div>
          <span>Demo tabs shown for preview. Create a real tab via checkout to see it here.</span>
        </div>
      )}
      
      {allTabs.length === 0 ? (
        <Card>
          <CardContent className="text-center py-8">
            <CreditCard className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-muted-foreground">No active tabs</p>
            <p className="text-sm text-muted-foreground mt-1">
              Start a tab at any participating restaurant or bar
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {allTabs.map((tab) => (
            <Card key={tab.id} className={`border-blue-200 dark:border-blue-800 ${!hasRealTabs ? 'opacity-75' : ''}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="font-semibold">{tab.businessName}</h4>
                    <p className="text-sm text-muted-foreground">
                      Opened {Math.round((Date.now() - new Date(tab.openedAt).getTime()) / (1000 * 60))} min ago
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!hasRealTabs && <Badge variant="outline" className="text-xs">Demo</Badge>}
                    <Badge className="bg-blue-500">Active</Badge>
                  </div>
                </div>
                
                <div className="space-y-1 mb-3">
                  {tab.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span>{item.quantity}x {item.name}</span>
                      <span>{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                
                <div className="flex items-center justify-between pt-3 border-t">
                  <span className="font-semibold">Running Total</span>
                  <span className="text-lg font-bold text-primary">{formatCurrency(tab.total)}</span>
                </div>
                
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" className="flex-1" disabled={!hasRealTabs}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add Items
                  </Button>
                  <Button 
                    size="sm" 
                    className="flex-1" 
                    disabled={!hasRealTabs}
                    onClick={async () => {
                      if (hasRealTabs) {
                        // Try API first, fallback to local
                        try {
                          const response = await fetch(`/api/user/open-tabs/${tab.id}/close`, {
                            method: 'POST',
                            credentials: 'include'
                          });
                          if (response.ok) {
                            refetchTabs();
                          } else {
                            localCloseTab(tab.id);
                          }
                        } catch {
                          localCloseTab(tab.id);
                        }
                      }
                    }}
                  >
                    <CreditCard className="h-4 w-4 mr-1" />
                    Close Tab
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader title={t('orders.myOrders')} showBackButton={false} />
      
      <div className="container mx-auto px-4 py-6">
        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-auto p-1 mb-4">
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>My Orders</span>
            </TabsTrigger>
            <TabsTrigger value="bookings" className="flex items-center gap-2 py-3">
              <CalendarCheck className="h-4 w-4" />
              <span>Bookings</span>
              {myBookings.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {myBookings.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="tabs" className="flex items-center gap-2 py-3">
              <CreditCard className="h-4 w-4" />
              <span>Open Tabs</span>
              {allTabs.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {allTabs.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="orders">
            <OrdersList 
              orders={myPurchases} 
              loading={loadingPurchases}
              emptyMessage={t('orders.noOrdersExplore')}
            />
          </TabsContent>
          
          <TabsContent value="bookings">
            {loadingBookings ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="p-4">
                      <div className="h-4 bg-muted rounded w-3/4 mb-3"></div>
                      <div className="h-3 bg-muted rounded w-1/2"></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : myBookings.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <CalendarCheck className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground">No bookings yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Make a reservation at a restaurant or book a service
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {myBookings.map((booking: any) => (
                  <Card key={booking.id} className="overflow-hidden border-l-4 border-l-primary">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold">Booking #{booking.id}</h3>
                          <p className="text-sm text-muted-foreground">
                            {booking.startTime ? new Date(booking.startTime).toLocaleDateString() : 'Date pending'}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {booking.startTime ? new Date(booking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </p>
                        </div>
                        <Badge 
                          variant={booking.status === 'CONFIRMED' ? 'default' : 
                                   booking.status === 'COMPLETED' ? 'secondary' : 
                                   booking.status === 'CANCELLED' ? 'destructive' : 'outline'}
                        >
                          {booking.status}
                        </Badge>
                      </div>
                      
                      {booking.notes && (
                        <p className="text-sm text-muted-foreground border-t pt-2 mt-2">
                          {booking.notes}
                        </p>
                      )}
                      
                      {booking.status === 'PENDING' && (
                        <div className="bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded mt-2">
                          <p className="text-sm text-yellow-700 dark:text-yellow-400">
                            Awaiting confirmation from the business
                          </p>
                        </div>
                      )}
                      
                      {booking.status === 'CONFIRMED' && (
                        <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded mt-2">
                          <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
                            <CheckCircle className="h-4 w-4" />
                            Your booking is confirmed!
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="tabs">
            <TabManagement />
          </TabsContent>
        </Tabs>
      </div>
      
      <Dialog open={showRatingDialog} onOpenChange={setShowRatingDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rate Your Order</DialogTitle>
            <DialogDescription>
              How was your experience with Order #{ratingOrder?.id}?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Rating</Label>
              <div className="flex gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="focus:outline-none"
                  >
                    <Star 
                      className={`h-8 w-8 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="review">Review (optional)</Label>
              <Textarea
                id="review"
                placeholder="Tell us about your experience..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRatingDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => {
                if (ratingOrder) {
                  submitReviewMutation.mutate({ 
                    orderId: ratingOrder.id, 
                    rating, 
                    review: reviewText 
                  });
                }
              }}
              disabled={submitReviewMutation.isPending}
            >
              {submitReviewMutation.isPending ? "Submitting..." : "Submit Review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={showModifyDialog} onOpenChange={setShowModifyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modify Order</DialogTitle>
            <DialogDescription>
              You can modify your order within 10 minutes of placement.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {modifyOrder?.items && (
              <div className="space-y-2">
                {modifyOrder.items.map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between items-center p-2 border rounded">
                    <span>{item.name} x{item.quantity}</span>
                    <span>{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-sm text-muted-foreground mt-4">
              To modify items, please cancel this order and place a new one.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModifyDialog(false)}>
              Close
            </Button>
            <Button 
              variant="destructive"
              onClick={() => {
                if (modifyOrder) {
                  cancelOrderMutation.mutate(modifyOrder.id);
                  setShowModifyDialog(false);
                }
              }}
            >
              Cancel & Reorder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
