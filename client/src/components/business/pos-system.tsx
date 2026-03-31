import * as React from "react";
import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CreditCard,
  Banknote,
  Wallet,
  Receipt,
  Search,
  Grid3X3,
  List,
  Printer,
  CheckCircle,
  X,
  Barcode,
  DoorOpen
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { usePosCustomerDisplaySender } from "@/hooks/use-pos-customer-display";
import { Monitor } from "lucide-react";
import { printFormattedReceipt, openCashDrawer, isWebSerialSupported } from "@/lib/pos-hardware";

interface POSSystemProps {
  businessAccount: any;
  business: any;
  businessType: 'restaurant' | 'retail' | 'service';
}

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

interface POSItem {
  id: number;
  name: string;
  price: string;
  category?: string;
  imageUrl?: string;
  inStock?: boolean;
  isAvailable?: boolean;
}

export function POSSystem({ businessAccount, business, businessType }: POSSystemProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "wallet">("cash");
  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [lastReceiptData, setLastReceiptData] = useState<any>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  const { broadcast, openCustomerDisplay } = usePosCustomerDisplaySender(business?.id);

  const itemsEndpoint = businessType === 'restaurant' 
    ? `/api/menu-items?businessId=${business?.id}`
    : businessType === 'retail'
    ? `/api/products?businessId=${business?.id}`
    : `/api/business-services?businessId=${business?.id}`;

  const { data: items = [], isLoading } = useQuery<POSItem[]>({
    queryKey: [itemsEndpoint],
    enabled: !!business?.id
  });

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: async (response) => {
      const order = await response.json();
      setLastReceiptData({
        items: cart.map(item => ({ name: item.name, quantity: item.quantity, price: item.price })),
        subtotal,
        tax,
        taxRate,
        total,
        paymentMethod,
        amountReceived: paymentMethod === 'cash' ? parseFloat(amountReceived) : undefined,
        change: paymentMethod === 'cash' ? change : undefined,
      });
      setLastOrder(order);
      setShowCheckout(false);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      toast({ title: t("business.dashboard.pos.saleComplete") });
    },
    onError: () => {
      toast({ title: t("business.dashboard.pos.saleFailed"), variant: "destructive" });
    }
  });

  const categories = useMemo(() => {
    const cats = new Set(items.map(item => item.category || 'Other'));
    return ['all', ...Array.from(cats)];
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const isAvailable = item.inStock !== false && item.isAvailable !== false;
      return matchesSearch && matchesCategory && isAvailable;
    });
  }, [items, searchTerm, selectedCategory]);

  const addToCart = (item: POSItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => 
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, {
        id: item.id,
        name: item.name,
        price: parseFloat(item.price) || 0,
        quantity: 1,
        imageUrl: item.imageUrl
      }];
    });
  };

  const updateQuantity = (itemId: number, delta: number) => {
    setCart(prev => {
      const updated = prev.map(item => {
        if (item.id === itemId) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0);
      return updated;
    });
  };

  const removeFromCart = (itemId: number) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  const clearCart = () => {
    setCart([]);
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const taxRate = 0.06;
  const tax = subtotal * taxRate;
  const total = subtotal + tax;
  const change = parseFloat(amountReceived) - total;

  useEffect(() => {
    if (!business?.id) return;
    broadcast({
      businessId: business.id,
      businessName: business.name || "",
      businessLogo: business.logoUrl,
      items: cart.map(item => ({ id: item.id, name: item.name, price: item.price, quantity: item.quantity })),
      subtotal, tax, taxRate, discount: 0, tip: 0, total,
      status: showReceipt ? "completed" : cart.length > 0 ? "active" : "idle",
      lastUpdated: Date.now(),
    });
  }, [cart, subtotal, tax, total, showReceipt, business, broadcast, taxRate]);

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast({ title: t("business.dashboard.pos.emptyCart"), variant: "destructive" });
      return;
    }
    setShowCheckout(true);
  };

  const processPayment = () => {
    if (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      toast({ title: t('pos.insufficientPayment', 'Insufficient payment amount'), variant: "destructive" });
      return;
    }

    const orderData = {
      businessId: business.id,
      customerId: selectedCustomer?.id || null,
      items: cart.map(item => ({
        itemId: item.id,
        name: item.name,
        price: item.price.toString(),
        quantity: item.quantity
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      totalAmount: total.toFixed(2),
      paymentMethod,
      orderType: 'POS',
      status: 'COMPLETED'
    };

    createOrderMutation.mutate(orderData);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchTerm.trim()) {
      const match = items.find(item =>
        item.name.toLowerCase() === searchTerm.toLowerCase()
      );
      if (match) {
        addToCart(match);
        setSearchTerm("");
        toast({ title: `Added ${match.name}` });
      } else if (filteredItems.length === 1) {
        addToCart(filteredItems[0]);
        setSearchTerm("");
        toast({ title: `Added ${filteredItems[0].name}` });
      }
    }
  };

  const printReceipt = () => {
    if (!lastOrder || !lastReceiptData) {
      window.print();
      return;
    }
    printFormattedReceipt({
      businessName: business?.name || 'Business',
      orderId: lastOrder.id,
      items: lastReceiptData.items,
      subtotal: lastReceiptData.subtotal,
      tax: lastReceiptData.tax,
      taxRate: lastReceiptData.taxRate,
      total: parseFloat(lastOrder.totalAmount) || lastReceiptData.total,
      paymentMethod: lastReceiptData.paymentMethod,
      amountReceived: lastReceiptData.amountReceived,
      change: lastReceiptData.change,
    });
  };

  const handleOpenCashDrawer = async () => {
    const result = await openCashDrawer();
    if (result.success) {
      toast({ title: t('pos.cashDrawerOpened', 'Cash drawer opened') });
    } else {
      toast({
        title: t('pos.cashDrawerFailed', 'Could not open cash drawer'),
        description: result.error,
        variant: "destructive"
      });
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-200px)] min-h-[600px]">
      <div className="flex-1 flex flex-col gap-4">
        <CustomerProfileLookup
          onCustomerSelect={(customer) => setSelectedCustomer(customer)}
          selectedCustomer={selectedCustomer}
          onClear={() => setSelectedCustomer(null)}
          compact
          placeholder="Enter customer's Inbonaire ID# for faster checkout"
        />
        <Card className="flex-1 flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{t("business.dashboard.pos.title")}</CardTitle>
                <CardDescription>{t("business.dashboard.pos.description")}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openCustomerDisplay}
                  title="Open Customer Display"
                >
                  <Monitor className="h-4 w-4 mr-1" />
                  Customer Display
                </Button>
                <Button
                  variant={viewMode === "grid" ? "default" : "outline"}
                  size="icon"
                  onClick={() => setViewMode("grid")}
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "default" : "outline"}
                  size="icon"
                  onClick={() => setViewMode("list")}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  placeholder={t('pos.searchOrScan', 'Search or scan barcode...')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="pl-9"
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={handleOpenCashDrawer}
                title={t('pos.openCashDrawer', 'Open Cash Drawer')}
              >
                <DoorOpen className="h-4 w-4" />
              </Button>
            </div>
            <ScrollArea className="w-full whitespace-nowrap mt-2">
              <div className="flex gap-2">
                {categories.map(cat => (
                  <Button
                    key={cat}
                    variant={selectedCategory === cat ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory(cat)}
                    className="capitalize"
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            </ScrollArea>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              {isLoading ? (
                <div className="flex items-center justify-center h-40">
                  <p className="text-muted-foreground">{t("common.loading")}</p>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex items-center justify-center h-40">
                  <p className="text-muted-foreground">{t('pos.noItemsFound', 'No items found')}</p>
                </div>
              ) : viewMode === "grid" ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {filteredItems.map(item => (
                    <button
                      key={item.id}
                      onClick={() => addToCart(item)}
                      className="p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors text-left"
                    >
                      {item.imageUrl && (
                        <div className="aspect-square mb-2 rounded-md overflow-hidden bg-muted">
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        </div>
                      )}
                      <p className="font-medium truncate">{item.name}</p>
                      <p className="text-sm text-primary font-semibold">${parseFloat(item.price).toFixed(2)}</p>
                      {item.category && (
                        <Badge variant="secondary" className="mt-1 text-xs">{item.category}</Badge>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredItems.map(item => (
                    <button
                      key={item.id}
                      onClick={() => addToCart(item)}
                      className="w-full p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        {item.imageUrl && (
                          <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        )}
                        <div className="text-left">
                          <p className="font-medium">{item.name}</p>
                          {item.category && (
                            <Badge variant="secondary" className="text-xs">{item.category}</Badge>
                          )}
                        </div>
                      </div>
                      <p className="text-lg font-semibold text-primary">${parseFloat(item.price).toFixed(2)}</p>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <Card className="w-full lg:w-96 flex flex-col">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              {t("business.dashboard.pos.cart")}
            </CardTitle>
            {cart.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearCart}>
                {t("business.dashboard.pos.clearCart")}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                <ShoppingCart className="h-12 w-12 mb-2" />
                <p>{t("business.dashboard.pos.emptyCart")}</p>
                <p className="text-sm">{t("business.dashboard.pos.addItems")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map(item => (
                  <div key={item.id} className="flex items-center gap-2 p-2 border rounded-lg">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.name}</p>
                      <p className="text-sm text-muted-foreground">${item.price.toFixed(2)} {t('pos.each', 'each')}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => updateQuantity(item.id, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center font-medium">{item.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => updateQuantity(item.id, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => removeFromCart(item.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    <p className="font-semibold w-16 text-right">
                      ${(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </CardContent>
        <CardFooter className="flex-col border-t pt-4">
          <div className="w-full space-y-2">
            <div className="flex justify-between text-sm">
              <span>{t("business.dashboard.pos.subtotal")}</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{t("business.dashboard.pos.tax")} (6%)</span>
              <span>${tax.toFixed(2)}</span>
            </div>
            <Separator />
            <div className="flex justify-between font-bold text-lg">
              <span>{t("business.dashboard.pos.total")}</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>
          <Button 
            className="w-full mt-4" 
            size="lg"
            disabled={cart.length === 0}
            onClick={handleCheckout}
          >
            {t("business.dashboard.pos.checkout")}
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("business.dashboard.pos.payment")}</DialogTitle>
            <DialogDescription>
              {t("business.dashboard.pos.total")}: ${total.toFixed(2)}
            </DialogDescription>
          </DialogHeader>
          <Tabs value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="cash" className="flex items-center gap-2">
                <Banknote className="h-4 w-4" />
                {t("business.dashboard.pos.cash")}
              </TabsTrigger>
              <TabsTrigger value="card" className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                {t("business.dashboard.pos.card")}
              </TabsTrigger>
              <TabsTrigger value="wallet" className="flex items-center gap-2">
                <Wallet className="h-4 w-4" />
                {t("business.dashboard.pos.wallet")}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="cash" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>{t("business.dashboard.pos.amountReceived")}</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              {parseFloat(amountReceived) >= total && (
                <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <p className="text-sm text-green-600 dark:text-green-400">
                    {t("business.dashboard.pos.change")}: ${change.toFixed(2)}
                  </p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="card" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('pos.cardPayment', 'Card payment via terminal')}
              </p>
            </TabsContent>
            <TabsContent value="wallet" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('pos.walletPayment', 'InWallet payment')}
              </p>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCheckout(false)}>
              {t("common.cancel")}
            </Button>
            <Button 
              onClick={processPayment}
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending ? t("common.loading") : `${t('pos.pay', 'Pay')} $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              {t("business.dashboard.pos.saleComplete")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">{t("business.dashboard.pos.receipt")}</p>
              </div>
              {lastOrder && (
                <>
                  <p className="text-sm">{t('pos.order', 'Order')} #{lastOrder.id}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>{t("business.dashboard.pos.total")}</span>
                    <span>${lastOrder.totalAmount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('pos.paidVia', 'Paid via {method}').replace('{method}', paymentMethod)}
                  </p>
                </>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={handleOpenCashDrawer} className="flex items-center gap-2">
              <DoorOpen className="h-4 w-4" />
              {t('pos.openDrawer', 'Open Drawer')}
            </Button>
            <Button variant="outline" onClick={printReceipt} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              {t("business.dashboard.pos.printReceipt")}
            </Button>
            <Button onClick={() => setShowReceipt(false)}>
              {t("business.dashboard.pos.newSale")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
