import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { usePosOffline } from "@/hooks/use-pos-offline";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShoppingBag, ShoppingCart, Trash2, CreditCard, Banknote, Wallet, CheckCircle, Loader2, WifiOff } from "lucide-react";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { QuickSellGrid } from "./quick-sell-grid";

interface QuickSellCartItem {
  inventoryItemId: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
}

interface QuickSellDashboardProps {
  businessId: number;
}

export function QuickSellDashboard({ businessId }: QuickSellDashboardProps) {
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder } = usePosOffline(businessId, 'quicksell');
  const { toast } = useToast();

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
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [cart, setCart] = useState<QuickSellCartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [customerName, setCustomerName] = useState("");
  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxRate = (business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0;
  const tax = subtotal * taxRate;
  const total = subtotal + tax;
  const change = paymentMethod === "cash" ? Math.max(0, parseFloat(amountReceived || "0") - total) : 0;

  const addToCart = (item: QuickSellCartItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.inventoryItemId === item.inventoryItemId);
      if (existing) {
        return prev.map(i =>
          i.inventoryItemId === item.inventoryItemId
            ? { ...i, quantity: i.quantity + item.quantity }
            : i
        );
      }
      return [...prev, item];
    });
  };

  const removeFromCart = (inventoryItemId: number) => {
    setCart(prev => prev.filter(i => i.inventoryItemId !== inventoryItemId));
  };

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: Record<string, unknown>) => {
      return apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: async (response) => {
      const order = await response.json();
      setLastOrder(order);
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory', 'sellable'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', businessId] });
      setCart([]);
      setCustomerName("");
      setAmountReceived("");
      setShowReceipt(true);
      toast({ title: "Sale completed successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to complete sale", variant: "destructive" });
    }
  });

  const handleCheckout = () => {
    if (cart.length === 0) return;
    if (paymentMethod === "cash" && parseFloat(amountReceived || "0") < total) {
      toast({ title: "Insufficient payment amount", variant: "destructive" });
      return;
    }

    const orderData = {
      businessId,
      customerId: selectedCustomer?.id || null,
      items: cart.map(item => ({
        itemId: item.inventoryItemId,
        name: item.name,
        price: item.price.toString(),
        quantity: item.quantity,
        inventoryItemId: item.inventoryItemId,
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      tipAmount: "0.00",
      totalAmount: total.toFixed(2),
      paymentMethod,
      orderType: "QUICK_SELL",
      customerName: customerName || "Walk-in",
      status: "COMPLETED",
    };

    if (!isOnline) {
      const { offlineOrder } = queueOfflineOrder(orderData);
      setLastOrder(offlineOrder);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      return;
    }
    createOrderMutation.mutate(orderData);
  };

  if (showReceipt) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-600">
            <CheckCircle className="h-5 w-5" />
            Sale Complete
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {lastOrder && (
            <div className="text-sm space-y-1">
              <p>Order #{lastOrder.id}</p>
              <p className="font-semibold">Total: ${parseFloat(lastOrder.totalAmount || "0").toFixed(2)}</p>
            </div>
          )}
          <Button onClick={() => setShowReceipt(false)} className="w-full">
            New Sale
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <CustomerProfileLookup
        onCustomerSelect={(customer) => {
          setSelectedCustomer(customer);
          if (customer.fullName) setCustomerName(customer.fullName);
        }}
        selectedCustomer={selectedCustomer}
        onClear={() => setSelectedCustomer(null)}
        compact
        placeholder="Enter customer's Inbonaire ID# for faster checkout"
      />
      {(!isOnline || offlineQueue.length > 0) && (
        <div className="flex items-center gap-2">
          {!isOnline && (
            <Badge variant="destructive" className="flex items-center gap-1">
              <WifiOff className="h-3 w-3" />
              Offline
            </Badge>
          )}
          {offlineQueue.length > 0 && (
            <Badge variant={isOnline ? "secondary" : "outline"} className="flex items-center gap-1 cursor-pointer" onClick={() => isOnline && syncOfflineQueue()}>
              {syncingOffline ? "Syncing..." : `${offlineQueue.length} queued`}
            </Badge>
          )}
        </div>
      )}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2">
        <Card className="h-[calc(100vh-350px-var(--bottom-nav-height))] min-h-[400px]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" />
              Shop Items
            </CardTitle>
            <CardDescription>Select items to sell</CardDescription>
          </CardHeader>
          <CardContent className="h-[calc(100%-80px)]">
            <QuickSellGrid
              businessId={businessId}
              onAddToCart={(item) => {
                addToCart({
                  inventoryItemId: item.inventoryItemId,
                  name: item.name,
                  price: item.price,
                  quantity: item.quantity,
                  imageUrl: item.imageUrl,
                });
                toast({ title: `Added ${item.name} to cart` });
              }}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="flex flex-col h-[calc(100vh-350px-var(--bottom-nav-height))] min-h-[400px]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Cart ({cart.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-auto space-y-3">
          {cart.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Cart is empty</p>
          ) : (
            <>
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.inventoryItemId} className="flex items-center justify-between p-2 border rounded">
                    <div className="flex items-center gap-2">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt={item.name} className="h-8 w-8 rounded object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      )}
                      <div>
                        <p className="font-medium text-sm">{item.name}</p>
                        <p className="text-xs text-muted-foreground">${item.price.toFixed(2)} × {item.quantity}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <p className="font-semibold text-sm mr-2">${(item.price * item.quantity).toFixed(2)}</p>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removeFromCart(item.inventoryItemId)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 pt-2 border-t">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                {tax > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Tax</span>
                    <span>${tax.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span>${total.toFixed(2)}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Customer Name</Label>
                <Input
                  placeholder="Walk-in"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash"><span className="flex items-center gap-1"><Banknote className="h-3 w-3" /> Cash</span></SelectItem>
                    <SelectItem value="card"><span className="flex items-center gap-1"><CreditCard className="h-3 w-3" /> Card</span></SelectItem>
                    <SelectItem value="wallet"><span className="flex items-center gap-1"><Wallet className="h-3 w-3" /> Wallet</span></SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {paymentMethod === "cash" && (
                <div className="space-y-2">
                  <Label className="text-xs">Amount Received</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    className="h-8 text-sm"
                  />
                  {change > 0 && (
                    <p className="text-xs text-green-600 font-medium">Change: ${change.toFixed(2)}</p>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
        {cart.length > 0 && (
          <CardFooter className="border-t pt-3">
            <Button
              className="w-full"
              onClick={handleCheckout}
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </span>
              ) : (
                `Complete Sale — $${total.toFixed(2)}`
              )}
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
    </div>
  );
}
