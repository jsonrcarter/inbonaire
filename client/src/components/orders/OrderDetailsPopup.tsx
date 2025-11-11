import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { 
  Store, 
  MapPin, 
  Clock, 
  CreditCard, 
  Phone, 
  CheckCircle2,
  Circle,
  Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface OrderDetailsPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: any;
}

export function OrderDetailsPopup({ open, onOpenChange, order }: OrderDetailsPopupProps) {
  if (!order) return null;

  const orderSteps = [
    { status: 'PENDING', label: 'Order Received', icon: Circle },
    { status: 'PREPARING', label: 'Preparing', icon: Loader2 },
    { status: 'READY', label: 'Ready for Pickup/Delivery', icon: CheckCircle2 },
    { status: 'COMPLETED', label: 'Completed', icon: CheckCircle2 }
  ];

  const currentStepIndex = orderSteps.findIndex(step => step.status === order.status);
  const isCancelled = order.status === 'CANCELLED';

  const getStepState = (index: number) => {
    if (isCancelled) return 'cancelled';
    if (index < currentStepIndex) return 'completed';
    if (index === currentStepIndex) return 'current';
    return 'pending';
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="order-details-popup">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Order Details</DialogTitle>
            <Badge className={cn(getStatusColor(order.status), "text-white")}>
              {order.status}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Order Header */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Store className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{order.businessName || 'Restaurant'}</h3>
                    <p className="text-sm text-muted-foreground">Order #{order.orderNumber}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">${Number(order.totalAmount).toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">
                    {order.createdAt ? format(new Date(order.createdAt), 'MMM dd, yyyy HH:mm') : 'N/A'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Progress Stepper */}
          {!isCancelled && (
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-4">Order Progress</h3>
                <div className="space-y-4">
                  {orderSteps.map((step, index) => {
                    const state = getStepState(index);
                    const StepIcon = step.icon;
                    
                    return (
                      <div key={step.status} className="flex items-start gap-4">
                        <div className="flex flex-col items-center">
                          <div 
                            className={cn(
                              "h-10 w-10 rounded-full flex items-center justify-center transition-colors",
                              state === 'completed' && "bg-green-500 text-white",
                              state === 'current' && "bg-primary text-white",
                              state === 'pending' && "bg-muted text-muted-foreground"
                            )}
                          >
                            <StepIcon className={cn(
                              "h-5 w-5",
                              state === 'current' && step.status === 'PREPARING' && "animate-spin"
                            )} />
                          </div>
                          {index < orderSteps.length - 1 && (
                            <div 
                              className={cn(
                                "w-0.5 h-12 transition-colors",
                                state === 'completed' ? "bg-green-500" : "bg-muted"
                              )}
                            />
                          )}
                        </div>
                        <div className="flex-1 pt-2">
                          <p className={cn(
                            "font-medium",
                            state === 'current' && "text-primary",
                            state === 'pending' && "text-muted-foreground"
                          )}>
                            {step.label}
                          </p>
                          {state === 'current' && order.estimatedTime && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Estimated: {order.estimatedTime} minutes
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Order Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Service & Delivery Info */}
            <Card>
              <CardContent className="pt-6 space-y-3">
                <h3 className="font-semibold mb-3">Service Details</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Service Type:</span>
                    <span className="font-medium capitalize">{order.serviceType?.toLowerCase() || 'N/A'}</span>
                  </div>
                  {order.deliveryAddress && (
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                      <div className="flex-1">
                        <span className="text-muted-foreground">Address:</span>
                        <p className="font-medium text-xs mt-1">
                          {typeof order.deliveryAddress === 'string' 
                            ? order.deliveryAddress 
                            : order.deliveryAddress?.address || 'N/A'}
                        </p>
                      </div>
                    </div>
                  )}
                  {order.scheduledFor && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Scheduled:</span>
                      <span className="font-medium">
                        {format(new Date(order.scheduledFor), 'MMM dd, HH:mm')}
                      </span>
                    </div>
                  )}
                  {order.businessPhone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Contact:</span>
                      <span className="font-medium">{order.businessPhone}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Payment Info */}
            <Card>
              <CardContent className="pt-6 space-y-3">
                <h3 className="font-semibold mb-3">Payment Details</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Payment Status:</span>
                    <Badge variant={order.paymentStatus === 'PAID' ? 'default' : 'outline'} className="text-xs">
                      {order.paymentStatus || 'PENDING'}
                    </Badge>
                  </div>
                  <Separator />
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal:</span>
                      <span>${Number(order.subtotal || 0).toFixed(2)}</span>
                    </div>
                    {Number(order.deliveryFee || 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Delivery Fee:</span>
                        <span>${Number(order.deliveryFee).toFixed(2)}</span>
                      </div>
                    )}
                    {Number(order.taxAmount || 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Tax:</span>
                        <span>${Number(order.taxAmount).toFixed(2)}</span>
                      </div>
                    )}
                    {Number(order.tipAmount || 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Tip:</span>
                        <span>${Number(order.tipAmount).toFixed(2)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-semibold text-base">
                      <span>Total:</span>
                      <span className="text-primary">${Number(order.totalAmount).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Order Items */}
          {order.items && order.items.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-4">Order Items</h3>
                <div className="space-y-3">
                  {order.items.map((item: any, index: number) => (
                    <div key={index} className="flex items-start justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{item.name || item.productName}</p>
                        {item.customizations && (
                          <p className="text-xs text-muted-foreground mt-1">{item.customizations}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">Qty: {item.quantity || 1}</p>
                      </div>
                      <p className="font-medium text-sm">${Number(item.price || 0).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Special Instructions */}
          {order.specialInstructions && (
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-2">Special Instructions</h3>
                <p className="text-sm text-muted-foreground">{order.specialInstructions}</p>
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={() => onOpenChange(false)}
              data-testid="button-close-order-details"
            >
              Close
            </Button>
            {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
              <Button 
                variant="outline" 
                className="flex-1"
                data-testid="button-contact-business"
              >
                Contact Business
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
