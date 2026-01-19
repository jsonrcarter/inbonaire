import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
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
  Truck, 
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
  Save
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
  deliveryFee?: string | number;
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
  deliveryAddress?: any;
  items?: OrderItem[];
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

const STATUS_FLOW = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: []
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-500',
  CONFIRMED: 'bg-blue-500',
  PREPARING: 'bg-orange-500',
  READY: 'bg-green-500',
  COMPLETED: 'bg-gray-500',
  CANCELLED: 'bg-red-500'
};

const STATUS_ICONS: Record<string, any> = {
  PENDING: Clock,
  CONFIRMED: CheckCircle,
  PREPARING: ChefHat,
  READY: Package,
  COMPLETED: Truck,
  CANCELLED: XCircle
};

export function OrderManagement({ businessId, businessType }: OrderManagementProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("active");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedItems, setEditedItems] = useState<OrderItem[]>([]);

  // Order modification mutation (Feature 50)
  const modifyOrderMutation = useMutation({
    mutationFn: async ({ orderId, items }: { orderId: number; items: OrderItem[] }) => {
      const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const tax = subtotal * 0.06; // 6% tax
      const total = subtotal + tax;
      
      return apiRequest(`/api/orders/${orderId}/items`, {
        method: 'PATCH',
        body: JSON.stringify({
          items,
          subtotal: subtotal.toFixed(2),
          tax: tax.toFixed(2),
          total: total.toFixed(2),
          modificationNote: 'Order modified by staff'
        })
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', businessId] });
      setIsEditing(false);
      toast({
        title: 'Order Modified',
        description: 'The order items have been updated successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Modification Failed',
        description: error.message || 'Failed to modify order items',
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
      if (!response.ok) throw new Error('Failed to fetch orders');
      return response.json();
    },
    refetchInterval: 30000
  });

  const orders = useMemo(() => {
    if (serverOrders.length > 0) return serverOrders;
    
    // Generate mock orders if no real orders exist
    const mockOrders: Order[] = [
      {
        id: -1,
        orderNumber: "ORD-7241",
        status: "PENDING",
        totalAmount: 45.50,
        subtotal: 40.00,
        taxAmount: 2.40,
        tipAmount: 3.10,
        paymentStatus: "PENDING",
        serviceType: businessType === 'restaurant' ? 'DINE_IN' : businessType === 'retail' ? 'PICKUP' : 'ONSITE',
        customerName: "Jan de Vries",
        customerPhone: "+599 717-2234",
        customerAccountNumber: "IB-2024-00147",
        createdAt: new Date(Date.now() - 10 * 60000).toISOString(),
        updatedAt: new Date().toISOString(),
        specialInstructions: businessType === 'restaurant' ? "Allergies: Nuts. Extra spicy." : "Fragile items, please handle with care.",
        items: businessType === 'restaurant' ? [
          { id: 1, name: "Grilled Caribbean Lobster", quantity: 1, price: 24.00, notes: "Extra butter sauce" },
          { id: 2, name: "Caesar Salad", quantity: 2, price: 8.00, modifiers: ["No croutons", "Dressing on side"] }
        ] : [
          { id: 1, name: "Snorkel Set - Premium", quantity: 1, price: 35.00 },
          { id: 2, name: "Beach Towel", quantity: 1, price: 5.00 }
        ]
      },
      {
        id: -2,
        orderNumber: "ORD-8823",
        status: "PREPARING",
        totalAmount: 124.99,
        subtotal: 110.00,
        taxAmount: 6.60,
        tipAmount: 8.39,
        paymentStatus: "PAID",
        paymentMethod: "CARD",
        serviceType: businessType === 'restaurant' ? 'DELIVERY' : businessType === 'retail' ? 'SHIPPING' : 'ONSITE',
        customerName: "Maria Gutierez",
        customerPhone: "+599 717-5544",
        customerEmail: "maria.g@email.com",
        customerAccountNumber: "IB-2024-00892",
        createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
        updatedAt: new Date().toISOString(),
        deliveryAddress: "Kaya Grandi 12, Kralendijk, Bonaire",
        items: businessType === 'restaurant' ? [
          { id: 1, name: "Seafood Platter for Two", quantity: 1, price: 65.00 },
          { id: 2, name: "House Wine - Bottle", quantity: 1, price: 28.00 },
          { id: 3, name: "Tiramisu", quantity: 2, price: 8.50 }
        ] : [
          { id: 1, name: "Diving Equipment Rental - Full Day", quantity: 2, price: 45.00 },
          { id: 2, name: "Underwater Camera", quantity: 1, price: 20.00 }
        ]
      },
      {
        id: -3,
        orderNumber: "ORD-9102",
        status: "READY",
        totalAmount: 32.00,
        subtotal: 30.00,
        taxAmount: 2.00,
        paymentStatus: "PAID",
        paymentMethod: "WALLET",
        serviceType: 'PICKUP',
        customerName: "Peter Smith",
        customerPhone: "+599 717-8877",
        createdAt: new Date(Date.now() - 2 * 60 * 60000).toISOString(),
        updatedAt: new Date().toISOString(),
        items: [
          { id: 1, name: "Local Craft Beer - 6 Pack", quantity: 2, price: 12.00 },
          { id: 2, name: "Chips & Snacks Bundle", quantity: 1, price: 6.00 }
        ]
      },
      {
        id: -4,
        orderNumber: "ORD-6539",
        status: "COMPLETED",
        totalAmount: 78.25,
        subtotal: 70.00,
        taxAmount: 4.20,
        tipAmount: 4.05,
        paymentStatus: "PAID",
        paymentMethod: "CASH",
        serviceType: 'PICKUP',
        customerName: "Lisa Wong",
        customerPhone: "+599 717-3366",
        customerAccountNumber: "IB-2023-00421",
        createdAt: new Date(Date.now() - 5 * 60 * 60000).toISOString(),
        updatedAt: new Date().toISOString(),
        items: [
          { id: 1, name: "Sunglasses - Polarized", quantity: 1, price: 45.00 },
          { id: 2, name: "Reef-Safe Sunscreen SPF 50", quantity: 2, price: 12.50 }
        ]
      }
    ];
    return mockOrders;
  }, [serverOrders, businessType]);

  const mockBookings = useMemo((): Booking[] => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(today);
    dayAfter.setDate(dayAfter.getDate() + 2);
    
    if (businessType === 'restaurant') {
      return [
        {
          id: 1,
          customerName: "Van der Berg Family",
          customerPhone: "+599 717-1234",
          customerEmail: "vanderberg@email.com",
          customerAccountNumber: "IB-2024-00312",
          bookingDate: today.toISOString().split('T')[0],
          startTime: "19:00",
          endTime: "21:00",
          partySize: 6,
          serviceType: "Table Reservation",
          status: "CONFIRMED",
          notes: "Birthday celebration - surprise cake",
          specialRequests: "Window seat preferred, high chair needed",
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60000).toISOString()
        },
        {
          id: 2,
          customerName: "Carlos Mendez",
          customerPhone: "+599 717-5678",
          bookingDate: today.toISOString().split('T')[0],
          startTime: "20:30",
          partySize: 2,
          serviceType: "Table Reservation",
          status: "PENDING",
          specialRequests: "Quiet area, anniversary dinner",
          createdAt: new Date(Date.now() - 1 * 60 * 60000).toISOString()
        },
        {
          id: 3,
          customerName: "Tourist Group - Blue Bay",
          customerPhone: "+599 700-9999",
          customerEmail: "tours@bluebay.com",
          bookingDate: tomorrow.toISOString().split('T')[0],
          startTime: "13:00",
          endTime: "15:00",
          partySize: 12,
          serviceType: "Group Dining",
          status: "CONFIRMED",
          notes: "Pre-paid group lunch package",
          specialRequests: "Vegetarian options needed for 3 guests",
          createdAt: new Date(Date.now() - 5 * 24 * 60 * 60000).toISOString()
        },
        {
          id: 4,
          customerName: "Lisa Johnson",
          customerPhone: "+599 717-3333",
          customerAccountNumber: "IB-2023-00189",
          bookingDate: dayAfter.toISOString().split('T')[0],
          startTime: "18:30",
          partySize: 4,
          serviceType: "Table Reservation",
          status: "CONFIRMED",
          createdAt: new Date(Date.now() - 3 * 24 * 60 * 60000).toISOString()
        }
      ];
    } else if (businessType === 'service') {
      return [
        {
          id: 1,
          customerName: "Sophie Martinez",
          customerPhone: "+599 717-4444",
          customerEmail: "sophie.m@email.com",
          customerAccountNumber: "IB-2024-00567",
          bookingDate: today.toISOString().split('T')[0],
          startTime: "10:00",
          endTime: "11:30",
          serviceType: "Hair Styling & Color",
          status: "CONFIRMED",
          notes: "Regular client - balayage touch-up",
          specialRequests: "Prefers Maria as stylist",
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60000).toISOString()
        },
        {
          id: 2,
          customerName: "John Peterson",
          customerPhone: "+599 717-5555",
          bookingDate: today.toISOString().split('T')[0],
          startTime: "14:00",
          endTime: "15:00",
          serviceType: "Car Rental - SUV",
          status: "PENDING",
          notes: "Pickup at airport",
          specialRequests: "GPS and child seat needed",
          createdAt: new Date(Date.now() - 2 * 60 * 60000).toISOString()
        },
        {
          id: 3,
          customerName: "Emma & David Wilson",
          customerPhone: "+599 717-6666",
          customerEmail: "wilsonfamily@email.com",
          customerAccountNumber: "IB-2024-00234",
          bookingDate: tomorrow.toISOString().split('T')[0],
          startTime: "09:00",
          endTime: "17:00",
          serviceType: "Snorkeling Tour",
          status: "CONFIRMED",
          partySize: 2,
          notes: "Honeymoon couple - complimentary champagne",
          specialRequests: "Underwater camera rental",
          createdAt: new Date(Date.now() - 4 * 24 * 60 * 60000).toISOString()
        },
        {
          id: 4,
          customerName: "Resort Palm Beach",
          customerPhone: "+599 717-7777",
          customerEmail: "concierge@palmbeach.com",
          bookingDate: dayAfter.toISOString().split('T')[0],
          startTime: "08:00",
          endTime: "12:00",
          serviceType: "Massage & Spa Package",
          status: "CONFIRMED",
          partySize: 4,
          notes: "Corporate booking - 4 guests",
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60000).toISOString()
        }
      ];
    } else {
      return [
        {
          id: 1,
          customerName: "Michael Brown",
          customerPhone: "+599 717-8888",
          bookingDate: today.toISOString().split('T')[0],
          startTime: "11:00",
          serviceType: "Product Pickup",
          status: "CONFIRMED",
          notes: "Pre-ordered items ready for collection",
          specialRequests: "Large order - may need help to car",
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60000).toISOString()
        },
        {
          id: 2,
          customerName: "Anna Chen",
          customerPhone: "+599 717-9999",
          customerEmail: "anna.chen@email.com",
          bookingDate: tomorrow.toISOString().split('T')[0],
          startTime: "15:00",
          serviceType: "Personal Shopping Appointment",
          status: "PENDING",
          partySize: 2,
          notes: "VIP customer - anniversary gift shopping",
          createdAt: new Date(Date.now() - 3 * 60 * 60000).toISOString()
        },
        {
          id: 3,
          customerName: "Beach Resort Store",
          customerPhone: "+599 700-1111",
          customerEmail: "purchasing@beachresort.com",
          bookingDate: dayAfter.toISOString().split('T')[0],
          startTime: "09:00",
          serviceType: "Wholesale Order Consultation",
          status: "CONFIRMED",
          notes: "Quarterly bulk order discussion",
          createdAt: new Date(Date.now() - 5 * 24 * 60 * 60000).toISOString()
        }
      ];
    }
  }, [businessType]);

  const upcomingBookings = mockBookings.filter(b => 
    ['PENDING', 'CONFIRMED'].includes(b.status)
  );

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
    onError: (error: any) => {
      toast({
        title: t("common.error"),
        description: error.message || t("business.orders.statusUpdateFailed"),
        variant: "destructive",
      });
    }
  });

  const activeOrders = orders.filter(order => 
    ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'].includes(order.status)
  );
  
  const completedOrders = orders.filter(order => 
    ['COMPLETED', 'CANCELLED'].includes(order.status)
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
            Bookings ({upcomingBookings.length})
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

                        <div className="flex gap-2">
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
                          
                          {order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && (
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
          {mockBookings.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CalendarCheck className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">No Upcoming Bookings</h3>
                <p className="text-muted-foreground text-center">
                  When customers make reservations or appointments, they will appear here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Customer Bookings & Reservations</h3>
                <Badge variant="outline" className="text-sm">
                  {upcomingBookings.length} upcoming
                </Badge>
              </div>
              
              {mockBookings.map((booking) => {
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
                              {booking.status}
                            </Badge>
                            <div className="flex items-center gap-2 text-sm font-medium">
                              <BookingIcon className="h-4 w-4 text-primary" />
                              {booking.serviceType}
                            </div>
                            {isToday && (
                              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                Today
                              </Badge>
                            )}
                            {isTomorrow && (
                              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                                Tomorrow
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
                                {booking.partySize} {booking.partySize === 1 ? 'guest' : 'guests'}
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
                                <p><span className="font-medium">Notes:</span> {booking.notes}</p>
                              )}
                              {booking.specialRequests && (
                                <p><span className="font-medium">Special Requests:</span> {booking.specialRequests}</p>
                              )}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-2 lg:flex-col">
                          {booking.status === 'PENDING' && (
                            <Button size="sm" className="bg-green-600 hover:bg-green-700">
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Confirm
                            </Button>
                          )}
                          {booking.status === 'CONFIRMED' && (
                            <Button size="sm" variant="outline">
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Check In
                            </Button>
                          )}
                          <Button size="sm" variant="ghost">
                            <Phone className="h-4 w-4 mr-1" />
                            Call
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
                      <span className="text-sm font-medium">Profile ID:</span>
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

                  {selectedOrder.deliveryAddress && (
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-1" />
                      <span className="text-sm font-medium">{t("business.orders.deliveryAddress")}:</span>
                      <span className="flex-1">
                        {typeof selectedOrder.deliveryAddress === 'string' 
                          ? selectedOrder.deliveryAddress 
                          : JSON.stringify(selectedOrder.deliveryAddress)}
                      </span>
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
                      <h4 className="font-medium">Order Items</h4>
                      {canModifyOrder(selectedOrder.status) && !isEditing && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto h-7 text-xs"
                          onClick={handleStartEdit}
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          Edit Items
                        </Button>
                      )}
                      {!isEditing && (
                        <Badge variant="outline" className={canModifyOrder(selectedOrder.status) ? "" : "ml-auto"}>
                          {selectedOrder.items.length} {selectedOrder.items.length === 1 ? 'item' : 'items'}
                        </Badge>
                      )}
                      {isEditing && (
                        <Badge variant="secondary" className="ml-auto bg-amber-100 text-amber-800">
                          Editing Mode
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
                                  Note: {item.notes}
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
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={handleSaveEdit}
                          disabled={modifyOrderMutation.isPending || editedItems.length === 0}
                        >
                          <Save className="h-3 w-3 mr-1" />
                          {modifyOrderMutation.isPending ? 'Saving...' : 'Save Changes'}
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
                    {selectedOrder.deliveryFee && parseFloat(String(selectedOrder.deliveryFee)) > 0 && (
                      <div className="flex justify-between">
                        <span>{t("business.orders.deliveryFee")}:</span>
                        <span>{formatCurrency(selectedOrder.deliveryFee)}</span>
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
    </div>
  );
}
