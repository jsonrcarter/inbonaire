import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { format, getMonth, getYear } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { PaginatedGrid } from "@/components/paginated-grid";
import { formatCurrency } from "@/lib/utils/formatting";
import {
  Package,
  Clock,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Store,
  Calendar,
  AlertCircle,
  LogIn,
  Loader2,
} from "lucide-react";

interface OrderHistoryPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface OrderItem {
  id?: number;
  menuItemId?: number;
  name: string;
  quantity: number;
  price: number | string;
  modifiers?: any[];
  notes?: string;
}

interface Order {
  id: number;
  createdAt: string;
  status: string;
  paymentStatus?: string;
  paymentMethod?: string;
  disputeStatus?: string | null;
  totalAmount: number;
  businessId?: number;
  businessName?: string;
  items?: OrderItem[];
  orderItems?: OrderItem[];
  specialInstructions?: string;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const getStatusIcon = (status: string) => {
  switch (status) {
    case "COMPLETED":
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case "CANCELLED":
      return <XCircle className="h-4 w-4 text-red-500" />;
    case "READY":
      return <Package className="h-4 w-4 text-blue-500" />;
    case "PREPARING":
      return <Clock className="h-4 w-4 text-yellow-500" />;
    default:
      return <Clock className="h-4 w-4 text-gray-500" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "COMPLETED":
      return "bg-green-100 text-green-800 border-green-200";
    case "CANCELLED":
      return "bg-red-100 text-red-800 border-red-200";
    case "READY":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "PREPARING":
      return "bg-yellow-100 text-yellow-800 border-yellow-200";
    case "PENDING":
      return "bg-gray-100 text-gray-800 border-gray-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
};

const getStatusText = (status: string) => {
  switch (status) {
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    case "READY":
      return "Ready";
    case "PREPARING":
      return "Preparing";
    case "PENDING":
      return "Pending";
    default:
      return status;
  }
};

function OrderCard({ order, onRequestRefund, isRefunding }: { order: Order; onRequestRefund?: (orderId: number) => void; isRefunding?: boolean }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const items = order.items || order.orderItems || [];
  const itemCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const canRequestRefund = order.status === 'COMPLETED' && order.paymentStatus === 'PAID' && !order.disputeStatus;

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <Card className="overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-semibold text-sm">Order #{order.id}</span>
                <Badge
                  variant="outline"
                  className={`text-xs ${getStatusColor(order.status)}`}
                >
                  <span className="mr-1">{getStatusIcon(order.status)}</span>
                  {getStatusText(order.status)}
                </Badge>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                {order.createdAt
                  ? format(new Date(order.createdAt), "MMM d, yyyy • h:mm a")
                  : "N/A"}
              </div>
            </div>
          </div>

          {order.businessName && (
            <div className="flex items-center gap-1 text-sm text-muted-foreground mb-2">
              <Store className="h-3.5 w-3.5" />
              <span>{order.businessName}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t">
            <div className="flex items-center gap-3">
              <div className="text-sm">
                <span className="text-muted-foreground">Total: </span>
                <span className="font-semibold">
                  {formatCurrency(order.totalAmount || 0)}
                </span>
              </div>
              <div className="text-sm text-muted-foreground">
                {itemCount} item{itemCount !== 1 ? "s" : ""}
              </div>
            </div>

            {items.length > 0 && (
              <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline">
                {isExpanded ? (
                  <>
                    Hide details <ChevronUp className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    View details <ChevronDown className="h-3 w-3" />
                  </>
                )}
              </CollapsibleTrigger>
            )}
          </div>

          {canRequestRefund && onRequestRefund && (
            <div className="mt-2 pt-2 border-t">
              <Button
                variant="outline"
                size="sm"
                className="w-full text-orange-600 border-orange-200 hover:bg-orange-50"
                onClick={() => onRequestRefund(order.id)}
                disabled={isRefunding}
              >
                {isRefunding ? (
                  <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Submitting...</>
                ) : (
                  'Request Refund'
                )}
              </Button>
            </div>
          )}

          {order.disputeStatus === 'PENDING' && (
            <div className="mt-2">
              <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200 text-xs">
                Refund Request Pending
              </Badge>
            </div>
          )}

          {order.disputeStatus === 'APPROVED' && (
            <div className="mt-2">
              <Badge className="bg-green-100 text-green-800 border-green-200 text-xs">
                Refund Approved
              </Badge>
            </div>
          )}

          {order.disputeStatus === 'REJECTED' && (
            <div className="mt-2">
              <Badge className="bg-red-100 text-red-800 border-red-200 text-xs">
                Refund Rejected
              </Badge>
            </div>
          )}

          <CollapsibleContent>
            <div className="mt-3 pt-3 border-t space-y-2">
              {items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="flex justify-between items-start text-sm"
                >
                  <div className="flex-1">
                    <span className="font-medium">
                      {item.quantity}x {item.name}
                    </span>
                    {item.modifiers && item.modifiers.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {item.modifiers.map((m: any) => m.name || m).join(", ")}
                      </p>
                    )}
                    {item.notes && (
                      <p className="text-xs text-muted-foreground italic">
                        Note: {item.notes}
                      </p>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    {formatCurrency(
                      (typeof item.price === "string"
                        ? parseFloat(item.price)
                        : item.price) * (item.quantity || 1)
                    )}
                  </span>
                </div>
              ))}
              {order.paymentMethod === 'split' && order.specialInstructions && (() => {
                try {
                  const parsed = JSON.parse(order.specialInstructions);
                  if (parsed.splitPayments && Array.isArray(parsed.splitPayments)) {
                    return (
                      <div className="pt-2 border-t space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Split Payment Breakdown:</p>
                        {parsed.splitPayments.map((sp: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between text-xs">
                            <span>Guest {sp.guestNumber}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs py-0">{sp.method}</Badge>
                              <span className="font-medium">{formatCurrency(parseFloat(sp.amount))}</span>
                              {sp.paid && <span className="text-green-600">Paid</span>}
                            </div>
                          </div>
                        ))}
                        {parsed.originalInstructions && (
                          <p className="text-xs text-muted-foreground mt-1">
                            <span className="font-medium">Notes:</span> {parsed.originalInstructions}
                          </p>
                        )}
                      </div>
                    );
                  }
                } catch {}
                return null;
              })()}
              {order.specialInstructions && order.paymentMethod !== 'split' && (
                <div className="pt-2 border-t">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium">Special instructions:</span>{" "}
                    {order.specialInstructions}
                  </p>
                </div>
              )}
            </div>
          </CollapsibleContent>
        </CardContent>
      </Card>
    </Collapsible>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3 w-40 mb-3" />
            <div className="flex justify-between pt-2 border-t">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <ShoppingBag className="h-16 w-16 text-muted-foreground/30 mb-4" />
      <h3 className="font-medium text-lg mb-1">
        {hasFilters ? "No orders found" : "No order history"}
      </h3>
      <p className="text-sm text-muted-foreground max-w-xs">
        {hasFilters
          ? "Try adjusting your filters to find orders from different time periods."
          : "Your order history will appear here once you make your first purchase."}
      </p>
    </div>
  );
}

function AuthRequiredState({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <LogIn className="h-16 w-16 text-muted-foreground/30 mb-4" />
      <h3 className="font-medium text-lg mb-1">Sign in required</h3>
      <p className="text-sm text-muted-foreground max-w-xs mb-4">
        Please sign in to view your order history.
      </p>
      <Button variant="default" onClick={onClose}>
        Close
      </Button>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <AlertCircle className="h-16 w-16 text-destructive/50 mb-4" />
      <h3 className="font-medium text-lg mb-1">Unable to load orders</h3>
      <p className="text-sm text-muted-foreground max-w-xs mb-4">
        Something went wrong while loading your order history.
      </p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function OrderHistoryPopup({ open, onOpenChange }: OrderHistoryPopupProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [refundingOrderId, setRefundingOrderId] = useState<number | null>(null);
  const currentYear = getYear(new Date());
  const years = [
    String(currentYear),
    String(currentYear - 1),
    String(currentYear - 2),
    String(currentYear - 3),
  ];

  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedYear, setSelectedYear] = useState<string>("all");

  const { data: orders = [], isLoading, isError, refetch } = useQuery<Order[]>({
    queryKey: ["/api/orders/my"],
    enabled: open && !!user,
    retry: false,
  });

  const requestRefundMutation = useMutation({
    mutationFn: async (orderId: number) => {
      setRefundingOrderId(orderId);
      const res = await apiRequest("POST", `/api/orders/${orderId}/request-refund`, { reason: "Customer requested refund" });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Refund Requested", description: "Your refund request has been submitted for review." });
      queryClient.invalidateQueries({ queryKey: ["/api/orders/my"] });
      setRefundingOrderId(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to submit refund request", variant: "destructive" });
      setRefundingOrderId(null);
    },
  });

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (!order.createdAt) return false;

      const orderDate = new Date(order.createdAt);
      const orderMonth = getMonth(orderDate);
      const orderYear = getYear(orderDate);

      const monthMatch =
        selectedMonth === "all" || orderMonth === parseInt(selectedMonth);
      const yearMatch =
        selectedYear === "all" || orderYear === parseInt(selectedYear);

      return monthMatch && yearMatch;
    });
  }, [orders, selectedMonth, selectedYear]);

  const hasActiveFilters = selectedMonth !== "all" || selectedYear !== "all";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            Order History
          </DialogTitle>
          <DialogDescription>
            View and filter your past orders
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-3 py-3">
          <div className="flex-1">
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select month" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                {MONTHS.map((month, index) => (
                  <SelectItem key={month} value={String(index)}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {years.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <ScrollArea className="flex-1 -mx-4 px-4">
          {!user ? (
            <AuthRequiredState onClose={() => onOpenChange(false)} />
          ) : isLoading ? (
            <LoadingSkeleton />
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : filteredOrders.length === 0 ? (
            <EmptyState hasFilters={hasActiveFilters} />
          ) : (
            <PaginatedGrid
              items={filteredOrders}
              itemsPerPage={12}
              className="pb-4"
              renderItem={(order) => (
                <div key={order.id} className="col-span-2 md:col-span-3 lg:col-span-4">
                  <OrderCard
                    order={order}
                    onRequestRefund={(id) => requestRefundMutation.mutate(id)}
                    isRefunding={refundingOrderId === order.id && requestRefundMutation.isPending}
                  />
                </div>
              )}
              loadingSkeleton={<LoadingSkeleton />}
            />
          )}
        </ScrollArea>

        {!isLoading && filteredOrders.length > 0 && (
          <div className="pt-3 border-t text-center text-sm text-muted-foreground">
            Showing {filteredOrders.length} order
            {filteredOrders.length !== 1 ? "s" : ""}
            {hasActiveFilters && " (filtered)"}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
