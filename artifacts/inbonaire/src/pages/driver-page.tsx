import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Redirect } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Truck, MapPin, Package, CheckCircle, Navigation, Phone, RefreshCw, ClipboardList, User, AlertTriangle } from "lucide-react";

interface DeliveryOrder {
  id: number;
  orderId: number;
  businessId: number;
  businessName?: string;
  deliveryStatus: string;
  deliveryAddress?: {
    street?: string;
    city?: string;
    zipCode?: string;
    fullAddress?: string;
  };
  customerPhone?: string;
  customerName?: string;
  deliveryNotes?: string;
  driverAssignedAt?: string;
  order?: {
    id: number;
    items?: Array<{ name: string; quantity: number; price: string | number }>;
    totalAmount?: string | number;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
  };
}

const STATUS_CONFIG: Record<string, { label: string; color: string; next?: string; nextLabel?: string }> = {
  PENDING:    { label: 'Pending',      color: 'bg-gray-100 text-gray-700',   next: 'ASSIGNED',   nextLabel: 'Accept Order' },
  ASSIGNED:   { label: 'Assigned',     color: 'bg-blue-100 text-blue-700',   next: 'PICKED_UP',  nextLabel: 'Accept & Pick Up' },
  PICKED_UP:  { label: 'Picked Up',    color: 'bg-amber-100 text-amber-700', next: 'IN_TRANSIT', nextLabel: 'Start Delivery' },
  IN_TRANSIT: { label: 'In Transit',   color: 'bg-purple-100 text-purple-700', next: 'DELIVERED', nextLabel: 'Mark Delivered' },
  DELIVERED:  { label: 'Delivered',    color: 'bg-green-100 text-green-700' },
  FAILED:     { label: 'Failed',       color: 'bg-red-100 text-red-700' },
  CANCELLED:  { label: 'Cancelled',    color: 'bg-red-100 text-red-700' },
};

function getAddressString(addr?: DeliveryOrder['deliveryAddress']): string {
  if (!addr) return '';
  if (addr.fullAddress) return addr.fullAddress;
  return [addr.street, addr.city, addr.zipCode].filter(Boolean).join(', ');
}

function getMapsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

function DeliveryCard({ delivery, onStatusUpdate }: { delivery: DeliveryOrder; onStatusUpdate: () => void }) {
  const { toast } = useToast();
  const statusCfg = STATUS_CONFIG[delivery.deliveryStatus] ?? { label: delivery.deliveryStatus, color: 'bg-gray-100 text-gray-700' };
  const addressStr = getAddressString(delivery.deliveryAddress);
  const isTerminal = ['DELIVERED', 'FAILED', 'CANCELLED'].includes(delivery.deliveryStatus);

  const updateStatus = useMutation({
    mutationFn: async (status: string) => {
      const res = await fetch(`/api/driver/orders/${delivery.orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update status');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Status updated', description: `Order #${delivery.orderId} marked as ${statusCfg.next?.toLowerCase().replace('_', ' ')}.` });
      onStatusUpdate();
    },
    onError: (err: Error) => {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    },
  });

  const items = delivery.order?.items ?? [];
  const totalAmount = delivery.order?.totalAmount;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Package className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-sm">Order #{delivery.orderId}</p>
              {delivery.businessName && (
                <p className="text-xs text-muted-foreground">{delivery.businessName}</p>
              )}
            </div>
          </div>
          <Badge className={`text-xs font-medium border-0 ${statusCfg.color}`}>
            {statusCfg.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {addressStr && (
          <div className="flex items-start gap-2 p-2 bg-muted/50 rounded-lg">
            <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{addressStr}</p>
              <p className="text-xs text-muted-foreground">Delivery address</p>
            </div>
            <a
              href={getMapsUrl(addressStr)}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <Button variant="outline" size="sm" className="h-7 px-2 text-xs gap-1">
                <Navigation className="h-3 w-3" />
                Navigate
              </Button>
            </a>
          </div>
        )}

        {delivery.customerName && (
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">{delivery.customerName}</span>
            <span className="text-xs text-muted-foreground">Customer</span>
          </div>
        )}

        {(delivery.customerPhone || delivery.order?.customerPhone) && (
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <a
              href={`tel:${delivery.customerPhone || delivery.order?.customerPhone}`}
              className="text-sm text-primary hover:underline"
            >
              {delivery.customerPhone || delivery.order?.customerPhone}
            </a>
          </div>
        )}

        {items.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Items</p>
            <div className="space-y-0.5">
              {items.slice(0, 4).map((item, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {item.quantity}× {item.name}
                  </span>
                </div>
              ))}
              {items.length > 4 && (
                <p className="text-xs text-muted-foreground">+{items.length - 4} more items</p>
              )}
            </div>
            {totalAmount && (
              <p className="text-sm font-semibold text-right pt-1">Total: ${Number(totalAmount).toFixed(2)}</p>
            )}
          </div>
        )}

        {delivery.deliveryNotes && (
          <div className="p-2 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">Note: {delivery.deliveryNotes}</p>
          </div>
        )}

        {!isTerminal && statusCfg.next && (
          <Button
            className="w-full mt-1"
            onClick={() => updateStatus.mutate(statusCfg.next!)}
            disabled={updateStatus.isPending}
            size="lg"
          >
            {updateStatus.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <CheckCircle className="h-4 w-4 mr-2" />
            )}
            {statusCfg.nextLabel}
          </Button>
        )}

        {!isTerminal && delivery.deliveryStatus !== 'FAILED' && (
          <Button
            className="w-full mt-1"
            variant="outline"
            size="sm"
            onClick={() => updateStatus.mutate('FAILED')}
            disabled={updateStatus.isPending}
          >
            <AlertTriangle className="h-4 w-4 mr-2 text-destructive" />
            Report Issue / Mark Failed
          </Button>
        )}

        {delivery.deliveryStatus === 'DELIVERED' && (
          <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-950/20 rounded-lg">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <p className="text-sm font-medium text-green-700 dark:text-green-300">Delivered successfully</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function DriverPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);

  const { data: deliveries, isLoading, refetch } = useQuery<DeliveryOrder[]>({
    queryKey: ['/api/driver/orders', refreshKey],
    queryFn: async () => {
      const res = await fetch('/api/driver/orders', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load orders');
      return res.json();
    },
    enabled: !!user && user.role === 'DRIVER',
    refetchInterval: 30000,
  });

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  if (!user || user.role !== 'DRIVER') {
    return <Redirect to="/auth" />;
  }

  const activeDeliveries = (deliveries ?? []).filter(
    (d) => !['DELIVERED', 'FAILED', 'CANCELLED'].includes(d.deliveryStatus)
  );
  const completedDeliveries = (deliveries ?? []).filter(
    (d) => ['DELIVERED', 'FAILED', 'CANCELLED'].includes(d.deliveryStatus)
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-10 bg-background border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Truck className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="font-semibold text-sm">Driver Portal</h1>
            <p className="text-xs text-muted-foreground">{user.fullName || user.username}</p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={() => { setRefreshKey(k => k + 1); refetch(); }} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <div className="p-4 space-y-4 pb-24">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Card key={i} className="h-48 animate-pulse bg-muted" />
            ))}
          </div>
        ) : activeDeliveries.length === 0 && completedDeliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <ClipboardList className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="font-semibold text-lg">No deliveries yet</h2>
            <p className="text-sm text-muted-foreground mt-1">
              You'll see assigned delivery orders here
            </p>
            <Button variant="outline" className="mt-4 gap-2" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </div>
        ) : (
          <>
            {activeDeliveries.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                    Active ({activeDeliveries.length})
                  </h2>
                </div>
                {activeDeliveries.map((d) => (
                  <DeliveryCard
                    key={d.id}
                    delivery={d}
                    onStatusUpdate={() => refetch()}
                  />
                ))}
              </div>
            )}

            {completedDeliveries.length > 0 && (
              <div className="space-y-3 mt-4">
                <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                  Completed today ({completedDeliveries.length})
                </h2>
                {completedDeliveries.map((d) => (
                  <DeliveryCard
                    key={d.id}
                    delivery={d}
                    onStatusUpdate={() => refetch()}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
