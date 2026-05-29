import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useOpenTabsStore } from "@/lib/open-tabs-store";
import { useCartStore } from "@/lib/cart-store";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Store, Clock, CheckCircle, XCircle, Package, ShoppingCart, Receipt, ClipboardList, UtensilsCrossed, Briefcase, Car, Ticket, CreditCard, Users, Plus, X, CalendarCheck, RefreshCcw, Pencil, Star, Minus, Trash2, Key, UserPlus, Truck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils/formatting";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { RestaurantPOS } from "@/components/business/pos/restaurant-pos-new";
import { RetailPOS } from "@/components/business/pos/retail-pos";
import { ServicesPOS } from "@/components/business/pos/services-pos";
import { RentalPOS } from "@/components/business/pos/rental-pos";
import { EventsPOS } from "@/components/business/pos/events-pos";
import { OrderManagement } from "@/components/business/order-management";
import { OrderStatusTracker } from "@/components/order-status-tracker";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import LoadingFallback from "@/components/loading-fallback";
import { SecureQRCode } from "@/components/secure-qr-code";
import { QrCode } from "lucide-react";

export default function OrdersPage() {
  const { user } = useAuth();
  const { business, businessAccount, isLoading: isBusinessLoading } = useBusinessAccount();
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const { toast } = useToast();
  const cartStore = useCartStore();
  const [activeTab, setActiveTab] = useState("orders");
  
  // Clear business context and track pool payments on orders page
  useCartVisibility({ isBusinessPage: false });
  
  const isBusinessUser = user?.role === 'BUSINESS';

  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  
  // Cancellation request state
  const [cancelRequestOrder, setCancelRequestOrder] = useState<any | null>(null);
  const [cancelRequestReason, setCancelRequestReason] = useState("");
  const [cancellationTicket, setCancellationTicket] = useState<{ ticketNumber: string; id: number } | null>(null);

  // Order rating state
  const [ratingOrder, setRatingOrder] = useState<any | null>(null);
  const [ratingValue, setRatingValue] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  
  // QR code display state
  const [showQrForOrder, setShowQrForOrder] = useState<number | null>(null);
  
  // Order items modification state
  const [modifyingItemsOrder, setModifyingItemsOrder] = useState<any | null>(null);
  const [modifiedItems, setModifiedItems] = useState<any[]>([]);

  const rateOrderMutation = useMutation({
    mutationFn: async (data: {orderId: number; rating: number; comment: string}) => {
      const res = await apiRequest('POST', `/api/orders/${data.orderId}/rating`, { 
        rating: data.rating, 
        comment: data.comment 
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t('orders.thankYou', 'Thank you!'), description: t('orders.ratingSubmitted', 'Your rating has been submitted.') });
      setRatingOrder(null);
      setRatingValue(0);
      setRatingComment("");
      queryClient.invalidateQueries({ queryKey: ['/api/orders/my'] });
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('orders.couldNotSubmitRating', 'Could not submit rating.'), variant: "destructive" });
    }
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      const res = await apiRequest('PATCH', `/api/orders/${orderId}/status`, { status: 'CANCELLED' });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/orders/my'] });
      toast({ title: t('orders.orderCancelled', 'Order cancelled'), description: t('orders.orderCancelledDesc', 'Your order has been cancelled successfully.') });
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('orders.couldNotCancelOrder', 'Could not cancel order. It may be too late to cancel.'), variant: "destructive" });
    }
  });

  const modifyOrderMutation = useMutation({
    mutationFn: async ({ orderId, notes }: { orderId: number; notes: string }) => {
      const res = await apiRequest('PATCH', `/api/orders/${orderId}`, { specialInstructions: notes });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/orders/my'] });
      toast({ title: t('orders.orderUpdated', 'Order updated'), description: t('orders.orderNotesUpdated', 'Your order notes have been updated.') });
      setEditingOrder(null);
      setEditNotes("");
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('orders.couldNotModifyOrder', 'Could not modify order. It may be too late to make changes.'), variant: "destructive" });
    }
  });

  const modifyOrderItemsMutation = useMutation({
    mutationFn: async ({ orderId, items, subtotal, tax, total }: { 
      orderId: number; 
      items: any[]; 
      subtotal: number; 
      tax: number; 
      total: number;
    }) => {
      const res = await apiRequest('PATCH', `/api/orders/${orderId}/items`, { 
        items, 
        subtotal, 
        tax, 
        total,
        modificationNote: 'Customer modified order items'
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/orders/my'] });
      toast({ title: t('orders.orderUpdated', 'Order updated'), description: t('orders.orderItemsModified', 'Your order items have been modified.') });
      setModifyingItemsOrder(null);
      setModifiedItems([]);
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('orders.couldNotModifyItems', 'Could not modify order items. It may be too late to make changes.'), variant: "destructive" });
    }
  });

  const requestCancellationMutation = useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: number; reason: string }) => {
      const res = await apiRequest('POST', '/api/support/tickets', {
        subject: `Cancellation Request — Order #${orderId}`,
        category: 'ORDERS',
        message: reason || `I would like to cancel Order #${orderId}. Please process this cancellation as soon as possible.`,
      });
      const ticket = await res.json();
      return { ticket, orderId };
    },
    onSuccess: ({ ticket, orderId }) => {
      setCancellationTicket({
        ticketNumber: ticket?.ticketNumber ?? '',
        id: ticket?.id ?? orderId,
      });
      setCancelRequestReason("");
      // Keep dialog open to show confirmation step — user closes it manually
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('orders.couldNotRequestCancellation', 'Could not send cancellation request. Please contact support.'), variant: "destructive" });
    }
  });

  const canRequestCancellation = (order: any) => {
    if (order.status === 'CANCELLED' || order.status === 'COMPLETED' || order.status === 'DELIVERED' || order.status === 'READY' || order.status === 'OUT_FOR_DELIVERY') return false;
    const createdAt = new Date(order.createdAt);
    const diffMinutes = (Date.now() - createdAt.getTime()) / 1000 / 60;
    return diffMinutes > 5;
  };

  const openEditDialog = (order: any) => {
    setEditingOrder(order);
    setEditNotes(order.specialInstructions || "");
  };

  const openModifyItemsDialog = (order: any) => {
    const items = order.items || order.orderItems || [];
    setModifyingItemsOrder(order);
    setModifiedItems(items.map((item: any) => ({ ...item })));
  };

  const updateItemQuantity = (index: number, delta: number) => {
    setModifiedItems((prev) => {
      const newItems = [...prev];
      const newQty = Math.max(0, (newItems[index].quantity || 1) + delta);
      if (newQty === 0) {
        return newItems.filter((_, i) => i !== index);
      }
      newItems[index] = { ...newItems[index], quantity: newQty };
      return newItems;
    });
  };

  const removeItem = (index: number) => {
    setModifiedItems((prev) => prev.filter((_, i) => i !== index));
  };

  const calculateModifiedTotals = () => {
    const subtotal = modifiedItems.reduce((sum, item) => {
      const price = parseFloat(item.price) || 0;
      const qty = item.quantity || 1;
      return sum + (price * qty);
    }, 0);
    // Use stored order taxRate if present (preserves existing order data).
    // Otherwise only apply business rate when explicitly enabled.
    const orderTaxRate = modifyingItemsOrder?.taxRate
      ? parseFloat(modifyingItemsOrder.taxRate)
      : (modifyingItemsOrder?.business?.taxRateEnabled && modifyingItemsOrder?.business?.taxRate)
        ? parseFloat(modifyingItemsOrder.business.taxRate)
        : 0;
    const tax = subtotal * orderTaxRate;
    const total = subtotal + tax;
    return { subtotal, tax, total };
  };

  const handleSaveModifiedItems = () => {
    if (!modifyingItemsOrder || modifiedItems.length === 0) {
      toast({ title: t('common.error', 'Error'), description: t('orders.orderMustHaveItem', 'Order must have at least one item.'), variant: "destructive" });
      return;
    }
    const { subtotal, tax, total } = calculateModifiedTotals();
    modifyOrderItemsMutation.mutate({
      orderId: modifyingItemsOrder.id,
      items: modifiedItems,
      subtotal,
      tax,
      total
    });
  };

  const canModifyOrderItems = (order: any) => {
    // Allow modification for PENDING, CONFIRMED, and PREPARING orders (aligned with backend)
    return ['PENDING', 'CONFIRMED', 'PREPARING'].includes(order.status);
  };

  const canCancelOrder = (order: any) => {
    if (order.status === 'CANCELLED' || order.status === 'COMPLETED' || order.status === 'READY') return false;
    const createdAt = new Date(order.createdAt);
    const now = new Date();
    const diffMinutes = (now.getTime() - createdAt.getTime()) / 1000 / 60;
    return diffMinutes <= 5;
  };

  const { addItem, clearBusinessItems } = useCartStore();
  
  const handleReorder = async (order: any) => {
    const items = order.items || order.orderItems || [];
    
    if (!items || items.length === 0) {
      toast({ 
        title: t('orders.unableToReorder', 'Unable to reorder'), 
        description: t('orders.noItemsToReorder', 'This order has no items to add to your cart.'), 
        variant: "destructive" 
      });
      return;
    }

    // Fetch current item state from the server to validate availability and prices
    let currentMenuItems: any[] = [];
    let currentProducts: any[] = [];
    try {
      const [menuRes, productRes] = await Promise.all([
        fetch(`/api/menu-items?businessId=${order.businessId}`),
        fetch(`/api/products?businessId=${order.businessId}`),
      ]);
      if (menuRes.ok) currentMenuItems = await menuRes.json();
      if (productRes.ok) currentProducts = await productRes.json();
    } catch {
      // Network issue — proceed with a generic warning
      toast({ title: t('orders.availabilityWarning', 'Check availability'), description: t('orders.availabilityWarningDesc', 'Could not verify item availability — please confirm before checkout.'), variant: 'default' });
    }

    const allCurrent = [...currentMenuItems, ...currentProducts];
    const currentById = new Map(allCurrent.map((i: any) => [i.id, i]));
    
    const unavailable: string[] = [];
    const priceChanged: string[] = [];
    const toAdd: any[] = [];

    for (const item of items) {
      const itemId = item.menuItemId || item.productId || item.id;
      const current = currentById.get(itemId);

      if (current !== undefined) {
        // Item found — check availability
        if (current.isAvailable === false) {
          unavailable.push(item.name || `Item #${itemId}`);
          continue;
        }
        // Check for price change
        const currentPrice = parseFloat(current.price) || 0;
        const originalPrice = parseFloat(item.price) || 0;
        if (Math.abs(currentPrice - originalPrice) > 0.001) {
          priceChanged.push(`${item.name || `Item #${itemId}`} ($${originalPrice.toFixed(2)} → $${currentPrice.toFixed(2)})`);
        }
        toAdd.push({ ...item, price: String(currentPrice) });
      } else {
        // Item not found in current catalog snapshot — treat as unavailable to avoid
        // adding stale/removed items. Items may have been delisted since the original order.
        unavailable.push(item.name || `Item #${itemId}`);
      }
    }

    if (toAdd.length === 0) {
      toast({ title: t('orders.unableToReorder', 'Unable to reorder'), description: t('orders.allItemsUnavailable', 'All items from this order are currently unavailable.'), variant: 'destructive' });
      return;
    }

    clearBusinessItems(order.businessId);
    for (const item of toAdd) {
      addItem({
        menuItemId: item.menuItemId || item.id,
        name: item.name,
        price: parseFloat(item.price) || 0,
        quantity: item.quantity || 1,
        businessId: order.businessId,
        businessName: order.businessName || 'Restaurant',
        imageUrl: item.imageUrl,
        modifiers: item.modifiers || [],
        notes: item.notes || item.specialInstructions || ''
      });
    }

    if (unavailable.length > 0) {
      toast({ title: t('orders.itemsUnavailable', 'Items unavailable'), description: `${unavailable.join(', ')} ${t('orders.removedFromReorder', 'could not be added (no longer available).')}`, variant: 'default' });
    }
    if (priceChanged.length > 0) {
      toast({ title: t('orders.priceChanged', 'Prices updated'), description: `${priceChanged.join('; ')}`, variant: 'default' });
    }

    toast({ title: t('orders.itemsAddedToCart', 'Items added to cart'), description: `${toAdd.length} ${t('orders.itemsReadyForCheckout', 'item(s) from your previous order are ready for checkout.')}` });
    navigate(`/business/${order.businessId}`);
  };

  const { data: myPurchases = [], isLoading: loadingPurchases, isError: purchasesError, refetch: refetchPurchases } = useQuery<any[]>({
    queryKey: ['/api/orders/my'],
    enabled: !!user,
  });

  const { data: myBookings = [], isLoading: loadingBookings, isError: bookingsError, refetch: refetchBookings } = useQuery<any[]>({
    queryKey: ['/api/bookings'],
    enabled: !!user,
  });

  const { data: myRentalBookings = [], isLoading: loadingRentals, isError: rentalsError, refetch: refetchRentals } = useQuery<any[]>({
    queryKey: ['/api/rental-bookings/my'],
    queryFn: async () => {
      const res = await fetch('/api/rental-bookings/my', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to load rental bookings");
      return res.json();
    },
    enabled: !!user,
  });

  const { data: myWaitlistEntries = [], isLoading: loadingWaitlist, isError: waitlistError, refetch: refetchWaitlist } = useQuery<any[]>({
    queryKey: ['/api/dine-in-waitlist/my'],
    enabled: !!user,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  // Fetch open tabs from API - moved here to follow hooks rules
  const { data: apiOpenTabs = [], isLoading: loadingTabs, isError: tabsError, refetch: refetchTabs } = useQuery<any[]>({
    queryKey: ['/api/user/open-tabs'],
    enabled: !!user,
  });
  
  // Fallback to local store if API returns empty
  const allLocalTabs = useOpenTabsStore((state) => state.tabs);
  const localOpenTabs = allLocalTabs.filter((tab) => tab.status === 'active');
  const localCloseTab = useOpenTabsStore((state) => state.closeTab);

  // Step 8: Reconcile local open-tab store from API on first successful load.
  // If the server returns zero open tabs, all local "active" tabs are stale and must be cleared.
  useEffect(() => {
    if (loadingTabs || tabsError) return; // wait for a clean response
    if (localOpenTabs.length === 0) return; // nothing local to reconcile
    const serverIds = new Set(apiOpenTabs.map((t: any) => String(t.id)));
    localOpenTabs.forEach((tab) => {
      if (!serverIds.has(String(tab.id))) {
        localCloseTab(tab.id);
      }
    });
  // Run once on first successful API load (loadingTabs flips false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingTabs]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
      case 'DELIVERED':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'CANCELLED':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'READY':
        return <Package className="h-5 w-5 text-blue-500" />;
      case 'PREPARING':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'OUT_FOR_DELIVERY':
        return <Truck className="h-5 w-5 text-purple-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
      case 'DELIVERED': return 'bg-green-500';
      case 'CANCELLED': return 'bg-red-500';
      case 'READY': return 'bg-blue-500';
      case 'PREPARING': return 'bg-yellow-500';
      case 'OUT_FOR_DELIVERY': return 'bg-purple-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'COMPLETED': return t('orders.completed');
      case 'DELIVERED': return 'Delivered';
      case 'CANCELLED': return t('orders.cancelled');
      case 'READY': return t('orders.readyForPickup');
      case 'PREPARING': return t('orders.preparing');
      case 'PENDING': return t('orders.pending');
      case 'OUT_FOR_DELIVERY': return 'Out for Delivery';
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
                  <h3 className="font-semibold">{t('orders.order', 'Order')} #{order.id}</h3>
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
              
              {['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'].includes(order.status) && (
                <OrderStatusTracker 
                  status={order.status} 
                  orderId={order.id}
                  orderType={order.orderType}
                  isDelivery={order.serviceType === 'DELIVERY' || order.orderType === 'DELIVERY'}
                  driverName={order.deliveryInfo?.driverName}
                  estimatedPickupTime={order.estimatedPickupTime}
                  className="mb-3"
                />
              )}
              
              {order.status === 'READY' && order.serviceType !== 'DELIVERY' && order.orderType !== 'DELIVERY' && (
                <div className="mb-3">
                  {showQrForOrder === order.id ? (
                    <div className="bg-white dark:bg-zinc-900 p-4 rounded-lg border-2 border-primary/30 text-center">
                      <p className="text-sm font-medium mb-2 text-primary">{t('orders.showQRAtPickup', 'Show this QR code at pickup')}</p>
                      <SecureQRCode 
                        qrType="ORDER"
                        referenceId={order.id}
                        businessId={order.businessId}
                        singleUse={true}
                        size={180}
                        className="mx-auto"
                        showDownload={true}
                      />
                      <Button 
                        size="sm" 
                        variant="ghost"
                        onClick={() => setShowQrForOrder(null)}
                        className="mt-2"
                      >
                        {t('orders.hideQRCode', 'Hide QR Code')}
                      </Button>
                    </div>
                  ) : (
                    <Button 
                      size="sm"
                      variant="default"
                      onClick={() => setShowQrForOrder(order.id)}
                      className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
                    >
                      <QrCode className="h-4 w-4 mr-2" />
                      {t('orders.showPickupQRCode', 'Show Pickup QR Code')}
                    </Button>
                  )}
                </div>
              )}
              
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm text-muted-foreground">{t('checkout.total')}</span>
                  <span className="font-semibold">{formatCurrency(order.totalAmount || 0)}</span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {order.status === 'COMPLETED' && (
                    <>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleReorder(order)}
                        className="flex-1"
                      >
                        <RefreshCcw className="h-4 w-4 mr-1" />
                        {t('orders.reorder', 'Reorder')}
                      </Button>
                      {!order.rating && (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => {
                            setRatingOrder(order);
                            setRatingValue(0);
                            setRatingComment("");
                          }}
                          className="flex-1"
                        >
                          <Star className="h-4 w-4 mr-1" />
                          {t('orders.rate', 'Rate')}
                        </Button>
                      )}
                      {order.rating && (
                        <div className="flex items-center gap-1 px-2">
                          {[1,2,3,4,5].map(s => (
                            <Star key={s} className={`h-3 w-3 ${s <= order.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  {canModifyOrderItems(order) && (
                    <Button 
                      size="sm" 
                      variant="default"
                      onClick={() => openModifyItemsDialog(order)}
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                      <Pencil className="h-4 w-4 mr-1" />
                      {t('orders.modifyOrder', 'Modify Order')}
                    </Button>
                  )}
                  {canCancelOrder(order) && (
                    <>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => openEditDialog(order)}
                        className="flex-1"
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        {t('orders.editNotes', 'Edit Notes')}
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => cancelOrderMutation.mutate(order.id)}
                        disabled={cancelOrderMutation.isPending}
                        className="flex-1"
                      >
                        <X className="h-4 w-4 mr-1" />
                        {t('common.cancel', 'Cancel')}
                      </Button>
                    </>
                  )}
                  {canRequestCancellation(order) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setCancelRequestOrder(order); setCancelRequestReason(""); }}
                      className="flex-1 border-orange-400 text-orange-600 hover:bg-orange-50"
                    >
                      <X className="h-4 w-4 mr-1" />
                      {t('orders.requestCancellation', 'Request Cancellation')}
                    </Button>
                  )}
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
        <Tabs defaultValue="restaurant-pos" className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-auto p-1">
            <TabsTrigger value="restaurant-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <UtensilsCrossed className="h-4 w-4" />
              <span>{t('orders.restaurantPOS', 'Restaurant POS')}</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>{t('orders.orders', 'Orders')}</span>
            </TabsTrigger>
            <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Store className="h-4 w-4" />
              <span>{t('orders.retailPOS', 'Retail POS')}</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-4">
            <OrderManagement businessId={business.id} businessType="restaurant" />
          </TabsContent>
          <TabsContent value="restaurant-pos" className="mt-4">
            <SectionErrorBoundary fallbackTitle="POS error"><RestaurantPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
          </TabsContent>
          <TabsContent value="retail-pos" className="mt-4">
            <SectionErrorBoundary fallbackTitle="POS error"><RetailPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
          </TabsContent>
        </Tabs>
      );
    }

    if (businessType === 'shop' || businessType === 'retail' || businessType === 'shopping') {
      return (
        <Tabs defaultValue="retail-pos" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-auto p-1">
            <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Store className="h-4 w-4" />
              <span>{t('orders.retailPOS', 'Retail POS')}</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
              <ClipboardList className="h-4 w-4" />
              <span>{t('orders.orders', 'Orders')}</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-4">
            <OrderManagement businessId={business.id} businessType="retail" />
          </TabsContent>
          <TabsContent value="retail-pos" className="mt-4">
            <SectionErrorBoundary fallbackTitle="POS error"><RetailPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
          </TabsContent>
        </Tabs>
      );
    }

    if (businessType === 'service' || businessType === 'services') {
      return (
        <Tabs defaultValue="services-pos" className="w-full">
          <TabsList className="flex w-full overflow-x-auto h-auto p-1">
            <TabsTrigger value="services-pos" className="flex items-center gap-2 py-3 shrink-0 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Briefcase className="h-4 w-4" />
              <span>{t('orders.servicesPOS', 'Services POS')}</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3 shrink-0">
              <ClipboardList className="h-4 w-4" />
              <span>{t('orders.orders', 'Orders')}</span>
            </TabsTrigger>
            <TabsTrigger value="rental-pos" className="flex items-center gap-2 py-3 shrink-0 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Car className="h-4 w-4" />
              <span>{t('orders.rentalPOS', 'Rental POS')}</span>
            </TabsTrigger>
            <TabsTrigger value="events-pos" className="flex items-center gap-2 py-3 shrink-0 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Ticket className="h-4 w-4" />
              <span>{t('orders.eventsPOS', 'Events POS')}</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-4">
            <OrderManagement businessId={business.id} businessType="service" />
          </TabsContent>
          <TabsContent value="services-pos" className="mt-4">
            <SectionErrorBoundary fallbackTitle="POS error"><ServicesPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
          </TabsContent>
          <TabsContent value="rental-pos" className="mt-4">
            <SectionErrorBoundary fallbackTitle="POS error"><RentalPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
          </TabsContent>
          <TabsContent value="events-pos" className="mt-4">
            <SectionErrorBoundary fallbackTitle="POS error"><EventsPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
          </TabsContent>
        </Tabs>
      );
    }

    return (
      <Tabs defaultValue="retail-pos" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-auto p-1">
          <TabsTrigger value="retail-pos" className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Store className="h-4 w-4" />
            <span>{t('orders.retailPOS', 'Retail POS')}</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="flex items-center gap-2 py-3">
            <ClipboardList className="h-4 w-4" />
            <span>{t('orders.orders', 'Orders')}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="retail-pos" className="mt-4">
          <SectionErrorBoundary fallbackTitle="POS error"><RetailPOS businessAccount={businessAccount} business={business} /></SectionErrorBoundary>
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
        <AppHeader title="P.O.S." showBackButton={false} />
        
        <div className="container mx-auto px-4 py-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">{t('orders.ordersAndPOS', 'Point of Sale')} - {business?.name || t('business.dashboard.yourBusiness')}</h2>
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

  const realOpenTabs = apiOpenTabs.length > 0 ? apiOpenTabs : localOpenTabs;
  
  const allTabs = realOpenTabs;
  const hasRealTabs = realOpenTabs.length > 0;
  
  const TabManagement = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          {t('orders.activeTabs', 'Active Tabs')}
        </h3>
        <Badge variant="secondary">{allTabs.length} {t('orders.open', 'Open')}</Badge>
      </div>
      
      {allTabs.length === 0 ? (
        <Card>
          <CardContent className="text-center py-8">
            <CreditCard className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-muted-foreground">{t('orders.noSavedTabs', 'No saved tabs yet')}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {t('orders.startTabDesc', 'Start a tab at any participating restaurant or bar')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {allTabs.map((tab) => (
            <Card key={tab.id} className="border-blue-200 dark:border-blue-800">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="font-semibold">{tab.businessName}</h4>
                    <p className="text-sm text-muted-foreground">
                      Opened {Math.round((Date.now() - new Date(tab.openedAt).getTime()) / (1000 * 60))} min ago
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-500">{t('orders.active', 'Active')}</Badge>
                  </div>
                </div>
                
                <div className="space-y-1 mb-3">
                  {tab.items.map((item: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span>{item.quantity}x {item.name}</span>
                      <span>{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                
                <div className="flex items-center justify-between pt-3 border-t">
                  <span className="font-semibold">{t('orders.runningTotal', 'Running Total')}</span>
                  <span className="text-lg font-bold text-primary">{formatCurrency(tab.total)}</span>
                </div>
                
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" className="flex-1" disabled={!hasRealTabs} onClick={() => { if (tab.businessId) window.location.href = `/business/${tab.businessId}`; }}>
                    <Plus className="h-4 w-4 mr-1" />
                    {t('orders.addItems', 'Add Items')}
                  </Button>
                  <Button 
                    size="sm" 
                    className="flex-1" 
                    disabled={!hasRealTabs}
                    onClick={async () => {
                      if (hasRealTabs) {
                        try {
                          const response = await fetch(`/api/user/open-tabs/${tab.id}/close`, {
                            method: 'POST',
                            credentials: 'include'
                          });
                          if (response.ok) {
                            refetchTabs();
                          } else {
                            const err = await response.json().catch(() => ({}));
                            toast({ title: t('orders.closeTabError', 'Could not close tab'), description: err.error || t('common.tryAgain', 'Please try again.'), variant: 'destructive' });
                          }
                        } catch {
                          toast({ title: t('orders.closeTabError', 'Could not close tab'), description: t('common.tryAgain', 'Please try again.'), variant: 'destructive' });
                        }
                      }
                    }}
                  >
                    <CreditCard className="h-4 w-4 mr-1" />
                    {t('orders.closeTab', 'Close Tab')}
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
          <TabsList className="flex w-full overflow-x-auto h-auto p-1 mb-4">
            <TabsTrigger value="orders" className="flex items-center gap-1 py-3 text-xs shrink-0">
              <ClipboardList className="h-4 w-4" />
              <span>{t('orders.orders', 'Orders')}</span>
            </TabsTrigger>
            <TabsTrigger value="bookings" className="flex items-center gap-1 py-3 text-xs shrink-0">
              <CalendarCheck className="h-4 w-4" />
              <span>{t('orders.bookings', 'Bookings')}</span>
              {myBookings.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {myBookings.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="waitlist" className="flex items-center gap-1 py-3 text-xs shrink-0">
              <UserPlus className="h-4 w-4" />
              <span>{t('orders.waitlist', 'Waitlist')}</span>
              {myWaitlistEntries.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {myWaitlistEntries.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="rentals" className="flex items-center gap-1 py-3 text-xs shrink-0">
              <Key className="h-4 w-4" />
              <span>{t('orders.rentals', 'Rentals')}</span>
              {myRentalBookings.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {myRentalBookings.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="tabs" className="flex items-center gap-1 py-3 text-xs shrink-0">
              <CreditCard className="h-4 w-4" />
              <span>{t('orders.tabs', 'Tabs')}</span>
              {allTabs.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {allTabs.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="orders">
            {purchasesError ? (
              <LoadingFallback
                type="error"
                title="Unable to load orders"
                description="Please check your connection and try again."
                onRetry={() => refetchPurchases()}
              />
            ) : (
              <OrdersList 
                orders={myPurchases} 
                loading={loadingPurchases}
                emptyMessage={t('orders.noOrdersExplore')}
              />
            )}
          </TabsContent>
          
          <TabsContent value="bookings">
            {bookingsError ? (
              <LoadingFallback
                type="error"
                title="Unable to load bookings"
                description="Please check your connection and try again."
                onRetry={() => refetchBookings()}
              />
            ) : loadingBookings ? (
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
                  <p className="text-muted-foreground">{t('orders.noBookingsYet', 'No bookings yet')}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('orders.makeReservationDesc', 'Make a reservation at a restaurant or book a service')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              /* ── Upcoming / Past sub-toggle (1e) ── */
              (() => {
                const upcomingStatuses = new Set(['PENDING', 'CONFIRMED']);
                const upcomingBookings = myBookings.filter((b: any) => upcomingStatuses.has(b.status));
                const pastBookings = myBookings.filter((b: any) => !upcomingStatuses.has(b.status));

                const BookingCard = ({ booking }: { booking: any }) => (
                  <Card className="overflow-hidden border-l-4 border-l-primary">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          {booking.businessName && (
                            <p className="font-semibold truncate">{booking.businessName}</p>
                          )}
                          {booking.serviceName && (
                            <p className="text-sm text-primary/80 font-medium">{booking.serviceName}</p>
                          )}
                          <p className="text-sm text-muted-foreground">
                            {booking.startTime
                              ? new Date(booking.startTime).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
                              : t('orders.datePending', 'Date pending')}
                            {booking.startTime ? ` · ${new Date(booking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                          </p>
                          {booking.staffName && (
                            <p className="text-xs text-muted-foreground">With {booking.staffName}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 ml-3 shrink-0">
                          <Badge 
                            variant={booking.status === 'CONFIRMED' ? 'default' : 
                                     booking.status === 'COMPLETED' ? 'secondary' : 
                                     booking.status === 'CANCELLED' ? 'destructive' : 'outline'}
                          >
                            {booking.status}
                          </Badge>
                          {(booking.totalPrice || booking.totalAmount) && (
                            <p className="text-sm font-semibold">
                              ${parseFloat(booking.totalPrice || booking.totalAmount || 0).toFixed(2)}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      {booking.notes && (
                        <p className="text-sm text-muted-foreground border-t pt-2 mt-2">
                          {booking.notes}
                        </p>
                      )}
                      
                      {booking.status === 'PENDING' && (
                        <div className="bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded mt-2">
                          <p className="text-sm text-yellow-700 dark:text-yellow-400">
                            {t('orders.awaitingConfirmation', 'Awaiting confirmation from the business')}
                          </p>
                        </div>
                      )}
                      
                      {booking.status === 'CONFIRMED' && (
                        <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded mt-2">
                          <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
                            <CheckCircle className="h-4 w-4" />
                            {t('orders.bookingConfirmed', 'Your booking is confirmed!')}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );

                return (
                  <Tabs defaultValue="upcoming">
                    <TabsList className="mb-4 w-full">
                      <TabsTrigger value="upcoming" className="flex-1">
                        {t('orders.upcoming', 'Upcoming')}
                        {upcomingBookings.length > 0 && (
                          <Badge variant="secondary" className="ml-2">{upcomingBookings.length}</Badge>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="past" className="flex-1">
                        {t('orders.past', 'Past')}
                        {pastBookings.length > 0 && (
                          <Badge variant="secondary" className="ml-2">{pastBookings.length}</Badge>
                        )}
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="upcoming">
                      {upcomingBookings.length === 0 ? (
                        <p className="text-center py-8 text-muted-foreground text-sm">
                          {t('orders.noUpcomingBookings', 'No upcoming bookings')}
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {upcomingBookings.map((booking: any) => (
                            <BookingCard key={booking.id} booking={booking} />
                          ))}
                        </div>
                      )}
                    </TabsContent>
                    <TabsContent value="past">
                      {pastBookings.length === 0 ? (
                        <p className="text-center py-8 text-muted-foreground text-sm">
                          {t('orders.noPastBookings', 'No past bookings')}
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {pastBookings.map((booking: any) => (
                            <BookingCard key={booking.id} booking={booking} />
                          ))}
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                );
              })()
            )}
          </TabsContent>
          
          <TabsContent value="waitlist">
            {waitlistError ? (
              <LoadingFallback
                type="error"
                title="Unable to load waitlist"
                description="Please check your connection and try again."
                onRetry={() => refetchWaitlist()}
              />
            ) : loadingWaitlist ? (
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
            ) : myWaitlistEntries.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <UserPlus className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground">{t('orders.noWaitlistEntries', 'Not on any waitlists')}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('orders.waitlistDesc', 'When a restaurant is full, you can join their waitlist to be notified when a table opens up')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {myWaitlistEntries.map((entry: any) => {
                  const waitMinutes = Math.round((Date.now() - new Date(entry.created_at).getTime()) / 60000);
                  const estimatedWait = (entry.position || 1) * 15;
                  return (
                    <Card key={entry.id} className="overflow-hidden border-l-4 border-l-amber-400">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold">{entry.business_name || `Restaurant`}</h3>
                            <p className="text-sm text-muted-foreground">
                              {t('orders.joinedWaitlist', 'Joined')} {waitMinutes < 1 ? 'just now' : `${waitMinutes} min ago`}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={entry.status === 'NOTIFIED' ? 'default' : 'secondary'} className={entry.status === 'NOTIFIED' ? 'bg-green-500 animate-pulse' : ''}>
                              {entry.status === 'NOTIFIED' ? 'Table Ready!' : `#${entry.position || '—'} in line`}
                            </Badge>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                          <div className="flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>{entry.party_size} {entry.party_size === 1 ? 'guest' : 'guests'}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>~{Math.max(0, estimatedWait - waitMinutes)} min remaining</span>
                          </div>
                        </div>

                        {entry.status === 'NOTIFIED' && (
                          <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg mb-3">
                            <p className="text-sm text-green-700 dark:text-green-400 font-medium flex items-center gap-2">
                              <CheckCircle className="h-4 w-4" />
                              {t('orders.tableReady', 'Your table is ready! Head to the restaurant.')}
                            </p>
                          </div>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={async () => {
                            try {
                              await apiRequest('DELETE', `/api/dine-in-waitlist/my/${entry.id}`);
                              queryClient.invalidateQueries({ queryKey: ['/api/dine-in-waitlist/my'] });
                              toast({ title: t('orders.leftWaitlist', 'Left the waitlist') });
                            } catch {
                              toast({ title: t('common.error', 'Error'), description: t('orders.couldNotLeaveWaitlist', 'Could not leave waitlist'), variant: 'destructive' });
                            }
                          }}
                        >
                          <X className="h-4 w-4 mr-1" />
                          {t('orders.leaveWaitlist', 'Leave Waitlist')}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="rentals">
            {rentalsError ? (
              <LoadingFallback
                type="error"
                title="Unable to load rentals"
                description="Please check your connection and try again."
                onRetry={() => refetchRentals()}
              />
            ) : loadingRentals ? (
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
            ) : myRentalBookings.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Key className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground">{t('orders.noRentalsYet', 'No rentals yet')}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('orders.browseRentalsDesc', 'Browse service businesses to rent vehicles, equipment, and more')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {myRentalBookings.map((rental: any) => {
                  const statusColors: Record<string, string> = {
                    PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
                    CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
                    ACTIVE: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
                    COMPLETED: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400",
                    CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
                  };
                  const borderColor = rental.status === 'ACTIVE' ? 'border-l-green-500' : 
                                      rental.status === 'CONFIRMED' ? 'border-l-blue-500' : 
                                      rental.status === 'PENDING' ? 'border-l-yellow-500' : 'border-l-gray-300';
                  return (
                    <Card key={rental.id} className={`overflow-hidden border-l-4 ${borderColor}`}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold">{rental.listing?.name || `Rental #${rental.id}`}</h3>
                            <p className="text-xs text-muted-foreground">
                              {rental.listing?.category?.replace(/_/g, " ")}
                            </p>
                          </div>
                          <Badge className={statusColors[rental.status] || ""}>
                            {rental.status}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                          <div>
                            <span className="text-muted-foreground">{t('orders.start', 'Start')}:</span>{" "}
                            <span className="font-medium">{new Date(rental.startDate).toLocaleDateString()}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">{t('orders.end', 'End')}:</span>{" "}
                            <span className="font-medium">{new Date(rental.endDate).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-lg font-bold text-primary">${rental.totalAmount}</span>
                          {rental.depositAmount && (
                            <span className="text-xs text-muted-foreground">{t('orders.deposit', 'Deposit')}: ${rental.depositAmount}</span>
                          )}
                        </div>
                        {rental.pickupLocation && (
                          <p className="text-xs text-muted-foreground mt-2">
                            {t('orders.pickup', 'Pickup')}: {rental.pickupLocation}
                          </p>
                        )}
                        {rental.notes && (
                          <p className="text-xs text-muted-foreground mt-1 border-t pt-2">
                            {rental.notes}
                          </p>
                        )}
                        {rental.status === 'PENDING' && (
                          <div className="bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded mt-2">
                            <p className="text-sm text-yellow-700 dark:text-yellow-400">
                              {t('orders.awaitingConfirmation', 'Awaiting confirmation from the business')}
                            </p>
                          </div>
                        )}
                        {rental.status === 'ACTIVE' && (
                          <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded mt-2">
                            <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
                              <CheckCircle className="h-4 w-4" />
                              {t('orders.currentlyRented', 'Currently rented - Return by')} {new Date(rental.endDate).toLocaleDateString()}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="tabs">
            {tabsError ? (
              <LoadingFallback
                type="error"
                title="Unable to load open tabs"
                description="Please check your connection and try again."
                onRetry={() => refetchTabs()}
              />
            ) : (
              <TabManagement />
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Order Modification Dialog */}
      <Dialog open={!!editingOrder} onOpenChange={(open) => !open && setEditingOrder(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('orders.modifyOrder', 'Modify Order')}</DialogTitle>
            <DialogDescription>
              {t('orders.modifyOrderDesc', 'Add or update special instructions for your order. You have 5 minutes from order placement to make changes.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('orders.specialInstructions', 'Special Instructions')}</Label>
              <Textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder={t('orders.specialInstructionsPlaceholder', 'E.g., no onions, extra sauce, allergies...')}
                rows={4}
              />
            </div>
            {editingOrder && (
              <div className="text-sm text-muted-foreground">
                <p>{t('orders.order', 'Order')} #{editingOrder.id} - {editingOrder.items?.length || 0} {t('orders.items', 'items')}</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={() => editingOrder && modifyOrderMutation.mutate({ orderId: editingOrder.id, notes: editNotes })}
              disabled={modifyOrderMutation.isPending}
            >
              {modifyOrderMutation.isPending ? t('orders.saving', 'Saving...') : t('orders.saveChanges', 'Save Changes')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancellation Request Dialog */}
      <Dialog open={!!cancelRequestOrder} onOpenChange={(open) => { if (!open) { setCancelRequestOrder(null); setCancellationTicket(null); } }}>
        <DialogContent className="sm:max-w-md">
          {cancellationTicket ? (
            /* Confirmation step — shown after ticket is created */
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-green-700">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  {t('orders.cancellationRequested', 'Cancellation Requested')}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg p-4 space-y-2">
                  {(cancellationTicket.ticketNumber || cancellationTicket.id) && (
                    <p className="text-sm font-semibold">
                      {t('orders.ticketNumber', 'Ticket')}: #{cancellationTicket.ticketNumber || cancellationTicket.id}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {t('orders.cancellationRequestedDesc', 'Your cancellation request has been sent to our support team.')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('orders.expectResponseIn', 'Expect a response within 24 hours.')}
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => { setCancelRequestOrder(null); setCancellationTicket(null); }}>
                  {t('common.close', 'Close')}
                </Button>
              </DialogFooter>
            </>
          ) : (
            /* Request step */
            <>
              <DialogHeader>
                <DialogTitle>{t('orders.requestCancellation', 'Request Cancellation')}</DialogTitle>
                <DialogDescription>
                  {t('orders.cancellationRequestDesc', 'The 5-minute instant cancellation window has passed. We\'ll submit a cancellation request to our support team on your behalf.')}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {cancelRequestOrder && (
                  <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                    <p className="font-medium">{t('orders.order', 'Order')} #{cancelRequestOrder.id}</p>
                    <p>{cancelRequestOrder.businessName} · {cancelRequestOrder.items?.length || 0} {t('orders.items', 'items')}</p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>{t('orders.reasonForCancellation', 'Reason for Cancellation')} ({t('common.optional', 'optional')})</Label>
                  <Textarea
                    value={cancelRequestReason}
                    onChange={(e) => setCancelRequestReason(e.target.value)}
                    placeholder={t('orders.cancellationReasonPlaceholder', 'E.g., ordered by mistake, changed my mind...')}
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCancelRequestOrder(null)}>
                  {t('common.close', 'Close')}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => cancelRequestOrder && requestCancellationMutation.mutate({ orderId: cancelRequestOrder.id, reason: cancelRequestReason })}
                  disabled={requestCancellationMutation.isPending}
                >
                  {requestCancellationMutation.isPending ? t('common.sending', 'Sending...') : t('orders.sendRequest', 'Send Request')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Order Rating Dialog */}
      <Dialog open={!!ratingOrder} onOpenChange={(open) => !open && setRatingOrder(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              {t('orders.rateYourOrder', 'Rate Your Order')}
            </DialogTitle>
            <DialogDescription>
              {t('orders.rateExperienceWith', 'How was your experience with')} {ratingOrder?.businessName}?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingValue(star)}
                  className="p-1 hover:scale-110 transition-transform"
                >
                  <Star 
                    className={`h-8 w-8 transition-colors ${
                      star <= ratingValue 
                        ? 'fill-yellow-400 text-yellow-400' 
                        : 'text-gray-300 hover:text-yellow-300'
                    }`} 
                  />
                </button>
              ))}
            </div>
            <div className="text-center text-sm text-muted-foreground">
              {ratingValue === 0 && t('orders.tapToRate', 'Tap a star to rate')}
              {ratingValue === 1 && t('orders.ratingPoor', 'Poor')}
              {ratingValue === 2 && t('orders.ratingFair', 'Fair')}
              {ratingValue === 3 && t('orders.ratingGood', 'Good')}
              {ratingValue === 4 && t('orders.ratingVeryGood', 'Very Good')}
              {ratingValue === 5 && t('orders.ratingExcellent', 'Excellent!')}
            </div>
            <div className="space-y-2">
              <Label>{t('orders.commentsOptional', 'Comments (optional)')}</Label>
              <Textarea
                placeholder={t('orders.tellUsExperience', 'Tell us about your experience...')}
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRatingOrder(null)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={() => ratingOrder && rateOrderMutation.mutate({
                orderId: ratingOrder.id,
                rating: ratingValue,
                comment: ratingComment
              })}
              disabled={ratingValue === 0 || rateOrderMutation.isPending}
            >
              {rateOrderMutation.isPending ? t('orders.submitting', 'Submitting...') : t('orders.submitRating', 'Submit Rating')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Order Items Modification Dialog */}
      <Dialog open={!!modifyingItemsOrder} onOpenChange={(open) => !open && setModifyingItemsOrder(null)}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-blue-500" />
              {t('orders.modifyOrderItems', 'Modify Order Items')}
            </DialogTitle>
            <DialogDescription>
              {t('orders.modifyOrderItemsDesc', 'Adjust quantities or remove items from Order #{{id}}. Only available for pending orders.').replace('{{id}}', String(modifyingItemsOrder?.id || ''))}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {modifiedItems.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>{t('orders.noItemsRemaining', 'No items remaining. Add at least one item to save.')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {modifiedItems.map((item, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatCurrency(parseFloat(item.price) || 0)} {t('orders.each', 'each')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0"
                        onClick={() => updateItemQuantity(index, -1)}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-medium">{item.quantity || 1}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0"
                        onClick={() => updateItemQuantity(index, 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => removeItem(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {modifiedItems.length > 0 && (
              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t('orders.subtotal', 'Subtotal')}</span>
                  <span>{formatCurrency(calculateModifiedTotals().subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t('orders.tax', 'Tax')}</span>
                  <span>{formatCurrency(calculateModifiedTotals().tax)}</span>
                </div>
                <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                  <span>{t('orders.newTotal', 'New Total')}</span>
                  <span className="text-primary">{formatCurrency(calculateModifiedTotals().total)}</span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setModifyingItemsOrder(null)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={handleSaveModifiedItems}
              disabled={modifiedItems.length === 0 || modifyOrderItemsMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {modifyOrderItemsMutation.isPending ? t('orders.saving', 'Saving...') : t('orders.saveChanges', 'Save Changes')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
