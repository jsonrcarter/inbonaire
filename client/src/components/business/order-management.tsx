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
  Calendar
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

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
  deliveryAddress?: any;
  items?: any[];
}

interface OrderManagementProps {
  businessId: number;
  businessType: 'restaurant' | 'retail' | 'service';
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
        createdAt: new Date(Date.now() - 10 * 60000).toISOString(),
        updatedAt: new Date().toISOString(),
        specialInstructions: businessType === 'restaurant' ? "Allergies: Nuts. Extra spicy." : "Fragile items, please handle with care."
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
        createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
        updatedAt: new Date().toISOString(),
        deliveryAddress: "Kaya Grandi 12, Kralendijk, Bonaire"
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
        createdAt: new Date(Date.now() - 2 * 60 * 60000).toISOString(),
        updatedAt: new Date().toISOString()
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
        createdAt: new Date(Date.now() - 5 * 60 * 60000).toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];
    return mockOrders;
  }, [serverOrders, businessType]);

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
