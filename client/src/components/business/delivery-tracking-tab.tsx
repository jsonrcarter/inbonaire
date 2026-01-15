import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Truck, 
  Phone, 
  MessageSquare, 
  User, 
  MapPin, 
  Clock, 
  QrCode,
  CheckCircle,
  Package,
  UserPlus,
  RefreshCw
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { format } from "date-fns";

interface DeliveryOrder {
  id: number;
  orderId: number;
  businessId: number;
  driverId: number | null;
  driverUserId: number | null;
  customerId: number;
  deliveryStatus: 'PENDING' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  pickupQrTokenId: number | null;
  dropoffQrTokenId: number | null;
  driverAssignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  estimatedDeliveryTime: number | null;
  deliveryNotes: string | null;
  deliveryAddress: any;
  customerPhone: string | null;
  driverPhone: string | null;
  createdAt: string;
  order: {
    id: number;
    orderNumber: string;
    status: string;
    totalAmount: string;
    createdAt: string;
  } | null;
  customer: {
    id: number;
    fullName: string;
    phone: string | null;
    email: string | null;
  } | null;
  driver: {
    id: number;
    position: string;
    userId: number;
    name: string;
  } | null;
  businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE';
}

interface Driver {
  id: number;
  userId: number;
  name: string;
  position: string;
  phone: string | null;
}

interface DeliveryTrackingTabProps {
  businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE';
}

const getStatusLabels = (businessType: string) => {
  switch (businessType) {
    case 'RESTAURANT':
      return {
        PENDING: 'Pending',
        PREPARING: 'Being Made',
        OUT_FOR_DELIVERY: 'Out for Delivery',
        DELIVERED: 'Delivered'
      };
    case 'SERVICE':
      return {
        PENDING: 'Order Received',
        PREPARING: 'Order Status',
        OUT_FOR_DELIVERY: 'Out for Service',
        DELIVERED: 'Service Delivered'
      };
    case 'SHOP':
    default:
      return {
        PENDING: 'Order Received',
        PREPARING: 'Preparing for Delivery',
        OUT_FOR_DELIVERY: 'Out for Delivery',
        DELIVERED: 'Delivered'
      };
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'PENDING':
      return 'bg-yellow-50 border-yellow-200 text-yellow-700';
    case 'PREPARING':
      return 'bg-orange-50 border-orange-200 text-orange-700';
    case 'OUT_FOR_DELIVERY':
      return 'bg-blue-50 border-blue-200 text-blue-700';
    case 'DELIVERED':
      return 'bg-green-50 border-green-200 text-green-700';
    default:
      return 'bg-gray-50 border-gray-200 text-gray-700';
  }
};

export function DeliveryTrackingTab({ businessType }: DeliveryTrackingTabProps) {
  const { toast } = useToast();
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryOrder | null>(null);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isQrDialogOpen, setIsQrDialogOpen] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");

  const statusLabels = getStatusLabels(businessType);

  const { data: deliveries = [], isLoading, refetch } = useQuery({
    queryKey: ["/api/business/deliveries"],
    queryFn: async () => {
      const res = await fetch("/api/business/deliveries");
      if (!res.ok) throw new Error("Failed to fetch deliveries");
      return res.json() as Promise<DeliveryOrder[]>;
    }
  });

  const { data: drivers = [] } = useQuery({
    queryKey: ["/api/business/delivery-drivers"],
    queryFn: async () => {
      const res = await fetch("/api/business/delivery-drivers");
      if (!res.ok) throw new Error("Failed to fetch drivers");
      return res.json() as Promise<Driver[]>;
    }
  });

  const { data: qrCodes } = useQuery({
    queryKey: ["/api/business/deliveries", selectedDelivery?.orderId, "qr-codes"],
    queryFn: async () => {
      const res = await fetch(`/api/business/deliveries/${selectedDelivery?.orderId}/qr-codes`);
      if (!res.ok) throw new Error("Failed to fetch QR codes");
      return res.json();
    },
    enabled: !!selectedDelivery?.orderId && isQrDialogOpen
  });

  const assignDriverMutation = useMutation({
    mutationFn: async ({ orderId, driverId }: { orderId: number; driverId: number }) => {
      return apiRequest("POST", `/api/business/deliveries/${orderId}/assign-driver`, { driverId });
    },
    onSuccess: () => {
      toast({ title: "Driver Assigned", description: "Driver has been assigned to this delivery" });
      queryClient.invalidateQueries({ queryKey: ["/api/business/deliveries"] });
      setIsAssignDialogOpen(false);
      setSelectedDriverId("");
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to Assign Driver", 
        description: error.message || "Please try again",
        variant: "destructive"
      });
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: number; status: string }) => {
      return apiRequest("PATCH", `/api/business/deliveries/${orderId}/status`, { status });
    },
    onSuccess: () => {
      toast({ title: "Status Updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/business/deliveries"] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to Update Status", 
        description: error.message || "Please try again",
        variant: "destructive"
      });
    }
  });

  const handleAssignDriver = () => {
    if (!selectedDelivery || !selectedDriverId) return;
    assignDriverMutation.mutate({
      orderId: selectedDelivery.orderId,
      driverId: parseInt(selectedDriverId)
    });
  };

  const handleCallPhone = (phone: string | null) => {
    if (phone) {
      window.location.href = `tel:${phone}`;
    } else {
      toast({ title: "No phone number available", variant: "destructive" });
    }
  };

  const handleMessage = (userId: number) => {
    window.location.href = `/messages?userId=${userId}`;
  };

  const openAssignDialog = (delivery: DeliveryOrder) => {
    setSelectedDelivery(delivery);
    setSelectedDriverId(delivery.driverId?.toString() || "");
    setIsAssignDialogOpen(true);
  };

  const openQrDialog = (delivery: DeliveryOrder) => {
    setSelectedDelivery(delivery);
    setIsQrDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-32 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  const activeDeliveries = deliveries.filter(d => d.deliveryStatus !== 'DELIVERED');
  const completedDeliveries = deliveries.filter(d => d.deliveryStatus === 'DELIVERED');

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Truck className="h-5 w-5" />
          {businessType === 'SERVICE' ? 'Mobile Service Tracking' : 'Delivery Tracking'}
        </h2>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Refresh
        </Button>
      </div>

      {activeDeliveries.length === 0 && completedDeliveries.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Truck className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No delivery orders yet</p>
            <p className="text-sm mt-1">Delivery orders will appear here when customers place delivery orders</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {activeDeliveries.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                Active ({activeDeliveries.length})
              </h3>
              {activeDeliveries.map(delivery => (
                <DeliveryCard
                  key={delivery.id}
                  delivery={delivery}
                  statusLabels={statusLabels}
                  onAssignDriver={() => openAssignDialog(delivery)}
                  onViewQr={() => openQrDialog(delivery)}
                  onCallCustomer={() => handleCallPhone(delivery.customerPhone || delivery.customer?.phone || null)}
                  onMessageCustomer={() => delivery.customerId && handleMessage(delivery.customerId)}
                  onCallDriver={() => handleCallPhone(delivery.driverPhone)}
                  onMessageDriver={() => delivery.driverUserId && handleMessage(delivery.driverUserId)}
                  businessType={businessType}
                />
              ))}
            </div>
          )}

          {completedDeliveries.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                Completed ({completedDeliveries.length})
              </h3>
              <ScrollArea className="h-64">
                {completedDeliveries.slice(0, 10).map(delivery => (
                  <DeliveryCard
                    key={delivery.id}
                    delivery={delivery}
                    statusLabels={statusLabels}
                    onAssignDriver={() => {}}
                    onViewQr={() => openQrDialog(delivery)}
                    onCallCustomer={() => handleCallPhone(delivery.customerPhone || delivery.customer?.phone || null)}
                    onMessageCustomer={() => delivery.customerId && handleMessage(delivery.customerId)}
                    onCallDriver={() => handleCallPhone(delivery.driverPhone)}
                    onMessageDriver={() => delivery.driverUserId && handleMessage(delivery.driverUserId)}
                    businessType={businessType}
                    isCompleted
                  />
                ))}
              </ScrollArea>
            </div>
          )}
        </>
      )}

      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Assign {businessType === 'SERVICE' ? 'Service Provider' : 'Delivery Driver'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">
                Select {businessType === 'SERVICE' ? 'Staff Member' : 'Driver'}
              </label>
              <Select value={selectedDriverId} onValueChange={setSelectedDriverId}>
                <SelectTrigger>
                  <SelectValue placeholder={`Choose a ${businessType === 'SERVICE' ? 'staff member' : 'driver'}`} />
                </SelectTrigger>
                <SelectContent>
                  {drivers.map(driver => (
                    <SelectItem key={driver.id} value={driver.id.toString()}>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        <span>{driver.name}</span>
                        <span className="text-muted-foreground text-xs">({driver.position})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {drivers.length === 0 && (
                <p className="text-sm text-muted-foreground mt-2">
                  No staff members available. Add employees in Staff Management first.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAssignDriver} 
              disabled={!selectedDriverId || assignDriverMutation.isPending}
            >
              {assignDriverMutation.isPending ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isQrDialogOpen} onOpenChange={setIsQrDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              Delivery QR Codes
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {qrCodes?.pickupQr && (
              <div className="text-center">
                <h4 className="font-medium mb-2">
                  {businessType === 'SERVICE' ? 'Departure Scan' : 'Pickup Scan'}
                </h4>
                <p className="text-sm text-muted-foreground mb-3">
                  {businessType === 'SERVICE' 
                    ? 'Staff scans when leaving for service'
                    : 'Driver scans when picking up order'}
                </p>
                {qrCodes.pickupQr.status === 'ACTIVE' ? (
                  <div className="bg-white p-4 rounded-lg inline-block border">
                    <QRCodeSVG value={qrCodes.pickupQr.token} size={150} />
                  </div>
                ) : (
                  <Badge variant="secondary" className="py-2 px-4">
                    <CheckCircle className="h-4 w-4 mr-1" /> Already Scanned
                  </Badge>
                )}
              </div>
            )}

            <Separator />

            {qrCodes?.dropoffQr && (
              <div className="text-center">
                <h4 className="font-medium mb-2">
                  {businessType === 'SERVICE' ? 'Service Complete Scan' : 'Delivery Scan'}
                </h4>
                <p className="text-sm text-muted-foreground mb-3">
                  {businessType === 'SERVICE'
                    ? 'Customer scans when service is complete'
                    : 'Customer scans when receiving delivery'}
                </p>
                {qrCodes.dropoffQr.status === 'ACTIVE' ? (
                  <div className="bg-white p-4 rounded-lg inline-block border">
                    <QRCodeSVG value={qrCodes.dropoffQr.token} size={150} />
                  </div>
                ) : (
                  <Badge variant="secondary" className="py-2 px-4">
                    <CheckCircle className="h-4 w-4 mr-1" /> Already Scanned
                  </Badge>
                )}
              </div>
            )}

            {!qrCodes?.pickupQr && !qrCodes?.dropoffQr && (
              <p className="text-center text-muted-foreground py-4">
                QR codes will be generated when a {businessType === 'SERVICE' ? 'staff member' : 'driver'} is assigned.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface DeliveryCardProps {
  delivery: DeliveryOrder;
  statusLabels: Record<string, string>;
  onAssignDriver: () => void;
  onViewQr: () => void;
  onCallCustomer: () => void;
  onMessageCustomer: () => void;
  onCallDriver: () => void;
  onMessageDriver: () => void;
  businessType: string;
  isCompleted?: boolean;
}

function DeliveryCard({
  delivery,
  statusLabels,
  onAssignDriver,
  onViewQr,
  onCallCustomer,
  onMessageCustomer,
  onCallDriver,
  onMessageDriver,
  businessType,
  isCompleted
}: DeliveryCardProps) {
  return (
    <Card className={isCompleted ? "opacity-75" : ""}>
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold">Order #{delivery.order?.orderNumber || delivery.orderId}</span>
              <Badge variant="outline" className={getStatusColor(delivery.deliveryStatus)}>
                {statusLabels[delivery.deliveryStatus]}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {delivery.createdAt && format(new Date(delivery.createdAt), 'MMM d, h:mm a')}
            </p>
          </div>
          <div className="text-right">
            <p className="font-bold text-lg">
              ${parseFloat(delivery.order?.totalAmount || '0').toFixed(2)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase mb-1">Customer</p>
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span className="text-sm font-medium">{delivery.customer?.fullName || 'Unknown'}</span>
            </div>
            {(delivery.customerPhone || delivery.customer?.phone) && (
              <p className="text-xs text-muted-foreground ml-4">
                {delivery.customerPhone || delivery.customer?.phone}
              </p>
            )}
          </div>

          <div>
            <p className="text-xs text-muted-foreground uppercase mb-1">
              {businessType === 'SERVICE' ? 'Service Provider' : 'Driver'}
            </p>
            {delivery.driver ? (
              <div className="flex items-center gap-1">
                <Truck className="h-3 w-3" />
                <span className="text-sm font-medium">{delivery.driver.name}</span>
              </div>
            ) : (
              <Button 
                variant="outline" 
                size="sm" 
                className="h-7 text-xs"
                onClick={onAssignDriver}
                disabled={isCompleted}
              >
                <UserPlus className="h-3 w-3 mr-1" />
                Assign
              </Button>
            )}
          </div>
        </div>

        {delivery.deliveryAddress && (
          <div className="mb-3">
            <p className="text-xs text-muted-foreground uppercase mb-1">
              {businessType === 'SERVICE' ? 'Service Location' : 'Delivery Address'}
            </p>
            <div className="flex items-start gap-1">
              <MapPin className="h-3 w-3 mt-1" />
              <span className="text-sm">
                {typeof delivery.deliveryAddress === 'string' 
                  ? delivery.deliveryAddress 
                  : delivery.deliveryAddress?.addressLine1 || 'Address not available'}
              </span>
            </div>
          </div>
        )}

        <div className="flex gap-2 flex-wrap">
          <Button 
            variant="outline" 
            size="sm"
            onClick={onCallCustomer}
            className="h-8"
          >
            <Phone className="h-3 w-3 mr-1" />
            Call Customer
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            onClick={onMessageCustomer}
            className="h-8"
          >
            <MessageSquare className="h-3 w-3 mr-1" />
            Message
          </Button>
          
          {delivery.driver && (
            <>
              <Button 
                variant="outline" 
                size="sm"
                onClick={onCallDriver}
                className="h-8"
              >
                <Phone className="h-3 w-3 mr-1" />
                Call {businessType === 'SERVICE' ? 'Staff' : 'Driver'}
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={onMessageDriver}
                className="h-8"
              >
                <MessageSquare className="h-3 w-3 mr-1" />
                Message
              </Button>
            </>
          )}
          
          {delivery.driver && !isCompleted && (
            <Button 
              variant="secondary" 
              size="sm"
              onClick={onViewQr}
              className="h-8"
            >
              <QrCode className="h-3 w-3 mr-1" />
              View QR
            </Button>
          )}
        </div>

        {delivery.estimatedDeliveryTime && !isCompleted && (
          <div className="mt-3 flex items-center gap-1 text-sm text-muted-foreground">
            <Clock className="h-3 w-3" />
            Est. delivery: {delivery.estimatedDeliveryTime} min
          </div>
        )}
      </CardContent>
    </Card>
  );
}
