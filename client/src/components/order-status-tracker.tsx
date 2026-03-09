import { CheckCircle, Clock, ChefHat, Package, ShoppingBag, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

interface OrderStatusTrackerProps {
  status: string;
  orderId?: number;
  orderType?: string;
  estimatedPickupTime?: string;
  className?: string;
  pollingInterval?: number;
  onStatusUpdate?: (newStatus: string) => void;
}

const ORDER_STATUSES = [
  { key: 'PENDING', label: 'Order Placed', icon: Clock },
  { key: 'CONFIRMED', label: 'Confirmed', icon: CheckCircle },
  { key: 'PREPARING', label: 'Preparing', icon: ChefHat },
  { key: 'READY', label: 'Ready for Pickup', icon: Package },
  { key: 'COMPLETED', label: 'Picked Up', icon: ShoppingBag },
];

export function OrderStatusTracker({ status: initialStatus, orderId, orderType, estimatedPickupTime, className, pollingInterval = 10000, onStatusUpdate }: OrderStatusTrackerProps) {
  const [status, setStatus] = useState(initialStatus);

  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    if (!orderId || status === 'COMPLETED' || status === 'CANCELLED') return;

    const poll = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`);
        if (res.ok) {
          const order = await res.json();
          if (order.status && order.status !== status) {
            setStatus(order.status);
            onStatusUpdate?.(order.status);
          }
        }
      } catch {
      }
    };

    const interval = setInterval(poll, pollingInterval);
    return () => clearInterval(interval);
  }, [orderId, status, pollingInterval, onStatusUpdate]);

  if (status === 'CANCELLED') {
    return (
      <div className={cn("p-4 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-800", className)}>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-full">
            <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
          </div>
          <div>
            <p className="font-medium text-red-900 dark:text-red-100">Order Cancelled</p>
            <p className="text-sm text-red-600 dark:text-red-400">This order has been cancelled</p>
          </div>
        </div>
      </div>
    );
  }

  const currentIndex = ORDER_STATUSES.findIndex(s => s.key === status);
  
  return (
    <div className={cn("p-4 bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/10 dark:to-primary/20 rounded-lg border border-primary/20", className)}>
      {estimatedPickupTime && status !== 'COMPLETED' && (
        <div className="mb-4 text-center">
          <p className="text-sm text-muted-foreground">Estimated Pickup</p>
          <p className="text-lg font-semibold text-primary">{estimatedPickupTime}</p>
        </div>
      )}
      
      <div className="relative">
        <div className="flex items-center justify-between">
          {ORDER_STATUSES.map((step, index) => {
            const Icon = step.icon;
            const isActive = index === currentIndex;
            const isCompleted = index < currentIndex;
            const isPending = index > currentIndex;
            
            return (
              <div key={step.key} className="flex flex-col items-center relative z-10">
                <div 
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300",
                    isCompleted && "bg-green-500 text-white",
                    isActive && "bg-primary text-white ring-4 ring-primary/30 animate-pulse",
                    isPending && "bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span 
                  className={cn(
                    "text-[10px] mt-1 text-center w-16 leading-tight",
                    isCompleted && "text-green-600 dark:text-green-400 font-medium",
                    isActive && "text-primary font-semibold",
                    isPending && "text-gray-400 dark:text-gray-500"
                  )}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
        
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-200 dark:bg-gray-700 -z-0" style={{ left: '10%', right: '10%' }}>
          <div 
            className="h-full bg-green-500 transition-all duration-500"
            style={{ 
              width: `${(currentIndex / (ORDER_STATUSES.length - 1)) * 100}%`
            }}
          />
        </div>
      </div>
      
      {status === 'READY' && (
        <div className="mt-4 p-3 bg-green-100 dark:bg-green-900/30 rounded-lg border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
            <Package className="h-5 w-5 animate-bounce" />
            <span className="font-medium">Your order is ready for pickup!</span>
          </div>
        </div>
      )}
      
      {status === 'PREPARING' && (
        <div className="mt-4 p-3 bg-amber-100 dark:bg-amber-900/30 rounded-lg border border-amber-200 dark:border-amber-800">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <ChefHat className="h-5 w-5" />
            <span className="font-medium">Your order is being prepared</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function CompactOrderStatusTracker({ status }: { status: string }) {
  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-2 text-red-600">
        <XCircle className="h-4 w-4" />
        <span className="text-sm font-medium">Cancelled</span>
      </div>
    );
  }

  const currentIndex = ORDER_STATUSES.findIndex(s => s.key === status);
  
  return (
    <div className="flex items-center gap-1">
      {ORDER_STATUSES.map((step, index) => {
        const isCompleted = index < currentIndex;
        const isActive = index === currentIndex;
        
        return (
          <div
            key={step.key}
            className={cn(
              "w-2 h-2 rounded-full transition-all",
              isCompleted && "bg-green-500",
              isActive && "bg-primary w-3 h-3",
              !isCompleted && !isActive && "bg-gray-300 dark:bg-gray-600"
            )}
            title={step.label}
          />
        );
      })}
    </div>
  );
}
