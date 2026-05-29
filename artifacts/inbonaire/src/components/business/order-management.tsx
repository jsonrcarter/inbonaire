import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest } from "@/lib/queryClient";
import { 
  Clock, 
  CheckCircle, 
  XCircle, 
  ChefHat, 
  Package, 
  Search,
  RefreshCw,
  Phone,
  MapPin,
  User,
  DollarSign,
  Calendar,
  CalendarCheck,
  Users,
  Utensils,
  Car,
  Ticket,
  Scissors,
  Briefcase,
  Hash,
  ShoppingCart,
  Pencil,
  Plus,
  Minus,
  Trash2,
  Save,
  Truck,
  Navigation,
  PackageCheck,
  AlertTriangle,
  type LucideIcon
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface OrderItem {
  id: number;
  name: string;
  quantity: number;
  price: number;
  notes?: string;
  modifiers?: string[];
}

interface Order {
  id: number;
  orderNumber: string;
  status: string;
  totalAmount: string | number;
  subtotal: string | number;
  taxAmount?: string | number;
  tipAmount?: string | number;
  paymentStatus: string;
  paymentMethod?: string;
  serviceType: string;
  specialInstructions?: string;
  estimatedTime?: number;
  scheduledFor?: string;
  createdAt: string;
  updatedAt: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAccountNumber?: string;
  items?: OrderItem[];
  refundAmount?: string | number;
  manualPayoutRequired?: boolean;
}

interface OrderManagementProps {
  businessId: number;
  businessType: 'restaurant' | 'retail' | 'service';
}

interface Booking {
  id: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAccountNumber?: string;
  bookingDate: string;
  startTime: string;
  endTime?: string;
  partySize?: number;
  serviceType: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
  notes?: string;
  specialRequests?: string;
  createdAt: string;
}

interface DeliveryOrder {
  id: number;
  orderId: number;
  businessId: number;
  driverId?: number;
  driverUserId?: number;
  customerId: number;
  deliveryStatus: string;
  estimatedDeliveryTime?: number;
  deliveryNotes?: string;
  deliveryAddress?: string | { address?: string; city?: string; [key: string]: string | undefined };
  customerPhone?: string;
  createdAt: string;
  order?: {
    id: number;
    orderNumber: string;
    status: string;
    totalAmount: string;
    createdAt: string;
  };
  customer?: {
    id: number;
    fullName: string;
    phone?: string;
    email?: string;
  };
  driver?: {
    id: number;
    position: string;
    userId: number;
    name: string;
  };
}

interface Employee {
  id: number;
  userId: number;
  businessId: number;
  position: string;
  status: string;
  fullName?: string;
  user?: {
    fullName?: string;
    username?: string;
  };
}

const STATUS_FLOW = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: []
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-500',
  CONFIRMED: 'bg-blue-500',
  PREPARING: 'bg-orange-500',
  READY: 'bg-green-500',
  COMPLETED: 'bg-gray-500',
  CANCELLED: 'bg-red-500',
  REJECTED: 'bg-red-700'
};

const STATUS_ICONS: Record<string, LucideIcon> = {
  PENDING: Clock,
  CONFIRMED: CheckCircle,
  PREPARING: ChefHat,
  READY: Package,
  COMPLETED: CheckCircle,
  CANCELLED: XCircle,
  REJECTED: XCircle
};

export function OrderManagement({ businessId, businessType }: OrderManagementProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: business } = useQuery({
    queryKey: [`/api/businesses/${businessId}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}`);
      if (!res.ok) throw new Error('Failed to fetch business');
      return res.json();
    },
    enabled: !!businessId,
    staleTime: 5 * 60 * 1000,
  });

  const businessTaxRate = (business?.taxRateEnabled && business?.taxRate)
    ? parseFloat(business.taxRate)
    : 0;
  const [activeTab, setActiveTab] = useState("active");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedItems, setEditedItems] = useState<OrderItem[]>([]);
  const [assignDriverDialogOpen, setAssignDriverDialogOpen] = useState(false);
  const [assignDriverTarget, setAssignDriverTarget] = useState<{ orderId: number } | null>(null);

  // Order modification mutation (Feature 50)
  const modifyOrderMutation = useMutation({
    mutationFn: async ({ orderId, items }: { orderId: number; items: OrderItem[] }) => {
      const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const tax = subtotal * businessTaxRate;
      const total = subtotal + tax;
      
      return apiRequest('PATCH', `/api/orders/${orderId}/items`, {
        items,
        subtotal: subtotal.toFixed(2),
        tax: tax.toFixed(2),
        total: total.toFixed(2),
        modificationNote: t('business.orders.modifiedByStaff', 'Order modified by staff')
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', businessId] });
      setIsEditing(false);
      toast({
        title: t('business.orders.orderModified', 'Order Modified'),
        description: t('business.orders.orderModifiedDesc', 'The order items have been updated successfully.'),
      });
    },
    onError: (error: Error) => {
      toast({
        title: t('business.orders.modificationFailed', 'Modification Failed'),
        description: error.message || t('business.orders.failedModifyItems', 'Failed to modify order items'),
        variant: 'destructive',
      });
    }
  });

  const handleStartEdit = () => {
    if (selectedOrder?.items) {
      setEditedItems([...selectedOrder.items]);
      setIsEditing(true);
    }
  };

  const handleCancelEdit = () => {
    setEditedItems([]);
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    if (selectedOrder && editedItems.length > 0) {
      modifyOrderMutation.mutate({ orderId: selectedOrder.id, items: editedItems });
    }
  };

  const handleQuantityChange = (itemId: number, delta: number) => {
    setEditedItems(items =>
      items.map(item => {
        if (item.id === itemId) {
          const newQty = Math.max(1, item.quantity + delta);
          return { ...item, quantity: newQty };
        }
        return item;
      })
    );
  };

  const handleRemoveItem = (itemId: number) => {
    setEditedItems(items => items.filter(item => item.id !== itemId));
  };

  const canModifyOrder = (status: string) => {
    return ['PENDING', 'CONFIRMED', 'PREPARING'].includes(status);
  };

  const { data: serverOrders = [], isLoading, refetch } = useQuery<Order[]>({
    queryKey: ['/api/business/orders', businessId],
    queryFn: async () => {
      const response = await fetch(`/api/business/orders/${businessId}`, {
        credentials: 'include'
      });
      if (!response.ok) throw new Error(t('business.orders.failedFetchOrders', 'Failed to fetch orders'));
      return response.json();
    },
    refetchInterval: 30000
  });

  // Use real orders only - no mock data fallback
  const orders = serverOrders;

  // Fetch real bookings from API
  const { data: serverBookings = [] } = useQuery<Booking[]>({
    queryKey: ['/api/bookings/business', businessId],
    queryFn: async () => {
      const response = await fetch(`/api/bookings/business/${businessId}`, {
        credentials: 'include'
      });
      if (!response.ok) return [];
      return response.json();
    },
    refetchInterval: 30000
  });

  const upcomingBookings = serverBookings.filter(b => 
    ['PENDING', 'CONFIRMED'].includes(b.status)
  );

  const { data: deliveryOrders = [], refetch: refetchDeliveries } = useQuery<DeliveryOrder[]>({
    queryKey: ['/api/business/deliveries', businessId],
    queryFn: async () => {
      const response = await fetch(`/api/business/deliveries`, {
        credentials: 'include'
      });
      if (!response.ok) return [];
      return response.json();
    },
    refetchInterval: 15000
  });

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ['/api/business', businessId, 'employees'],
    queryFn: async () => {
      const response = await fetch(`/api/business/${businessId}/employees`, {
        credentials: 'include'
      });
      if (!response.ok) return [];
      return response.json();
    }
  });

  const { data: businessDrivers = [] } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'drivers'],
    queryFn: async () => {
      const response = await fetch(`/api/business/${businessId}/drivers`, {
        credentials: 'include'
      });
      if (!response.ok) return [];
      return response.json();
    }
  });

  const assignDriverToOrderMutation = useMutation({
    mutationFn: async ({ orderId, driverUserId }: { orderId: number; driverUserId: number }) => {
      return apiRequest('POST', `/api/orders/${orderId}/assign-driver`, { driverUserId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/deliveries', businessId] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', businessId] });
      setAssignDriverDialogOpen(false);
      setAssignDriverTarget(null);
      toast({ title: 'Driver assigned', description: 'The driver has been assigned to this order.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to assign driver', description: error.message, variant: 'destructive' });
    },
  });

  const activeDeliveries = deliveryOrders.filter(d =>
    ['PENDING', 'ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(d.deliveryStatus)
  );

  const assignDriverMutation = useMutation({
    mutationFn: async ({ orderId, driverId }: { orderId: number; driverId: number }) => {
      return apiRequest('POST', `/api/orders/${orderId}/assign-driver`, { driverUserId: driverId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/deliveries', businessId] });
      toast({
        title: 'Driver Assigned',
        description: 'A driver has been assigned to this delivery.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: t("common.error"),
        description: error.message || 'Failed to assign driver',
        variant: "destructive",
      });
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: number; status: string }) => {
      return apiRequest('PATCH', `/api/orders/${orderId}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', businessId] });
      toast({
        title: t("business.orders.statusUpdated"),
        description: t("business.orders.statusUpdatedDesc"),
      });
    },
    onError: (error: Error) => {
      toast({
        title: t("common.error"),
        description: error.message || t("business.orders.statusUpdateFailed"),
        variant: "destructive",
      });
    }
  });

  const updateBookingStatusMutation = useMutation({
    mutationFn: async ({ bookingId, status }: { bookingId: number; status: string }) => {
      return apiRequest('PATCH', `/api/bookings/${bookingId}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bookings/business', businessId] });
      toast({
        title: t('business.orders.bookingUpdated', 'Booking Updated'),
        description: t('business.orders.bookingUpdatedDesc', 'Booking status has been updated successfully.'),
      });
    },
    onError: (error: Error) => {
      toast({
        title: t("common.error"),
        description: error.message || t('business.orders.failedUpdateBooking', 'Failed to update booking status'),
        variant: "destructive",
      });
    }
  });

  const activeOrders = orders.filter(order => 
    ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'].includes(order.status)
  );
  
  const completedOrders = orders.filter(order => 
    ['COMPLETED', 'CANCELLED', 'REJECTED'].includes(order.status)
  );

  const filteredOrders = (activeTab === "active" ? activeOrders : completedOrders)
    .filter(order => 
      order.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customerName?.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const handleStatusChange = (orderId: number, newStatus: string) => {
    updateStatusMutation.mutate({ orderId, status: newStatus });
  };

  const openOrderDetails = (order: Order) => {
    setSelectedOrder(order);
    setDetailsOpen(true);
  };

  const getNextStatus = (currentStatus: string): string | null => {
    const nextStatuses = STATUS_FLOW[currentStatus as keyof typeof STATUS_FLOW] || [];
    return nextStatuses.find(s => s !== 'CANCELLED') || null;
  };

  const getNextStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      CONFIRMED: t("business.orders.actions.confirm"),
      PREPARING: t("business.orders.actions.startPreparing"),
      READY: t("business.orders.actions.markReady"),
      COMPLETED: t("business.orders.actions.complete")
    };
    return labels[status] || status;
  };

  const formatOrderTime = (dateString: string) => {
    const date = new Date(dateString);
    return formatDistanceToNow(date, { addSuffix: true });
  };

  const formatCurrency = (amount: string | number) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return `$${num.toFixed(2)}`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("business.orders.title")}</h2>
          <p className="text-muted-foreground">
            {activeOrders.length} {t("business.orders.activeOrders")} • {completedOrders.length} {t("business.orders.completedToday")}
          </p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("business.orders.searchPlaceholder")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-64"
            />
          </div>
          <Button variant="outline" size="icon" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="active" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            {t("business.orders.active")} ({activeOrders.length})
          </TabsTrigger>
          <TabsTrigger value="bookings" className="flex items-center gap-2">
            <CalendarCheck className="h-4 w-4" />
            {t('business.orders.bookings', 'Bookings')} ({upcomingBookings.length})
          </TabsTrigger>
          <TabsTrigger value="deliveries" className="flex items-center gap-2">
            <Truck className="h-4 w-4" />
            Deliveries ({activeDeliveries.length})
          </TabsTrigger>
          <TabsTrigger value="completed" className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4" />
            {t("business.orders.history")} ({completedOrders.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4">
          {activeOrders.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Package className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">{t("business.orders.noActiveOrders")}</h3>
                <p className="text-muted-foreground text-center">
                  {t("business.orders.noActiveOrdersDesc")}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredOrders.map((order) => {
                const StatusIcon = STATUS_ICONS[order.status] || Clock;
                const nextStatus = getNextStatus(order.status);
                
                return (
                  <Card key={order.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-3">
                            <Badge className={`${STATUS_COLORS[order.status]} text-white`}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {t(`business.orders.status.${order.status.toLowerCase()}`)}
                            </Badge>
                            <span className="font-mono font-bold">#{order.orderNumber}</span>
                            <Badge variant="outline">{order.serviceType}</Badge>
                          </div>
                          
                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                            {order.customerName && (
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {order.customerName}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatOrderTime(order.createdAt)}
                            </span>
                            <span className="flex items-center gap-1">
                              <DollarSign className="h-3 w-3" />
                              {formatCurrency(order.totalAmount)}
                            </span>
                          </div>

                          {order.specialInstructions && (
                            <p className="text-sm bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded border border-yellow-200 dark:border-yellow-800">
                              {order.specialInstructions}
                            </p>
                          )}
                        </div>

                        <div className="flex gap-2 flex-wrap">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => openOrderDetails(order)}
                          >
                            {t("business.orders.viewDetails")}
                          </Button>
                          
                          {nextStatus && (
                            <Button 
                              size="sm"
                              onClick={() => handleStatusChange(order.id, nextStatus)}
                              disabled={updateStatusMutation.isPending}
                            >
                              {getNextStatusLabel(nextStatus)}
                            </Button>
                          )}

                          {order.serviceType === 'DELIVERY' && (() => {
                            const linked = deliveryOrders.find(d => d.orderId === order.id);
                            const assignedDriver = linked?.driver;
                            if (assignedDriver) {
                              return (
                                <div className="flex items-center gap-1">
                                  <Badge variant="outline" className="text-xs gap-1 text-blue-600 border-blue-200">
                                    <Truck className="h-3 w-3" />
                                    {assignedDriver.name}
                                  </Badge>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => { setAssignDriverTarget({ orderId: order.id }); setAssignDriverDialogOpen(true); }}
                                  >
                                    Reassign
                                  </Button>
                                </div>
                              );
                            }
                            return (
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                                onClick={() => { setAssignDriverTarget({ orderId: order.id }); setAssignDriverDialogOpen(true); }}
                              >
                                <Truck className="h-3 w-3" />
                                Assign Driver
                              </Button>
                            );
                          })()}

                          {order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && order.status !== 'REJECTED' && (
                            <Button 
                              variant="destructive" 
                              size="sm"
                              onClick={() => handleStatusChange(order.id, 'CANCELLED')}
                              disabled={updateStatusMutation.isPending}
                            >
                              {t("business.orders.actions.cancel")}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="bookings" className="mt-4">
          {serverBookings.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CalendarCheck className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">{t('business.orders.noUpcomingBookings', 'No Upcoming Bookings')}</h3>
                <p className="text-muted-foreground text-center">
                  {t('business.orders.noUpcomingBookingsDesc', 'When customers make reservations or appointments, they will appear here.')}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">{t('business.orders.customerBookings', 'Customer Bookings & Reservations')}</h3>
                <Badge variant="outline" className="text-sm">
                  {upcomingBookings.length} {t('business.orders.upcoming', 'upcoming')}
                </Badge>
              </div>
              
              {serverBookings.map((booking) => {
                const getBookingIcon = () => {
                  if (businessType === 'restaurant') return Utensils;
                  if (booking.serviceType.toLowerCase().includes('car') || booking.serviceType.toLowerCase().includes('rental')) return Car;
                  if (booking.serviceType.toLowerCase().includes('tour') || booking.serviceType.toLowerCase().includes('snorkel')) return Ticket;
                  if (booking.serviceType.toLowerCase().includes('hair') || booking.serviceType.toLowerCase().includes('spa')) return Scissors;
                  return Briefcase;
                };
                const BookingIcon = getBookingIcon();
                
                const getStatusColor = (status: string) => {
                  switch (status) {
                    case 'CONFIRMED': return 'bg-green-500';
                    case 'PENDING': return 'bg-yellow-500';
                    case 'CANCELLED': return 'bg-red-500';
                    case 'COMPLETED': return 'bg-blue-500';
                    case 'NO_SHOW': return 'bg-gray-500';
                    default: return 'bg-gray-400';
                  }
                };
                
                const bookingDate = new Date(booking.bookingDate);
                const isToday = bookingDate.toDateString() === new Date().toDateString();
                const isTomorrow = bookingDate.toDateString() === new Date(Date.now() + 24 * 60 * 60000).toDateString();
                
                return (
                  <Card key={booking.id} className={`hover:shadow-md transition-shadow ${isToday ? 'border-l-4 border-l-green-500' : ''}`}>
                    <CardContent className="p-4">
                      <div className="flex flex-col lg:flex-row gap-4 lg:items-start justify-between">
                        <div className="flex-1 space-y-3">
                          <div className="flex items-center gap-3 flex-wrap">
                            <Badge className={`${getStatusColor(booking.status)} text-white`}>
                              {t(`business.orders.status.${booking.status.toLowerCase()}`, booking.status)}
                            </Badge>
                            <div className="flex items-center gap-2 text-sm font-medium">
                              <BookingIcon className="h-4 w-4 text-primary" />
                              {booking.serviceType}
                            </div>
                            {isToday && (
                              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                {t('business.orders.today', 'Today')}
                              </Badge>
                            )}
                            {isTomorrow && (
                              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                                {t('business.orders.tomorrow', 'Tomorrow')}
                              </Badge>
                            )}
                          </div>
                          
                          <div className="flex flex-wrap gap-4 text-sm">
                            <span className="flex items-center gap-1 font-medium">
                              <User className="h-4 w-4 text-muted-foreground" />
                              {booking.customerName}
                            </span>
                            {booking.customerAccountNumber && (
                              <Badge variant="secondary" className="font-mono text-xs">
                                <Hash className="h-3 w-3 mr-1" />
                                {booking.customerAccountNumber}
                              </Badge>
                            )}
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Phone className="h-4 w-4" />
                              {booking.customerPhone}
                            </span>
                            {booking.partySize && (
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <Users className="h-4 w-4" />
                                {booking.partySize} {booking.partySize === 1 ? t('business.orders.guest', 'guest') : t('business.orders.guests', 'guests')}
                              </span>
                            )}
                          </div>
                          
                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              {format(bookingDate, 'EEE, MMM d, yyyy')}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {booking.startTime}
                              {booking.endTime && ` - ${booking.endTime}`}
                            </span>
                          </div>
                          
                          {(booking.notes || booking.specialRequests) && (
                            <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                              {booking.notes && (
                                <p><span className="font-medium">{t('business.orders.notes', 'Notes')}:</span> {booking.notes}</p>
                              )}
                              {booking.specialRequests && (
                                <p><span className="font-medium">{t('business.orders.specialRequestsLabel', 'Special Requests')}:</span> {booking.specialRequests}</p>
                              )}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-2 lg:flex-col">
                          {booking.status === 'PENDING' && (
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700"
                              onClick={() => updateBookingStatusMutation.mutate({ bookingId: booking.id, status: 'CONFIRMED' })}
                              disabled={updateBookingStatusMutation.isPending}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              {t('business.orders.confirmBooking', 'Confirm')}
                            </Button>
                          )}
                          {booking.status === 'CONFIRMED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateBookingStatusMutation.mutate({ bookingId: booking.id, status: 'COMPLETED' })}
                              disabled={updateBookingStatusMutation.isPending}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              {t('business.orders.checkIn', 'Check In')}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (booking.customerPhone) {
                                window.open(`tel:${booking.customerPhone}`, '_self');
                              } else {
                                toast({ title: t('business.orders.noPhoneNumber', 'No Phone Number'), description: t('business.orders.noPhoneNumberDesc', 'This booking has no phone number on file.'), variant: "destructive" });
                              }
                            }}
                          >
                            <Phone className="h-4 w-4 mr-1" />
                            {t('business.orders.call', 'Call')}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="deliveries" className="mt-4">
          {deliveryOrders.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Truck className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">No Delivery Orders</h3>
                <p className="text-muted-foreground text-center">
                  When customers place delivery orders, they will appear here for driver assignment and tracking.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold">Active Deliveries</h3>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {activeDeliveries.length} active
                  </Badge>
                  <Button variant="outline" size="icon" onClick={() => refetchDeliveries()}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {deliveryOrders.map((delivery) => {
                const statusColors: Record<string, string> = {
                  'PENDING': 'bg-yellow-500',
                  'ASSIGNED': 'bg-blue-500',
                  'PICKED_UP': 'bg-orange-500',
                  'OUT_FOR_DELIVERY': 'bg-purple-500',
                  'DELIVERED': 'bg-green-500',
                  'CANCELLED': 'bg-red-500',
                };

                const statusLabels: Record<string, string> = {
                  'PENDING': 'Awaiting Driver',
                  'ASSIGNED': 'Driver Assigned',
                  'PICKED_UP': 'Picked Up',
                  'OUT_FOR_DELIVERY': 'In Transit',
                  'DELIVERED': 'Delivered',
                  'CANCELLED': 'Cancelled',
                };

                const StatusIcons: Record<string, LucideIcon> = {
                  'PENDING': Clock,
                  'ASSIGNED': User,
                  'PICKED_UP': Package,
                  'OUT_FOR_DELIVERY': Navigation,
                  'DELIVERED': PackageCheck,
                  'CANCELLED': XCircle,
                };

                const DeliveryStatusIcon = StatusIcons[delivery.deliveryStatus] || Clock;
                const addressText = delivery.deliveryAddress
                  ? (typeof delivery.deliveryAddress === 'string'
                    ? delivery.deliveryAddress
                    : delivery.deliveryAddress?.address || JSON.stringify(delivery.deliveryAddress))
                  : 'No address provided';

                return (
                  <Card key={delivery.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex flex-col lg:flex-row gap-4 lg:items-start justify-between">
                        <div className="flex-1 space-y-3">
                          <div className="flex items-center gap-3 flex-wrap">
                            <Badge className={`${statusColors[delivery.deliveryStatus] || 'bg-gray-500'} text-white`}>
                              <DeliveryStatusIcon className="h-3 w-3 mr-1" />
                              {statusLabels[delivery.deliveryStatus] || delivery.deliveryStatus}
                            </Badge>
                            {delivery.order && (
                              <span className="font-mono font-bold">#{delivery.order.orderNumber}</span>
                            )}
                            {delivery.order && (
                              <Badge variant="outline">
                                <DollarSign className="h-3 w-3 mr-1" />
                                ${parseFloat(delivery.order.totalAmount).toFixed(2)}
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-4 text-sm">
                            {delivery.customer && (
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3 text-muted-foreground" />
                                {delivery.customer.fullName}
                              </span>
                            )}
                            {(delivery.customerPhone || delivery.customer?.phone) && (
                              <span className="flex items-center gap-1">
                                <Phone className="h-3 w-3 text-muted-foreground" />
                                {delivery.customerPhone || delivery.customer?.phone}
                              </span>
                            )}
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {formatOrderTime(delivery.createdAt)}
                            </span>
                          </div>

                          <div className="flex items-start gap-2 text-sm bg-muted/50 p-2 rounded">
                            <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                            <span>{addressText}</span>
                          </div>

                          {delivery.driver && (
                            <div className="flex items-center gap-2 text-sm">
                              <Car className="h-4 w-4 text-blue-500" />
                              <span className="font-medium">Driver:</span>
                              <span>{delivery.driver.name}</span>
                              <Badge variant="outline" className="text-xs">{delivery.driver.position}</Badge>
                            </div>
                          )}

                          {delivery.estimatedDeliveryTime && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              Est. {delivery.estimatedDeliveryTime} min delivery
                            </div>
                          )}

                          {delivery.deliveryNotes && (
                            <p className="text-sm bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded border border-yellow-200 dark:border-yellow-800">
                              {delivery.deliveryNotes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 min-w-[200px]">
                          {(delivery.deliveryStatus === 'PENDING' || delivery.deliveryStatus === 'ASSIGNED') && (
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">
                                {delivery.deliveryStatus === 'ASSIGNED' ? 'Reassign Driver' : 'Assign Driver'}
                              </Label>
                              <Select
                                onValueChange={(value) => {
                                  assignDriverToOrderMutation.mutate({
                                    orderId: delivery.orderId,
                                    driverUserId: parseInt(value)
                                  });
                                }}
                              >
                                <SelectTrigger className="w-full">
                                  <SelectValue placeholder={delivery.driver ? delivery.driver.name : 'Select driver...'} />
                                </SelectTrigger>
                                <SelectContent>
                                  {businessDrivers.filter((d: any) => d.isActive).map((driver: any) => (
                                    <SelectItem key={driver.id} value={String(driver.userId)}>
                                      {driver.fullName || driver.username || `Driver #${driver.id}`}
                                      {driver.activeDeliveryCount > 0 && ` (${driver.activeDeliveryCount} active)`}
                                    </SelectItem>
                                  ))}
                                  {businessDrivers.filter((d: any) => d.isActive).length === 0 && (
                                    <div className="p-2 text-sm text-muted-foreground text-center">
                                      No active drivers. Ask an admin to register drivers.
                                    </div>
                                  )}
                                </SelectContent>
                              </Select>
                            </div>
                          )}

                          {delivery.deliveryStatus === 'ASSIGNED' && (
                            <Badge variant="outline" className="justify-center py-2 text-blue-600">
                              <User className="h-3 w-3 mr-1" />
                              Waiting for pickup scan
                            </Badge>
                          )}

                          {delivery.deliveryStatus === 'OUT_FOR_DELIVERY' && (
                            <Badge variant="outline" className="justify-center py-2 text-purple-600">
                              <Navigation className="h-3 w-3 mr-1" />
                              Out for delivery
                            </Badge>
                          )}

                          {delivery.deliveryStatus === 'DELIVERED' && (
                            <Badge variant="outline" className="justify-center py-2 text-green-600">
                              <PackageCheck className="h-3 w-3 mr-1" />
                              Delivered successfully
                            </Badge>
                          )}

                          {(delivery.customerPhone || delivery.customer?.phone) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const phone = delivery.customerPhone || delivery.customer?.phone;
                                if (phone) window.open(`tel:${phone}`, '_self');
                              }}
                            >
                              <Phone className="h-4 w-4 mr-1" />
                              Call Customer
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="completed" className="mt-4">
          {completedOrders.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CheckCircle className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">{t("business.orders.noCompletedOrders")}</h3>
                <p className="text-muted-foreground text-center">
                  {t("business.orders.noCompletedOrdersDesc")}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const StatusIcon = STATUS_ICONS[order.status] || Clock;
                
                return (
                  <Card key={order.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <Badge className={`${STATUS_COLORS[order.status]} text-white`}>
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {t(`business.orders.status.${order.status.toLowerCase()}`)}
                          </Badge>
                          <span className="font-mono font-bold">#{order.orderNumber}</span>
                          <span className="text-muted-foreground">
                            {formatCurrency(order.totalAmount)}
                          </span>
                          <span className="text-muted-foreground text-sm">
                            {formatOrderTime(order.createdAt)}
                          </span>
                          {order.manualPayoutRequired && (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              {t("business.orders.manualPayoutRequired", "Manual Payout Required")}
                            </Badge>
                          )}
                          {order.refundAmount && parseFloat(String(order.refundAmount)) > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {t("business.orders.refunded", "Refunded")}: {formatCurrency(order.refundAmount)}
                            </Badge>
                          )}
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => openOrderDetails(order)}
                        >
                          {t("business.orders.viewDetails")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-lg">
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {t("business.orders.orderDetails")} #{selectedOrder.orderNumber}
                </DialogTitle>
                <DialogDescription>
                  <Badge className={`${STATUS_COLORS[selectedOrder.status]} text-white mt-2`}>
                    {t(`business.orders.status.${selectedOrder.status.toLowerCase()}`)}
                  </Badge>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-3">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{t("business.orders.customer")}:</span>
                    <span>{selectedOrder.customerName || t("common.notAvailable")}</span>
                  </div>
                  
                  {selectedOrder.customerPhone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{t("business.orders.phone")}:</span>
                      <span>{selectedOrder.customerPhone}</span>
                    </div>
                  )}

                  {selectedOrder.customerAccountNumber && (
                    <div className="flex items-center gap-2">
                      <Hash className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{t('business.orders.profileId', 'Profile ID')}:</span>
                      <Badge variant="secondary" className="font-mono">
                        {selectedOrder.customerAccountNumber}
                      </Badge>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{t("business.orders.serviceType")}:</span>
                    <Badge variant="outline">{selectedOrder.serviceType}</Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{t("business.orders.orderDate")}:</span>
                    <span>{format(new Date(selectedOrder.createdAt), 'PPp')}</span>
                  </div>

                  {selectedOrder.refundAmount && parseFloat(String(selectedOrder.refundAmount)) > 0 && (
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{t("business.orders.refundAmount", "Refund Amount")}:</span>
                      <span>{formatCurrency(selectedOrder.refundAmount)}</span>
                    </div>
                  )}

                  {selectedOrder.manualPayoutRequired && (
                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 rounded-lg p-3 flex items-start gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                          {t("business.orders.manualPayoutRequired", "Manual Payout Required")}
                        </p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                          {t("business.orders.manualPayoutDesc", "This order was paid via card/bank. The refund of {amount} must be processed manually outside the platform.").replace("{amount}", formatCurrency(selectedOrder.refundAmount || 0))}
                        </p>
                      </div>
                    </div>
                  )}

                </div>

                {selectedOrder.specialInstructions && (
                  <div className="bg-muted p-3 rounded-lg">
                    <p className="text-sm font-medium mb-1">{t("business.orders.specialInstructions")}:</p>
                    <p className="text-sm">{selectedOrder.specialInstructions}</p>
                  </div>
                )}

                {selectedOrder.items && selectedOrder.items.length > 0 && (
                  <div className="border-t pt-4">
                    <div className="flex items-center gap-2 mb-3">
                      <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                      <h4 className="font-medium">{t('business.orders.orderItems', 'Order Items')}</h4>
                      {canModifyOrder(selectedOrder.status) && !isEditing && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto h-7 text-xs"
                          onClick={handleStartEdit}
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          {t('business.orders.editItems', 'Edit Items')}
                        </Button>
                      )}
                      {!isEditing && (
                        <Badge variant="outline" className={canModifyOrder(selectedOrder.status) ? "" : "ml-auto"}>
                          {selectedOrder.items.length} {selectedOrder.items.length === 1 ? t('business.orders.item', 'item') : t('business.orders.items', 'items')}
                        </Badge>
                      )}
                      {isEditing && (
                        <Badge variant="secondary" className="ml-auto bg-amber-100 text-amber-800">
                          {t('business.orders.editingMode', 'Editing Mode')}
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-3">
                      {(isEditing ? editedItems : selectedOrder.items).map((item) => (
                        <div key={item.id} className={`bg-muted/50 rounded-lg p-3 ${isEditing ? 'border-2 border-dashed border-amber-300' : ''}`}>
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                {isEditing ? (
                                  <div className="flex items-center gap-1 bg-background rounded-md border">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0"
                                      onClick={() => handleQuantityChange(item.id, -1)}
                                      disabled={item.quantity <= 1}
                                    >
                                      <Minus className="h-3 w-3" />
                                    </Button>
                                    <span className="w-6 text-center font-medium text-sm">{item.quantity}</span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0"
                                      onClick={() => handleQuantityChange(item.id, 1)}
                                    >
                                      <Plus className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ) : (
                                  <span className="font-medium">{item.quantity}x</span>
                                )}
                                <span className="font-medium">{item.name}</span>
                              </div>
                              {item.notes && (
                                <p className="text-sm text-muted-foreground mt-1 italic">
                                  {t('business.orders.note', 'Note')}: {item.notes}
                                </p>
                              )}
                              {item.modifiers && item.modifiers.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {item.modifiers.map((mod, idx) => (
                                    <Badge key={idx} variant="outline" className="text-xs">
                                      {mod}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">
                                {formatCurrency(item.price * item.quantity)}
                              </span>
                              {isEditing && editedItems.length > 1 && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                  onClick={() => handleRemoveItem(item.id)}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {isEditing && (
                      <div className="flex gap-2 mt-4 pt-3 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={handleCancelEdit}
                        >
                          {t('common.cancel', 'Cancel')}
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={handleSaveEdit}
                          disabled={modifyOrderMutation.isPending || editedItems.length === 0}
                        >
                          <Save className="h-3 w-3 mr-1" />
                          {modifyOrderMutation.isPending ? t('common.saving', 'Saving...') : t('business.orders.saveChanges', 'Save Changes')}
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t pt-4">
                  <h4 className="font-medium mb-2">{t("business.orders.orderSummary")}</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>{t("business.orders.subtotal")}:</span>
                      <span>{formatCurrency(selectedOrder.subtotal)}</span>
                    </div>
                    {selectedOrder.taxAmount && parseFloat(String(selectedOrder.taxAmount)) > 0 && (
                      <div className="flex justify-between">
                        <span>{t("business.orders.tax")}:</span>
                        <span>{formatCurrency(selectedOrder.taxAmount)}</span>
                      </div>
                    )}
                    {selectedOrder.tipAmount && parseFloat(String(selectedOrder.tipAmount)) > 0 && (
                      <div className="flex justify-between">
                        <span>{t("business.orders.tip")}:</span>
                        <span>{formatCurrency(selectedOrder.tipAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold border-t pt-2">
                      <span>{t("business.orders.total")}:</span>
                      <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{t("business.orders.paymentStatus")}:</span>
                    <Badge variant={selectedOrder.paymentStatus === 'PAID' ? 'default' : 'secondary'}>
                      {selectedOrder.paymentStatus}
                    </Badge>
                    {selectedOrder.paymentMethod && (
                      <Badge variant="outline">{selectedOrder.paymentMethod}</Badge>
                    )}
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDetailsOpen(false)}>
                  {t("common.close")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={assignDriverDialogOpen} onOpenChange={(open) => { setAssignDriverDialogOpen(open); if (!open) setAssignDriverTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              Assign Driver
            </DialogTitle>
            <DialogDescription>
              Select a driver to handle this delivery order.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {businessDrivers.filter((d: any) => d.isActive).length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <Truck className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No active drivers registered.</p>
                <p className="text-xs mt-1">Ask an admin to register drivers first.</p>
              </div>
            ) : (
              businessDrivers.filter((d: any) => d.isActive).map((driver: any) => (
                <button
                  key={driver.id}
                  type="button"
                  className="w-full flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors text-left"
                  onClick={() => {
                    if (assignDriverTarget) {
                      assignDriverToOrderMutation.mutate({ orderId: assignDriverTarget.orderId, driverUserId: driver.userId });
                    }
                  }}
                  disabled={assignDriverToOrderMutation.isPending}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <Truck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{driver.fullName || driver.username || `Driver #${driver.id}`}</p>
                      {driver.email && <p className="text-xs text-muted-foreground">{driver.email}</p>}
                    </div>
                  </div>
                  {driver.activeDeliveryCount > 0 && (
                    <Badge variant="outline" className="text-xs">
                      {driver.activeDeliveryCount} active
                    </Badge>
                  )}
                </button>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAssignDriverDialogOpen(false); setAssignDriverTarget(null); }}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
