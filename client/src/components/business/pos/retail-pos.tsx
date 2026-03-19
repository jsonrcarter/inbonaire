import * as React from "react";
import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
  Search,
  Grid3X3,
  List,
  Printer,
  CheckCircle,
  Barcode,
  Scale,
  Tag,
  Package,
  QrCode,
  Loader2
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { TRANSACTION_FEES, formatCurrency } from "@shared/pricing";

interface RetailPOSProps {
  businessAccount: any;
  business: any;
}

interface RetailProduct {
  id: string;
  name: string;
  price: number;
  category: string;
  description?: string;
  barcode?: string;
  sku: string;
  stock: number;
  imageUrl?: string;
  brand?: string;
  weight?: string;
  onSale?: boolean;
  salePrice?: number;
  byWeight?: boolean;
  unit?: 'lb' | 'kg';
  pricePerUnit?: number;
  scannable?: boolean;
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  sku: string;
  barcode?: string;
  brand?: string;
  imageUrl?: string;
  salePrice?: number;
  isWeighted?: boolean;
  weight?: number;
  unitPrice?: number;
  unit?: 'lb' | 'kg';
}



export function RetailPOS({ businessAccount, business }: RetailPOSProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "wallet" | "bank">("cash");
  const [promoCode, setPromoCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setIsValidatingPromo(true);
    try {
      const res = await apiRequest("POST", "/api/promo/validate", { 
        code: promoCode,
        businessId: business?.id,
        amount: subtotal
      });
      if (res.ok) {
        const data = await res.json();
        setDiscountAmount(data.discount);
        toast({ title: t('pos.promoApplied', 'Promo Applied') });
      } else {
        const data = await res.json();
        toast({ title: t('pos.invalidPromo', 'Invalid Promo'), description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: t('pos.promoError', 'Error'), variant: "destructive" });
    } finally {
      setIsValidatingPromo(false);
    }
  };
  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  
  const [barcodeInput, setBarcodeInput] = useState("");
  const [showWeightDialog, setShowWeightDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<RetailProduct | null>(null);
  const [weightValue, setWeightValue] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  // Auto-focus barcode input on mount and after cart changes
  useEffect(() => {
    if (!showWeightDialog && !showCheckout && !showReceipt) {
      barcodeInputRef.current?.focus();
    }
  }, [cart.length, showWeightDialog, showCheckout, showReceipt]);

  const { data: products = [] } = useQuery<RetailProduct[]>({
    queryKey: ['/api/business/products', business?.id],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/business/${business?.id}/products`);
      if (!res.ok) {
        return [];
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!business?.id
  });

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: async (response) => {
      const order = await response.json();
      setLastOrder(order);
      setShowCheckout(false);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      setCustomerPhone("");
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      toast({ title: t('pos.saleCompleted', 'Sale completed successfully!') });
    },
    onError: () => {
      toast({ title: t('pos.failedToProcessSale', 'Failed to process sale'), variant: "destructive" });
    }
  });

  const allCategories = useMemo(() => {
    const categories = new Set<string>();
    categories.add("all");
    products.forEach(product => {
      if (product.category) {
        categories.add(product.category);
      }
    });

    const getCategoryIcon = (catId: string) => {
      const iconMap: Record<string, string> = {
        "all": "📦",
        "beverages": "🥤",
        "snacks": "🍿",
        "bakery": "🍞",
        "dairy": "🥛",
        "household": "🧽",
        "electronics": "📱",
        "pharmacy": "💊",
        "fruits": "🍎",
        "vegetables": "🥕",
        "bulk": "⚖️"
      };
      return iconMap[catId] || "🏷️";
    };

    return Array.from(categories).map(catId => {
      if (catId === "all") return { id: "all", name: "All Products", icon: getCategoryIcon("all") };

      return {
        id: catId,
        name: catId.charAt(0).toUpperCase() + catId.slice(1).replace(/-/g, ' '),
        icon: getCategoryIcon(catId)
      };
    });
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           product.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (product.barcode && product.barcode.includes(searchTerm)) ||
                           (product.brand && product.brand.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      const inStock = product.stock > 0;
      return matchesSearch && matchesCategory && inStock;
    });
  }, [products, searchTerm, selectedCategory]);

  const handleBarcodeScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && barcodeInput) {
      const product = products.find(p => p.barcode === barcodeInput);
      if (product) {
        if (product.stock <= 0) {
          toast({ title: t('pos.productOutOfStock', 'Product out of stock'), variant: "destructive" });
        } else {
          addToCart(product);
          toast({ title: `${t('pos.added', 'Added')} ${product.name}` });
        }
      } else {
        toast({ title: t('pos.productNotFound', 'Product not found'), variant: "destructive" });
      }
      setBarcodeInput("");
    }
  };

  const addToCart = (product: RetailProduct) => {
    if (product.byWeight) {
      setSelectedProduct(product);
      setWeightValue("");
      setShowWeightDialog(true);
      return;
    }

    const price = product.onSale && product.salePrice ? product.salePrice : product.price;
    
    setCart(prev => {
      const existing = prev.find(i => i.id === product.id && !i.isWeighted);
      if (existing) {
        return prev.map(i => 
          i.id === product.id && !i.isWeighted ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, {
        id: product.id,
        name: product.name,
        price,
        quantity: 1,
        sku: product.sku,
        barcode: product.barcode,
        brand: product.brand,
        imageUrl: product.imageUrl,
        salePrice: product.salePrice
      }];
    });
  };

  const addWeightedItem = () => {
    if (!selectedProduct || !weightValue || parseFloat(weightValue) <= 0) {
      toast({ title: t('pos.enterValidWeight', 'Please enter a valid weight'), variant: "destructive" });
      return;
    }

    const weight = parseFloat(weightValue);
    const totalPrice = weight * (selectedProduct.pricePerUnit || selectedProduct.price);

    setCart(prev => [...prev, {
      id: crypto.randomUUID(),
      name: selectedProduct.name,
      price: totalPrice,
      quantity: 1,
      sku: selectedProduct.sku,
      isWeighted: true,
      weight,
      unitPrice: selectedProduct.pricePerUnit || selectedProduct.price,
      unit: selectedProduct.unit
    }]);

    setShowWeightDialog(false);
    setSelectedProduct(null);
    setWeightValue("");
    toast({ title: `${t('pos.added', 'Added')} ${weight} ${selectedProduct.unit} ${t('pos.of', 'of')} ${selectedProduct.name}` });
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === itemId && !item.isWeighted) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0);
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  const clearCart = () => setCart([]);

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const taxRateValue = business?.taxRate ? parseFloat(business.taxRate) : 0.06;
  const tax = subtotal * taxRateValue;
  const baseTotal = subtotal - discountAmount + tax;
  const inPersonFeePercent = TRANSACTION_FEES.IN_PERSON.percentageFee;
  const inPersonFeeFixed = TRANSACTION_FEES.IN_PERSON.fixedFee;
  const transactionFee = Math.round(((baseTotal * inPersonFeePercent / 100) + inPersonFeeFixed) * 100) / 100;
  const transactionFeeRate = `${inPersonFeePercent}% + $${inPersonFeeFixed.toFixed(2)}`;
  const total = baseTotal;
  const change = parseFloat(amountReceived) - total;

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast({ title: t('pos.cartIsEmpty', 'Cart is empty'), variant: "destructive" });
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
      customerId: null,
      items: cart.map(item => ({
        itemId: item.id,
        name: item.name,
        price: item.price.toString(),
        quantity: item.quantity,
        sku: item.sku,
        isWeighted: item.isWeighted,
        weight: item.weight,
        unit: item.unit
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      totalAmount: total.toFixed(2),
      paymentMethod,
      orderType: 'RETAIL_POS',
      customerName: customerName || null,
      customerPhone: customerPhone || null,
      status: 'COMPLETED'
    };

    createOrderMutation.mutate(orderData);
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              ref={barcodeInputRef}
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={handleBarcodeScan}
              placeholder={t('pos.scanBarcode', 'Scan barcode or enter manually...')}
              className="pl-10 text-lg"
            />
          </div>
          <Button variant="outline" onClick={() => barcodeInputRef.current?.focus()}>
            <Barcode className="h-4 w-4 mr-2" />
            {t('pos.focusScanner', 'Focus Scanner')}
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-300px)] min-h-[500px]">
        <div className="lg:col-span-2 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    {t('pos.products', 'Products')}
                  </CardTitle>
                  <CardDescription>{t('pos.selectProductsOrScan', 'Select products or scan barcodes')}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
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
                    placeholder={t('pos.searchProducts', 'Search products, SKU, or brand...')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <ScrollArea className="w-full whitespace-nowrap mt-2">
                <div className="flex gap-2">
                  {allCategories.map(cat => (
                    <Button
                      key={cat.id}
                      variant={selectedCategory === cat.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedCategory(cat.id)}
                    >
                      <span className="mr-1">{cat.icon}</span>
                      {t(`pos.retailCat_${cat.id}`, cat.name)}
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                {filteredProducts.length === 0 ? (
                  <div className="flex items-center justify-center h-40">
                    <p className="text-muted-foreground">{t('pos.noProductsFound', 'No products found')}</p>
                  </div>
                ) : viewMode === "grid" ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {filteredProducts.map(product => (
                      <button
                        key={product.id}
                        onClick={() => addToCart(product)}
                        className="p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors text-left relative"
                      >
                        {product.onSale && (
                          <Badge className="absolute top-2 right-2 bg-red-500">
                            <Tag className="h-3 w-3 mr-1" />
                            {t('pos.sale', 'Sale')}
                          </Badge>
                        )}
                        {product.byWeight && (
                          <Badge variant="secondary" className="absolute top-2 right-2">
                            <Scale className="h-3 w-3 mr-1" />
                            {t('pos.byWeight', 'By Weight')}
                          </Badge>
                        )}
                        <p className="font-medium truncate">{product.name}</p>
                        {product.brand && (
                          <p className="text-xs text-muted-foreground">{product.brand}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          {product.onSale && product.salePrice ? (
                            <>
                              <p className="text-sm text-primary font-semibold">${product.salePrice.toFixed(2)}</p>
                              <p className="text-xs text-muted-foreground line-through">${product.price.toFixed(2)}</p>
                            </>
                          ) : product.byWeight ? (
                            <p className="text-sm text-primary font-semibold">${product.pricePerUnit?.toFixed(2)}/{product.unit}</p>
                          ) : (
                            <p className="text-sm text-primary font-semibold">${product.price.toFixed(2)}</p>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{t('pos.sku', 'SKU')}: {product.sku}</p>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredProducts.map(product => (
                      <button
                        key={product.id}
                        onClick={() => addToCart(product)}
                        className="w-full p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors flex items-center justify-between"
                      >
                        <div className="text-left">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{product.name}</p>
                            {product.onSale && <Badge className="bg-red-500 text-xs">{t('pos.sale', 'Sale')}</Badge>}
                            {product.byWeight && <Badge variant="secondary" className="text-xs">{t('pos.byWeight', 'By Weight')}</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {product.brand && `${product.brand} • `}{t('pos.sku', 'SKU')}: {product.sku}
                          </p>
                        </div>
                        <div className="text-right">
                          {product.onSale && product.salePrice ? (
                            <div>
                              <p className="font-semibold text-primary">${product.salePrice.toFixed(2)}</p>
                              <p className="text-xs line-through text-muted-foreground">${product.price.toFixed(2)}</p>
                            </div>
                          ) : product.byWeight ? (
                            <p className="font-semibold text-primary">${product.pricePerUnit?.toFixed(2)}/{product.unit}</p>
                          ) : (
                            <p className="font-semibold text-primary">${product.price.toFixed(2)}</p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <Card className="flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                {t('pos.cart', 'Cart')}
                {cart.length > 0 && (
                  <Badge variant="secondary">{cart.reduce((sum, i) => sum + i.quantity, 0)}</Badge>
                )}
              </CardTitle>
              {cart.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearCart}>
                  {t('pos.clear', 'Clear')}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                  <ShoppingCart className="h-12 w-12 mb-2" />
                  <p>{t('pos.cartIsEmptyLabel', 'Cart is empty')}</p>
                  <p className="text-sm">{t('pos.scanOrSelectProducts', 'Scan or select products')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(item => (
                    <div key={item.id} className="flex items-center gap-2 p-2 border rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{item.name}</p>
                        {item.isWeighted ? (
                          <p className="text-xs text-muted-foreground">
                            {item.weight} {item.unit} @ ${item.unitPrice?.toFixed(2)}/{item.unit}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">${item.price.toFixed(2)} {t('pos.each', 'each')}</p>
                        )}
                      </div>
                      {!item.isWeighted && (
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
                        </div>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => removeFromCart(item.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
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
                <span>{t('pos.subtotal', 'Subtotal')}</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>{t('pos.tax', 'Tax')} ({(taxRateValue * 100).toFixed(1)}%)</span>
                <span>${tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm pt-1 border-t border-dashed">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">{t('pos.transactionFee', 'Transaction Fee')} ({transactionFeeRate})</span>
                  <span className="text-xs text-muted-foreground">{t('pos.paidByBusinessInPerson', 'Paid by business (in-person)')}</span>
                </div>
                <span className="text-muted-foreground">${transactionFee.toFixed(2)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-bold text-lg">
                <span>{t('pos.total', 'Total')}</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
            <Button 
              className="w-full mt-4" 
              size="lg"
              disabled={cart.length === 0}
              onClick={handleCheckout}
            >
              {t('pos.checkout', 'Checkout')} ${total.toFixed(2)}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Dialog open={showWeightDialog} onOpenChange={setShowWeightDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5" />
              {t('pos.enterWeight', 'Enter Weight')}
            </DialogTitle>
            <DialogDescription>
              {selectedProduct?.name} - ${selectedProduct?.pricePerUnit?.toFixed(2)}/{selectedProduct?.unit}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('pos.weight', 'Weight')} ({selectedProduct?.unit})</Label>
              <Input
                type="number"
                step="0.01"
                value={weightValue}
                onChange={(e) => setWeightValue(e.target.value)}
                placeholder="0.00"
              />
            </div>
            {weightValue && parseFloat(weightValue) > 0 && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm">
                  {t('pos.total', 'Total')}: <span className="font-bold">${(parseFloat(weightValue) * (selectedProduct?.pricePerUnit || 0)).toFixed(2)}</span>
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWeightDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button onClick={addWeightedItem}>
              {t('pos.addToCart', 'Add to Cart')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.payment', 'Payment')}</DialogTitle>
            <DialogDescription>{t('pos.total', 'Total')}: ${total.toFixed(2)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('pos.customerNameOptional', 'Customer Name (optional)')}</Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t('pos.namePlaceholder', 'Name')}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.phoneOptional', 'Phone (optional)')}</Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t('pos.phonePlaceholder', 'Phone')}
                />
              </div>
            </div>
          </div>
          <div className="space-y-4 py-3 border-b">
            <Label>{t('pos.promoCode', 'Promo Code')}</Label>
            <div className="flex gap-2">
              <Input 
                placeholder={t('pos.enterPromoCode', 'Enter code')} 
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
              />
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleApplyPromo}
                disabled={isValidatingPromo}
              >
                {isValidatingPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : t('pos.apply', 'Apply')}
              </Button>
            </div>
          </div>

          <Tabs value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="cash" className="flex items-center gap-2">
                <Banknote className="h-4 w-4" />
                {t('pos.cash', 'Cash')}
              </TabsTrigger>
              <TabsTrigger value="card" className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                {t('pos.card', 'Card')}
              </TabsTrigger>
              <TabsTrigger value="wallet" className="flex items-center gap-2">
                <Wallet className="h-4 w-4" />
                {t('pos.wallet', 'Wallet')}
              </TabsTrigger>
              <TabsTrigger value="bank" className="flex items-center gap-2">
                <QrCode className="h-4 w-4" />
                {t('pos.localBank', 'Local Bank')}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="cash" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>{t('pos.amountReceived', 'Amount Received')}</Label>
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
                    {t('pos.change', 'Change')}: ${change.toFixed(2)}
                  </p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="card" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('pos.cardPaymentViaCardTerminal', 'Card payment via card terminal')}
              </p>
            </TabsContent>
            <TabsContent value="wallet" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('pos.inWalletPayment', 'InWallet payment')}
              </p>
            </TabsContent>
            <TabsContent value="bank" className="mt-4">
              <div className="flex flex-col items-center justify-center p-6 bg-muted/30 rounded-lg border-2 border-dashed">
                <div className="w-48 h-48 bg-white p-2 rounded-lg shadow-sm flex items-center justify-center">
                  <QRCodeSVG 
                    value={`bank-pay|${business?.name}|${total.toFixed(2)}|${Date.now()}`}
                    size={180}
                    level="H"
                    includeMargin={true}
                  />
                </div>
                <p className="mt-3 text-sm text-muted-foreground text-center">
                  {t('pos.scanForLocalBankPayment', 'Scan to pay by Local Bank')}
                </p>
                <p className="font-semibold text-lg mt-1">${total.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground font-mono mt-1">
                  REF: {business?.name?.substring(0,3).toUpperCase()}-{Date.now().toString().slice(-6)}
                </p>
              </div>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCheckout(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={processPayment}
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending ? t('pos.processing', 'Processing...') : `${t('pos.pay', 'Pay')} $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              {t('pos.saleComplete', 'Sale Complete')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">{t('pos.receipt', 'Receipt')}</p>
              </div>
              {lastOrder && (
                <>
                  <p className="text-sm">{t('pos.order', 'Order')} #{lastOrder.id}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>{t('pos.total', 'Total')}</span>
                    <span>${lastOrder.totalAmount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('pos.paidVia', 'Paid via')} {paymentMethod}
                  </p>
                </>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => window.print()} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              {t('pos.print', 'Print')}
            </Button>
            <Button onClick={() => setShowReceipt(false)}>
              {t('pos.newSale', 'New Sale')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
