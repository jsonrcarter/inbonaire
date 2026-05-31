import * as React from "react";
import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { usePosCustomerDisplaySender } from "@/hooks/use-pos-customer-display";
import { usePosOffline } from "@/hooks/use-pos-offline";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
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
  Loader2,
  RotateCcw,
  ShieldAlert,
  Lock,
  AlertTriangle,
  UserCheck,
  XCircle,
  WifiOff,
  Wifi,
  KeyRound,
  ClipboardList,
  Monitor,
  DoorOpen,
  Menu,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { QRCodeSVG } from "qrcode.react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { TRANSACTION_FEES, formatCurrency } from "@shared/pricing";
import { printFormattedReceipt, openCashDrawer } from "@/lib/pos-hardware";
import { useCashDrawer } from "@/hooks/use-cash-drawer";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  ageRestricted?: boolean;
  minimumAge?: number;
  inventoryItemId?: number;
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
  ageVerified?: boolean;
  inventoryItemId?: number;
}

type PosRole = 'CASHIER' | 'SUPERVISOR' | 'MANAGER' | 'OWNER';

const POS_ROLE_LABELS: Record<PosRole, string> = {
  CASHIER: 'Cashier',
  SUPERVISOR: 'Shift Manager',
  MANAGER: 'Full Access',
  OWNER: 'Full Access',
};

const POS_PERMISSIONS: Record<PosRole, { canVoid: boolean; canDiscount: boolean; canReturn: boolean; canViewReports: boolean; canOverridePrice: boolean; canViewShiftSummary: boolean; canManageInventory: boolean; canManageStaff: boolean; canApplyPromo: boolean }> = {
  CASHIER: { canVoid: false, canDiscount: false, canReturn: false, canViewReports: false, canOverridePrice: false, canViewShiftSummary: false, canManageInventory: false, canManageStaff: false, canApplyPromo: true },
  SUPERVISOR: { canVoid: true, canDiscount: true, canReturn: true, canViewReports: false, canOverridePrice: false, canViewShiftSummary: true, canManageInventory: false, canManageStaff: false, canApplyPromo: true },
  MANAGER: { canVoid: true, canDiscount: true, canReturn: true, canViewReports: true, canOverridePrice: true, canViewShiftSummary: true, canManageInventory: true, canManageStaff: true, canApplyPromo: true },
  OWNER: { canVoid: true, canDiscount: true, canReturn: true, canViewReports: true, canOverridePrice: true, canViewShiftSummary: true, canManageInventory: true, canManageStaff: true, canApplyPromo: true },
};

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
  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [lastReceiptData, setLastReceiptData] = useState<any>(null);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [showWeightDialog, setShowWeightDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<RetailProduct | null>(null);
  const [weightValue, setWeightValue] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  const [posMode, setPosMode] = useState<"sell" | "return">("sell");
  const [returnOrderSearch, setReturnOrderSearch] = useState("");
  const [returnOrder, setReturnOrder] = useState<any>(null);
  const [returnItems, setReturnItems] = useState<Record<number, { selected: boolean; quantity: number; isDamaged: boolean }>>({});
  const [returnReason, setReturnReason] = useState("");
  const [returnReasonCode, setReturnReasonCode] = useState<"DEFECTIVE" | "WRONG_ITEM" | "CHANGED_MIND" | "OTHER">("OTHER");
  const [returnNotes, setReturnNotes] = useState("");
  const [returnResolutionType, setReturnResolutionType] = useState<"WALLET" | "STORE_CREDIT" | "EXCHANGE">("WALLET");
  const [returnExchangeItemId, setReturnExchangeItemId] = useState<number | null>(null);
  const [returnRefundMethod, setReturnRefundMethod] = useState<"wallet">("wallet");
  const [restockReturnItems, setRestockReturnItems] = useState(true);
  const [showReturnConfirm, setShowReturnConfirm] = useState(false);
  const [showReturnReceipt, setShowReturnReceipt] = useState(false);
  const [lastReturn, setLastReturn] = useState<any>(null);

  const [showAgeVerification, setShowAgeVerification] = useState(false);
  const [ageVerificationProduct, setAgeVerificationProduct] = useState<RetailProduct | null>(null);

  const [showManagerOverride, setShowManagerOverride] = useState(false);
  const [managerPin, setManagerPin] = useState("");
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [overrideError, setOverrideError] = useState("");
  const [lastVerifiedPin, setLastVerifiedPin] = useState("");

  const [checkoutView, setCheckoutView] = useState<"cart" | "payment" | "receipt">("cart");
  const [showShiftSummary, setShowShiftSummary] = useState(false);
  const [shiftOpenedAt, setShiftOpenedAt] = React.useState<string>(() => {
    return sessionStorage.getItem('pos-shift-start') || new Date().toISOString();
  });
  const [currentShiftId, setCurrentShiftId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!business?.id) return;
    apiRequest("GET", `/api/business/${business.id}/shifts/current`)
      .then(r => r.ok ? r.json() : null)
      .then(shift => {
        if (shift?.id) {
          setCurrentShiftId(shift.id);
          const openedAt = shift.openedAt || new Date().toISOString();
          setShiftOpenedAt(openedAt);
          sessionStorage.setItem('pos-shift-start', openedAt);
        } else {
          apiRequest("POST", `/api/business/${business.id}/shifts/open`, {})
            .then(r => r.ok ? r.json() : null)
            .then(newShift => {
              if (newShift?.id) {
                setCurrentShiftId(newShift.id);
                const openedAt = newShift.openedAt || new Date().toISOString();
                setShiftOpenedAt(openedAt);
                sessionStorage.setItem('pos-shift-start', openedAt);
              }
            }).catch(() => {});
        }
      }).catch(() => {});
  }, [business?.id]);

  const confirmCloseShift = async () => {
    try {
      await apiRequest("POST", `/api/business/${business?.id}/shifts/close`, { shiftId: currentShiftId });
    } catch {}
    const newShiftRes = await apiRequest("POST", `/api/business/${business?.id}/shifts/open`, {}).catch(() => null);
    const newShift = newShiftRes?.ok ? await newShiftRes.json() : null;
    const now = newShift?.openedAt || new Date().toISOString();
    setCurrentShiftId(newShift?.id || null);
    setShiftOpenedAt(now);
    sessionStorage.setItem('pos-shift-start', now);
    setShowShiftSummary(false);
    toast({ title: "Shift closed", description: "A new shift has been started." });
  };
  const [showPromoInput, setShowPromoInput] = useState(false);

  const {
    isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder,
    cacheProducts, cachedProducts, productCacheReady,
    pendingCount, failedCount, failedTransactions,
    syncProgress, dismissFailedTransaction, retryFailedTransaction,
  } = usePosOffline(business?.id, 'retail');

  const cashDrawer = useCashDrawer();
  const [showSyncStatus, setShowSyncStatus] = useState(false);

  const { data: posRoleData } = useQuery<{ posRole: PosRole; isOwner: boolean }>({
    queryKey: ['/api/business', business?.id, 'my-pos-role'],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/business/${business?.id}/my-pos-role`);
      if (!res.ok) return { posRole: 'CASHIER' as PosRole, isOwner: false };
      return res.json();
    },
    enabled: !!business?.id,
  });

  const currentRole: PosRole = posRoleData?.posRole || 'CASHIER';
  const permissions = POS_PERMISSIONS[currentRole];

  const requirePermission = useCallback((action: keyof typeof permissions, callback: () => void) => {
    if (permissions[action]) {
      callback();
    } else {
      setPendingAction(() => callback);
      setManagerPin("");
      setOverrideError("");
      setShowManagerOverride(true);
    }
  }, [permissions]);

  const handleManagerOverride = async () => {
    if (!managerPin || managerPin.length < 4) {
      setOverrideError("PIN must be at least 4 digits");
      return;
    }
    try {
      const res = await apiRequest("POST", `/api/business/${business?.id}/verify-manager-pin`, { pin: managerPin });
      if (res.ok) {
        const data = await res.json();
        if (data.valid) {
          setLastVerifiedPin(managerPin);
          setShowManagerOverride(false);
          setManagerPin("");
          toast({ title: `Override authorized`, description: `Role: ${data.role} · ${data.authorizedBy === 'employee_pin' ? 'Employee PIN' : 'Business PIN'} · ${new Date(data.authorizedAt).toLocaleTimeString()}` });
          if (pendingAction) {
            pendingAction();
            setPendingAction(null);
          }
        } else {
          setOverrideError("Invalid manager PIN");
        }
      } else {
        setOverrideError("Invalid manager PIN");
      }
    } catch {
      setOverrideError("Invalid manager PIN");
    }
  };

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
    } catch {
      toast({ title: t('pos.promoError', 'Error'), variant: "destructive" });
    } finally {
      setIsValidatingPromo(false);
    }
  };

  useEffect(() => {
    if (!showWeightDialog && checkoutView === "cart" && !showAgeVerification && posMode === 'sell') {
      barcodeInputRef.current?.focus();
    }
  }, [cart.length, showWeightDialog, checkoutView, showAgeVerification, posMode]);

  const { data: fetchedProducts = [] } = useQuery<RetailProduct[]>({
    queryKey: ['/api/business/products', business?.id],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/business/${business?.id}/products`);
      if (!res.ok) return [];
      const data = await res.json();
      const items = Array.isArray(data) ? data : [];
      return items.map((p: any) => ({
        ...p,
        stock: Number(p.stock ?? p.stockQuantity ?? 0),
        price: Number(p.price) || 0,
        salePrice: p.salePrice != null ? Number(p.salePrice) : undefined,
        sku: p.sku || '',
        ageRestricted: p.isAgeRestricted || p.ageRestricted || false,
        minimumAge: p.minimumAge || 18,
      }));
    },
    enabled: !!business?.id
  });

  useEffect(() => {
    if (fetchedProducts.length > 0 && isOnline) {
      cacheProducts(fetchedProducts);
    }
  }, [fetchedProducts, isOnline, cacheProducts]);

  const products: RetailProduct[] = useMemo(() => {
    if (isOnline && fetchedProducts.length > 0) return fetchedProducts;
    if (cachedProducts.length > 0) {
      return cachedProducts.map(cp => ({
        id: cp.id || '',
        name: cp.name || '',
        price: Number(cp.price) || 0,
        category: cp.category || '',
        description: cp.description,
        barcode: cp.barcode,
        sku: cp.sku || '',
        stock: Number(cp.stock) || 0,
        imageUrl: cp.imageUrl,
        brand: cp.brand,
        weight: cp.weight,
        onSale: !!cp.onSale,
        salePrice: cp.salePrice ? Number(cp.salePrice) : undefined,
        byWeight: !!cp.byWeight,
        unit: cp.unit,
        pricePerUnit: cp.pricePerUnit ? Number(cp.pricePerUnit) : undefined,
        scannable: cp.scannable,
        ageRestricted: !!cp.ageRestricted,
        minimumAge: cp.minimumAge ? Number(cp.minimumAge) : undefined,
        inventoryItemId: cp.inventoryItemId ? Number(cp.inventoryItemId) : undefined,
      }));
    }
    return fetchedProducts;
  }, [isOnline, fetchedProducts, cachedProducts]);

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: async (response) => {
      const order = await response.json();
      setLastReceiptData({
        items: cart.map(item => ({
          name: item.name, quantity: item.quantity, price: item.price,
          isWeighted: item.isWeighted, weight: item.weight, unit: item.unit, unitPrice: item.unitPrice,
        })),
        subtotal, tax, taxRate: taxRateValue, discount: discountAmount > 0 ? discountAmount : undefined,
        total, paymentMethod,
        amountReceived: paymentMethod === 'cash' ? parseFloat(amountReceived) : undefined,
        change: paymentMethod === 'cash' ? change : undefined,
        customerName: customerName || undefined,
      });
      setLastOrder(order);
      setShowCheckout(false);
      setCheckoutView("receipt");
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

  const processReturnMutation = useMutation({
    mutationFn: async (returnData: any) => {
      return apiRequest("POST", `/api/business/${business?.id}/pos-returns`, returnData);
    },
    onSuccess: async (response) => {
      const result = await response.json();
      setLastReturn(result);
      setShowReturnConfirm(false);
      setShowReturnReceipt(true);
      setReturnOrder(null);
      setReturnItems({});
      setReturnReason("");
      setReturnReasonCode("OTHER");
      setReturnNotes("");
      setReturnResolutionType("WALLET");
      setReturnExchangeItemId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/business', business?.id, 'pos-returns'] });
      toast({ title: "Return processed successfully" });
    },
    onError: () => {
      toast({ title: "Failed to process return", variant: "destructive" });
    }
  });

  const allCategories = useMemo(() => {
    const categories = new Set<string>();
    categories.add("all");
    products.forEach(product => {
      if (product.category) categories.add(product.category);
    });
    const getCategoryIcon = (catId: string) => {
      const iconMap: Record<string, string> = {
        "all": "📦", "beverages": "🥤", "snacks": "🍿", "bakery": "🍞",
        "dairy": "🥛", "household": "🧽", "electronics": "📱", "pharmacy": "💊",
        "fruits": "🍎", "vegetables": "🥕", "bulk": "⚖️"
      };
      return iconMap[catId] || "🏷️";
    };
    return Array.from(categories).map(catId => ({
      id: catId,
      name: catId === "all" ? "All Products" : catId.charAt(0).toUpperCase() + catId.slice(1).replace(/-/g, ' '),
      icon: getCategoryIcon(catId)
    }));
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
      const product = products.find(p =>
        p.barcode === barcodeInput ||
        p.sku.toLowerCase() === barcodeInput.toLowerCase()
      );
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

  const handlePrintReceipt = () => {
    if (!lastOrder || !lastReceiptData) {
      window.print();
      return;
    }
    printFormattedReceipt({
      businessName: business?.name || 'Business',
      orderId: lastOrder.id || lastOrder.offlineId,
      items: lastReceiptData.items,
      subtotal: lastReceiptData.subtotal,
      tax: lastReceiptData.tax,
      taxRate: lastReceiptData.taxRate,
      taxLabel: business?.taxLabel || undefined,
      discount: lastReceiptData.discount,
      total: parseFloat(lastOrder.totalAmount) || lastReceiptData.total,
      paymentMethod: lastReceiptData.paymentMethod,
      amountReceived: lastReceiptData.amountReceived,
      change: lastReceiptData.change,
      customerName: lastReceiptData.customerName,
      logoUrl: business?.logoUrl || undefined,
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

  const addToCart = (product: RetailProduct) => {
    if (product.ageRestricted) {
      setAgeVerificationProduct(product);
      setShowAgeVerification(true);
      return;
    }
    addToCartConfirmed(product);
  };

  const addToCartConfirmed = (product: RetailProduct) => {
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
        id: product.id, name: product.name, price, quantity: 1, sku: product.sku,
        barcode: product.barcode, brand: product.brand, imageUrl: product.imageUrl,
        salePrice: product.salePrice, ageVerified: product.ageRestricted || false,
        inventoryItemId: product.inventoryItemId ? Number(product.inventoryItemId) : undefined,
      }];
    });
  };

  const handleAgeVerificationConfirm = () => {
    if (ageVerificationProduct) {
      addToCartConfirmed(ageVerificationProduct);
    }
    setShowAgeVerification(false);
    setAgeVerificationProduct(null);
  };

  const addWeightedItem = () => {
    if (!selectedProduct || !weightValue || parseFloat(weightValue) <= 0) {
      toast({ title: t('pos.enterValidWeight', 'Please enter a valid weight'), variant: "destructive" });
      return;
    }
    const weight = parseFloat(weightValue);
    const totalPrice = weight * (selectedProduct.pricePerUnit || selectedProduct.price);
    setCart(prev => [...prev, {
      id: `${selectedProduct.id}_w_${Date.now()}`, name: selectedProduct.name, price: totalPrice, quantity: 1,
      sku: selectedProduct.sku, isWeighted: true, weight,
      unitPrice: selectedProduct.pricePerUnit || selectedProduct.price, unit: selectedProduct.unit,
      ageVerified: selectedProduct.ageRestricted || false,
      inventoryItemId: selectedProduct.inventoryItemId ? Number(selectedProduct.inventoryItemId) : undefined,
    }]);
    setShowWeightDialog(false);
    setSelectedProduct(null);
    setWeightValue("");
    toast({ title: `${t('pos.added', 'Added')} ${weight} ${selectedProduct.unit} ${t('pos.of', 'of')} ${selectedProduct.name}` });
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === itemId && !item.isWeighted) {
        const newQty = item.quantity + delta;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  const clearCart = () => setCart([]);

  const { broadcast: broadcastCustomerDisplay, openCustomerDisplay } = usePosCustomerDisplaySender(business?.id);

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const taxRateValue = (business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0;
  const tax = subtotal * taxRateValue;
  const baseTotal = subtotal - discountAmount + tax;
  const inPersonFeePercent = TRANSACTION_FEES.IN_PERSON.percentageFee;
  const inPersonFeeFixed = TRANSACTION_FEES.IN_PERSON.fixedFee;
  const transactionFee = Math.round(((baseTotal * inPersonFeePercent / 100) + inPersonFeeFixed) * 100) / 100;
  const transactionFeeRate = `${inPersonFeePercent}% + $${inPersonFeeFixed.toFixed(2)}`;
  const total = baseTotal;
  const change = parseFloat(amountReceived) - total;

  useEffect(() => {
    if (!business?.id) return;
    broadcastCustomerDisplay({
      businessId: business.id,
      businessName: business.name || "",
      businessLogo: business.logoUrl,
      items: cart.map(item => ({ id: item.id, name: item.name, price: item.price, quantity: item.quantity })),
      subtotal, tax, taxRate: taxRateValue, discount: discountAmount, tip: 0, total,
      status: checkoutView === "receipt" ? "completed" : cart.length > 0 ? "active" : "idle",
      lastUpdated: Date.now(),
    });
  }, [cart, subtotal, tax, total, checkoutView, business, broadcastCustomerDisplay, taxRateValue, discountAmount]);

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast({ title: t('pos.cartIsEmpty', 'Cart is empty'), variant: "destructive" });
      return;
    }
    const hasUnverifiedRestricted = cart.some(item => {
      const prod = products.find(p => p.id === item.id);
      return prod?.ageRestricted && !item.ageVerified;
    });
    if (hasUnverifiedRestricted) {
      toast({ title: "Age verification required for restricted items", variant: "destructive" });
      return;
    }
    if (!isOnline) {
      setPaymentMethod("cash");
    }
    setShowCheckout(true);
    setCheckoutView("payment");
  };

  const processPayment = () => {
    if (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      toast({ title: t('pos.insufficientPayment', 'Insufficient payment amount'), variant: "destructive" });
      return;
    }
    const orderData = {
      businessId: business.id, customerId: selectedCustomer?.id || null,
      items: cart.map(item => ({
        itemId: item.isWeighted ? item.id.split('_w_')[0] : item.id,
        name: item.name, price: item.price.toString(), quantity: item.quantity,
        sku: item.sku, isWeighted: item.isWeighted, weight: item.weight, unit: item.unit,
        inventoryItemId: item.inventoryItemId || null,
        ageVerified: item.ageVerified || false,
      })),
      subtotal: subtotal.toFixed(2), tax: tax.toFixed(2), totalAmount: total.toFixed(2),
      paymentMethod: !isOnline ? 'cash' : paymentMethod, orderType: 'RETAIL_POS',
      customerName: customerName || null, customerPhone: customerPhone || null, status: 'COMPLETED',
      locationId: business?.locationId || null
    };
    if (!isOnline) {
      const { offlineOrder } = queueOfflineOrder(orderData);
      setLastReceiptData({
        items: cart.map(item => ({
          name: item.name, quantity: item.quantity, price: item.price,
          isWeighted: item.isWeighted, weight: item.weight, unit: item.unit, unitPrice: item.unitPrice,
        })),
        subtotal, tax, taxRate: taxRateValue, discount: discountAmount > 0 ? discountAmount : undefined,
        total, paymentMethod: 'cash',
        amountReceived: parseFloat(amountReceived) || undefined,
        change: change > 0 ? change : undefined,
        customerName: customerName || undefined,
      });
      setLastOrder(offlineOrder);
      setShowCheckout(false);
      setCheckoutView("receipt");
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      setCustomerPhone("");
      return;
    }
    createOrderMutation.mutate(orderData);
  };

  const searchReturnOrder = async () => {
    if (!returnOrderSearch.trim()) return;
    try {
      const res = await apiRequest("GET", `/api/business/${business?.id}/pos-returns/lookup?q=${encodeURIComponent(returnOrderSearch)}`);
      if (res.ok) {
        const orders = await res.json();
        if (Array.isArray(orders) && orders.length > 0) {
          const found = orders[0];
          setReturnOrder(found);
          const items: Record<number, { selected: boolean; quantity: number; isDamaged: boolean }> = {};
          const orderItems = Array.isArray(found.items) ? found.items : [];
          orderItems.forEach((_: any, idx: number) => {
            items[idx] = { selected: false, quantity: 1, isDamaged: false };
          });
          setReturnItems(items);
        } else {
          toast({ title: "Order not found", variant: "destructive" });
        }
      } else {
        toast({ title: "Failed to search orders", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error searching orders", variant: "destructive" });
    }
  };

  const calculateReturnTotal = () => {
    if (!returnOrder) return 0;
    const orderItems = Array.isArray(returnOrder.items) ? returnOrder.items : [];
    return Object.entries(returnItems).reduce((sum, [idx, item]) => {
      if (!item.selected) return sum;
      const orderItem = orderItems[parseInt(idx)];
      if (!orderItem) return sum;
      const price = parseFloat(orderItem.price || '0');
      return sum + (price * item.quantity);
    }, 0);
  };

  const processReturn = () => {
    const returnTotal = calculateReturnTotal();
    if (returnTotal <= 0) {
      toast({ title: "Select items to return", variant: "destructive" });
      return;
    }
    setShowReturnConfirm(true);
  };

  const confirmReturn = () => {
    if (!returnOrder) return;
    const orderItems = Array.isArray(returnOrder.items) ? returnOrder.items : [];
    const selectedItems = Object.entries(returnItems)
      .filter(([_, item]) => item.selected)
      .map(([idx, item]) => {
        const orderItem = orderItems[parseInt(idx)];
        return {
          name: orderItem.name, price: orderItem.price, quantity: item.quantity,
          itemId: orderItem.itemId, inventoryItemId: orderItem.inventoryItemId || null,
          isDamaged: item.isDamaged,
        };
      });
    const hasDamagedItem = selectedItems.some(i => i.isDamaged);
    const overridePin = !permissions.canReturn ? lastVerifiedPin : undefined;
    setLastVerifiedPin("");
    processReturnMutation.mutate({
      originalOrderId: returnOrder.id,
      items: selectedItems,
      reason: returnNotes || undefined,
      reasonCode: returnReasonCode,
      resolutionType: returnResolutionType,
      exchangeItemId: returnResolutionType === 'EXCHANGE' ? returnExchangeItemId : undefined,
      refundAmount: calculateReturnTotal().toFixed(2),
      refundMethod: returnResolutionType === 'WALLET' ? 'wallet' : returnResolutionType === 'STORE_CREDIT' ? 'store_credit' : 'exchange',
      restockItems: restockReturnItems && !hasDamagedItem,
      isDamaged: hasDamagedItem,
      managerOverridePin: overridePin,
    });
  };

  const roleBadgeColor: Record<PosRole, string> = {
    CASHIER: 'bg-blue-100 text-blue-800',
    SUPERVISOR: 'bg-purple-100 text-purple-800',
    MANAGER: 'bg-orange-100 text-orange-800',
    OWNER: 'bg-green-100 text-green-800',
  };

  const { data: shiftSummaryData } = useQuery<{ totalSales: number; totalOrders: number; totalReturns: number; totalRefunds: number; paymentBreakdown: { method: string; count: number; amount: number }[] }>({
    queryKey: ['/api/business', business?.id, 'shift-summary', currentShiftId ?? shiftOpenedAt],
    queryFn: async () => {
      const params = currentShiftId
        ? `shiftId=${currentShiftId}`
        : `startTime=${encodeURIComponent(shiftOpenedAt)}`;
      const res = await apiRequest("GET", `/api/business/${business?.id}/shift-summary?${params}`);
      if (!res.ok) return { totalSales: 0, totalOrders: 0, totalReturns: 0, totalRefunds: 0, paymentBreakdown: [] };
      return res.json();
    },
    enabled: !!business?.id && showShiftSummary,
  });

  return (
    <div className="flex flex-col gap-4">
      <CustomerProfileLookup
        onCustomerSelect={(customer) => {
          setSelectedCustomer(customer);
          if (customer.fullName) setCustomerName(customer.fullName);
          if (customer.phone) setCustomerPhone(customer.phone);
        }}
        selectedCustomer={selectedCustomer}
        onClear={() => setSelectedCustomer(null)}
        compact
        placeholder="Enter customer's Inbonaire ID# for faster checkout"
      />
      <div className="flex items-center gap-3 px-1">
        {!isOnline ? (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-100 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 rounded-md">
            <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span className="text-xs font-medium text-amber-800 dark:text-amber-200">Offline</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md">
            <Wifi className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
            <span className="text-xs font-medium text-green-700 dark:text-green-300">Online</span>
          </div>
        )}
        {cashDrawer.connecting ? (
          <div className="flex items-center gap-1.5 px-2 py-1 border border-dashed rounded-md text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span className="text-xs">Drawer…</span>
          </div>
        ) : cashDrawer.connected ? (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md">
            <span className="h-2 w-2 rounded-full bg-green-500 inline-block" />
            <span className="text-xs font-medium text-green-700 dark:text-green-300">Drawer</span>
          </div>
        ) : (
          <button
            onClick={cashDrawer.reconnect}
            className="flex items-center gap-1.5 px-2 py-1 border border-dashed rounded-md text-xs text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
          >
            <span className="h-2 w-2 rounded-full bg-gray-400 inline-block" />
            Reconnect drawer
          </button>
        )}
        {offlineQueue.length > 0 && (
          <Badge
            variant={failedCount > 0 ? "destructive" : "secondary"}
            className="flex items-center gap-1 cursor-pointer text-xs"
            onClick={() => setShowSyncStatus(true)}
          >
            {syncingOffline ? (
              <><Loader2 className="h-3 w-3 animate-spin" /> {syncProgress.synced}/{syncProgress.total}</>
            ) : failedCount > 0 ? (
              <><AlertTriangle className="h-3 w-3" /> {failedCount} failed</>
            ) : (
              `${pendingCount} queued`
            )}
          </Badge>
        )}
        {posMode === "sell" && (
          <div className="flex-1 relative">
            <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              ref={barcodeInputRef}
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={handleBarcodeScan}
              placeholder={t('pos.scanBarcode', 'Scan barcode or enter manually...')}
              className="pl-10 text-lg h-10"
              autoFocus
            />
          </div>
        )}
        <span className="text-xs text-muted-foreground">{POS_ROLE_LABELS[currentRole]}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="h-10 w-10 shrink-0">
              <Menu className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => {
              if (posMode === "sell") {
                requirePermission('canReturn', () => setPosMode("return"));
              } else {
                setPosMode("sell");
              }
            }}>
              {posMode === "sell" ? (
                <><RotateCcw className="h-4 w-4 mr-2" /> {t('pos.switchToReturns', 'Returns Mode')}</>
              ) : (
                <><ShoppingCart className="h-4 w-4 mr-2" /> {t('pos.switchToSell', 'Sell Mode')}</>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {permissions.canViewShiftSummary && (
              <DropdownMenuItem onClick={() => setShowShiftSummary(true)}>
                <ClipboardList className="h-4 w-4 mr-2" />
                {t('pos.shiftSummary', 'Shift Summary')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={openCustomerDisplay}>
              <Monitor className="h-4 w-4 mr-2" />
              {t('pos.customerDisplay', 'Customer Display')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleOpenCashDrawer}>
              <DoorOpen className="h-4 w-4 mr-2" />
              {t('pos.openDrawer', 'Open Drawer')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => barcodeInputRef.current?.focus()}>
              <Barcode className="h-4 w-4 mr-2" />
              {t('pos.focusScanner', 'Focus Scanner')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")}>
              {viewMode === "grid" ? (
                <><List className="h-4 w-4 mr-2" /> {t('pos.listView', 'List View')}</>
              ) : (
                <><Grid3X3 className="h-4 w-4 mr-2" /> {t('pos.gridView', 'Grid View')}</>
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {posMode === "sell" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:h-[calc(100vh-300px-var(--bottom-nav-height))] lg:min-h-[500px]">
          <div className="lg:col-span-2 flex flex-col">
            <Card className="flex-1 flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{t('pos.products', 'Products')}</CardTitle>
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
                  {!isOnline && !productCacheReady ? (
                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                      <Loader2 className="h-8 w-8 animate-spin mb-2" />
                      <p>Loading cached products...</p>
                    </div>
                  ) : !isOnline && productCacheReady && products.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                      <WifiOff className="h-8 w-8 mb-2" />
                      <p>No cached products available</p>
                      <p className="text-xs">Products are cached when you first load the POS while online</p>
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="flex items-center justify-center h-40">
                      <p className="text-muted-foreground">{t('pos.noProductsFound', 'No products found')}</p>
                    </div>
                  ) : viewMode === "grid" ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {filteredProducts.map(product => (
                        <button
                          key={product.id}
                          onClick={() => addToCart(product)}
                          className="p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors text-left"
                        >
                          {product.imageUrl && (
                            <div className="aspect-square mb-2 rounded-md overflow-hidden bg-muted">
                              <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                            </div>
                          )}
                          <p className="font-medium truncate text-sm">{product.name}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            {product.onSale && product.salePrice ? (
                              <>
                                <span className="text-sm text-primary font-semibold">${product.salePrice.toFixed(2)}</span>
                                <span className="text-xs text-muted-foreground line-through">${product.price.toFixed(2)}</span>
                              </>
                            ) : product.byWeight ? (
                              <span className="text-sm text-primary font-semibold flex items-center gap-1">
                                <Scale className="h-3 w-3" />
                                ${product.pricePerUnit?.toFixed(2)}/{product.unit}
                              </span>
                            ) : (
                              <span className="text-sm text-primary font-semibold">${product.price.toFixed(2)}</span>
                            )}
                          </div>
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
                          <div className="text-left flex items-center gap-3">
                            {product.imageUrl && (
                              <img src={product.imageUrl} alt={product.name} className="w-10 h-10 rounded object-cover shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-medium">{product.name}</p>
                                {product.byWeight && <Scale className="h-3.5 w-3.5 text-muted-foreground" />}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {product.brand && `${product.brand} • `}{t('pos.sku', 'SKU')}: {product.sku}
                              </p>
                            </div>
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

          <Card className="flex flex-col pb-nav-safe lg:pb-0">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                {checkoutView === "cart" ? (
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShoppingCart className="h-4 w-4" />
                    {t('pos.cart', 'Cart')}
                    {cart.length > 0 && (
                      <span className="text-xs font-normal text-muted-foreground">({cart.reduce((sum, i) => sum + i.quantity, 0)})</span>
                    )}
                  </CardTitle>
                ) : checkoutView === "payment" ? (
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Button variant="ghost" size="icon" className="h-6 w-6 -ml-1" onClick={() => { setCheckoutView("cart"); setShowCheckout(false); }}>
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                    {t('pos.payment', 'Payment')}
                  </CardTitle>
                ) : (
                  <CardTitle className="flex items-center gap-2 text-base text-green-600">
                    <CheckCircle className="h-4 w-4" />
                    {t('pos.saleComplete', 'Sale Complete')}
                  </CardTitle>
                )}
                {checkoutView === "cart" && cart.length > 0 && (
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => requirePermission('canVoid', clearCart)}>
                    {t('pos.clear', 'Clear')}
                  </Button>
                )}
              </div>
            </CardHeader>

            {checkoutView === "receipt" ? (
              <CardContent className="flex-1 flex flex-col">
                <div className="flex-1 space-y-3">
                  <div className="p-4 border rounded-lg space-y-2 text-center">
                    <p className="font-bold">{business?.name}</p>
                    <p className="text-xs text-muted-foreground">{t('pos.receipt', 'Receipt')}</p>
                    {lastOrder && (
                      <>
                        <Separator />
                        <p className="text-sm">{t('pos.order', 'Order')} #{lastOrder.id}</p>
                        <p className="text-xs text-muted-foreground">{new Date().toLocaleString()}</p>
                        <Separator />
                        <div className="flex justify-between font-bold">
                          <span>{t('pos.total', 'Total')}</span>
                          <span>${lastOrder.totalAmount}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{t('pos.paidVia', 'Paid via')} {paymentMethod}</p>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2 pt-3 border-t mt-3">
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={handleOpenCashDrawer}>
                      <DoorOpen className="h-3.5 w-3.5 mr-1" />
                      {t('pos.openDrawer', 'Open Drawer')}
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1" onClick={handlePrintReceipt}>
                      <Printer className="h-3.5 w-3.5 mr-1" />
                      {t('pos.print', 'Print')}
                    </Button>
                  </div>
                  <Button className="w-full" onClick={() => { setCheckoutView("cart"); setShowReceipt(false); }}>
                    {t('pos.newSale', 'New Sale')}
                  </Button>
                </div>
              </CardContent>
            ) : checkoutView === "payment" ? (
              <CardContent className="flex-1 flex flex-col overflow-hidden">
                <ScrollArea className="flex-1">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">{t('pos.customerNameOptional', 'Name (optional)')}</Label>
                        <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder={t('pos.namePlaceholder', 'Name')} className="h-8 text-sm" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">{t('pos.phoneOptional', 'Phone (optional)')}</Label>
                        <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder={t('pos.phonePlaceholder', 'Phone')} className="h-8 text-sm" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{t('pos.paymentMethod', 'Payment Method')}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {([
                          { value: "cash" as const, label: t('pos.cash', 'Cash'), icon: <Banknote className="h-4 w-4" />, disabled: false },
                          { value: "card" as const, label: t('pos.card', 'Card'), icon: <CreditCard className="h-4 w-4" />, disabled: !isOnline },
                          { value: "wallet" as const, label: "inWallet", icon: <Wallet className="h-4 w-4" />, disabled: !isOnline },
                          { value: "bank" as const, label: t('pos.localBank', 'Bank Transfer'), icon: <QrCode className="h-4 w-4" />, disabled: !isOnline },
                        ]).map(method => (
                          <Button
                            key={method.value}
                            variant={paymentMethod === method.value ? "default" : "outline"}
                            size="sm"
                            className="justify-start gap-2 h-9"
                            disabled={method.disabled}
                            onClick={() => setPaymentMethod(method.value)}
                          >
                            {method.icon}
                            {method.label}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {paymentMethod === "cash" && (
                      <div className="space-y-2">
                        <Label className="text-xs">{t('pos.amountReceived', 'Amount Received')}</Label>
                        <Input type="number" step="0.01" value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} placeholder="0.00" className="h-9" />
                        {parseFloat(amountReceived) >= total && (
                          <p className="text-sm font-medium text-green-600">{t('pos.change', 'Change')}: ${change.toFixed(2)}</p>
                        )}
                      </div>
                    )}
                    {paymentMethod === "card" && (
                      <p className="text-sm text-muted-foreground text-center py-2">{t('pos.cardPaymentViaCardTerminal', 'Process via card terminal')}</p>
                    )}
                    {paymentMethod === "wallet" && (
                      <p className="text-sm text-muted-foreground text-center py-2">{t('pos.inWalletPayment', 'InWallet payment')}</p>
                    )}
                    {paymentMethod === "bank" && (
                      <div className="flex flex-col items-center p-4 bg-muted/30 rounded-lg border border-dashed">
                        <div className="w-32 h-32 bg-white p-1 rounded-lg shadow-sm flex items-center justify-center">
                          <QRCodeSVG value={`bank-pay|${business?.name}|${total.toFixed(2)}|${Date.now()}`} size={120} level="H" includeMargin={true} />
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">{t('pos.scanForLocalBankPayment', 'Scan to pay')}</p>
                        <p className="font-semibold">${total.toFixed(2)}</p>
                      </div>
                    )}

                    {!isOnline && (
                      <div className="flex items-center gap-2 p-2 bg-amber-50 dark:bg-amber-900/20 rounded border border-amber-200 dark:border-amber-800 text-xs">
                        <WifiOff className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        <span className="text-amber-800 dark:text-amber-200">Offline — cash only</span>
                      </div>
                    )}

                    <button
                      type="button"
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                      onClick={() => setShowPromoInput(!showPromoInput)}
                    >
                      <Tag className="h-3 w-3" />
                      {showPromoInput ? t('pos.hidePromo', 'Hide promo code') : t('pos.havePromoCode', 'Have a promo code?')}
                    </button>
                    {showPromoInput && (
                      <div className="flex gap-2">
                        <Input placeholder={t('pos.enterPromoCode', 'Enter code')} value={promoCode} onChange={(e) => setPromoCode(e.target.value)} className="h-8 text-sm" />
                        <Button type="button" variant="outline" size="sm" onClick={() => requirePermission('canDiscount', handleApplyPromo)} disabled={isValidatingPromo || !isOnline}>
                          {isValidatingPromo ? <Loader2 className="h-3 w-3 animate-spin" /> : t('pos.apply', 'Apply')}
                        </Button>
                      </div>
                    )}

                    <Separator />
                    <div className="space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('pos.subtotal', 'Subtotal')}</span>
                        <span>${subtotal.toFixed(2)}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-green-600">
                          <span>Discount</span>
                          <span>-${discountAmount.toFixed(2)}</span>
                        </div>
                      )}
                      {tax > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>{t('pos.tax', 'Tax')}</span>
                          <span>${tax.toFixed(2)}</span>
                        </div>
                      )}
                      <Separator />
                      <div className="flex justify-between font-bold text-lg">
                        <span>{t('pos.total', 'Total')}</span>
                        <span>${total.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </ScrollArea>
                <Button className="w-full mt-3 shrink-0" size="lg" onClick={processPayment} disabled={createOrderMutation.isPending}>
                  {createOrderMutation.isPending ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('pos.processing', 'Processing...')}</>
                  ) : (
                    `${t('pos.pay', 'Pay')} $${total.toFixed(2)}`
                  )}
                </Button>
              </CardContent>
            ) : (
              <>
                <CardContent className="flex-1 overflow-hidden">
                  <ScrollArea className="h-full">
                    {cart.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                        <ShoppingCart className="h-10 w-10 mb-2 opacity-50" />
                        <p className="text-sm">{t('pos.cartIsEmptyLabel', 'Cart is empty')}</p>
                        <p className="text-xs">{t('pos.scanOrSelectProducts', 'Scan or select products')}</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {cart.map(item => (
                          <div key={item.id} className="flex items-center gap-2 p-2 border rounded-lg">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate text-sm">{item.name}</p>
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
                                <Button variant="outline" size="icon" className="h-6 w-6" onClick={() => updateQuantity(item.id, -1)}>
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-6 text-center text-sm font-medium">{item.quantity}</span>
                                <Button variant="outline" size="icon" className="h-6 w-6" onClick={() => updateQuantity(item.id, 1)}>
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                            <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => requirePermission('canVoid', () => removeFromCart(item.id))}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                            <p className="font-semibold text-sm w-14 text-right">${(item.price * item.quantity).toFixed(2)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
                <CardFooter className="flex-col border-t pt-3">
                  <div className="w-full space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('pos.subtotal', 'Subtotal')}</span>
                      <span>${subtotal.toFixed(2)}</span>
                    </div>
                    {permissions.canDiscount && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Discount</span>
                        <Input
                          type="number" step="0.01" min="0" placeholder="0.00"
                          value={discountAmount || ""} onChange={(e) => setDiscountAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                          className="h-6 w-20 text-right text-xs"
                        />
                      </div>
                    )}
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Discount</span>
                        <span>-${discountAmount.toFixed(2)}</span>
                      </div>
                    )}
                    {tax > 0 && (
                      <div className="flex justify-between text-muted-foreground text-xs">
                        <span>{t('pos.tax', 'Tax')}</span>
                        <span>${tax.toFixed(2)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-bold text-base">
                      <span>{t('pos.total', 'Total')}</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>
                  <Button className="w-full mt-3" size="lg" disabled={cart.length === 0} onClick={handleCheckout}>
                    {t('pos.checkout', 'Checkout')} ${total.toFixed(2)}
                  </Button>
                </CardFooter>
              </>
            )}
          </Card>
        </div>
      ) : (
        /* ===== RETURN MODE ===== */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[500px]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5" />
                Find Order
              </CardTitle>
              <CardDescription>Search by order number or ID</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Enter order number or ID..."
                  value={returnOrderSearch}
                  onChange={(e) => setReturnOrderSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && searchReturnOrder()}
                />
                <Button onClick={searchReturnOrder}>
                  <Search className="h-4 w-4 mr-2" />
                  Search
                </Button>
              </div>
              {returnOrder && (
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-semibold">Order #{returnOrder.orderNumber || returnOrder.id}</p>
                      <p className="text-sm text-muted-foreground">
                        {returnOrder.createdAt && new Date(returnOrder.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge>{returnOrder.status}</Badge>
                  </div>
                  <Separator />
                  <p className="text-sm font-medium">Select items to return:</p>
                  <div className="space-y-2">
                    {(Array.isArray(returnOrder.items) ? returnOrder.items : []).map((item: any, idx: number) => (
                      <div key={idx} className="flex flex-col gap-2 p-2 border rounded">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={returnItems[idx]?.selected || false}
                            onChange={(e) => setReturnItems(prev => ({
                              ...prev,
                              [idx]: { ...prev[idx], selected: e.target.checked, isDamaged: false }
                            }))}
                            className="h-4 w-4"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-medium">{item.name}</p>
                            <p className="text-xs text-muted-foreground">${parseFloat(item.price || '0').toFixed(2)} × {item.quantity || 1}</p>
                          </div>
                          {returnItems[idx]?.selected && (
                            <div className="flex items-center gap-1">
                              <Label className="text-xs">Qty:</Label>
                              <Input
                                type="number"
                                min={1}
                                max={item.quantity || 1}
                                value={returnItems[idx]?.quantity || 1}
                                onChange={(e) => setReturnItems(prev => ({
                                  ...prev,
                                  [idx]: { ...prev[idx], quantity: Math.min(parseInt(e.target.value) || 1, item.quantity || 1) }
                                }))}
                                className="w-16 h-8"
                              />
                            </div>
                          )}
                        </div>
                        {returnItems[idx]?.selected && (
                          <div className="flex items-center gap-2 ml-7">
                            <input
                              type="checkbox"
                              id={`damaged-${idx}`}
                              checked={returnItems[idx]?.isDamaged || false}
                              onChange={(e) => setReturnItems(prev => ({
                                ...prev,
                                [idx]: { ...prev[idx], isDamaged: e.target.checked }
                              }))}
                              className="h-3.5 w-3.5"
                            />
                            <Label htmlFor={`damaged-${idx}`} className="text-xs text-orange-600">Damaged / not restockable</Label>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Return Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Reason Code</Label>
                <Select value={returnReasonCode} onValueChange={(v) => setReturnReasonCode(v as "DEFECTIVE" | "WRONG_ITEM" | "CHANGED_MIND" | "OTHER")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select reason..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DEFECTIVE">Defective / Damaged</SelectItem>
                    <SelectItem value="WRONG_ITEM">Wrong Item Received</SelectItem>
                    <SelectItem value="CHANGED_MIND">Changed Mind</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Input
                  placeholder="Additional return notes..."
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Resolution</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(['WALLET', 'STORE_CREDIT', 'EXCHANGE'] as const).map(type => (
                    <Button
                      key={type}
                      variant={returnResolutionType === type ? "default" : "outline"}
                      size="sm"
                      onClick={() => { setReturnResolutionType(type); setReturnExchangeItemId(null); }}
                      className="text-xs"
                    >
                      {type === 'WALLET' ? '💳 Wallet' : type === 'STORE_CREDIT' ? '🏬 Store Credit' : '🔄 Exchange'}
                    </Button>
                  ))}
                </div>
                {returnResolutionType === 'STORE_CREDIT' && (
                  <p className="text-xs text-muted-foreground">Store credit will be issued to the customer for use at this business.</p>
                )}
                {returnResolutionType === 'EXCHANGE' && (
                  <div className="space-y-2 mt-2">
                    <Label className="text-sm">Select replacement item</Label>
                    <Select value={returnExchangeItemId?.toString() || ""} onValueChange={(v) => setReturnExchangeItemId(v ? Number(v) : null)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose exchange item..." />
                      </SelectTrigger>
                      <SelectContent>
                        {products.filter(p => p.stock > 0).map(p => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.name} — ${parseFloat(String(p.price || '0')).toFixed(2)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {returnExchangeItemId && (() => {
                      const excItem = products.find(p => String(p.id) === String(returnExchangeItemId));
                      if (!excItem) return null;
                      const excPrice = parseFloat(String(excItem.price || '0'));
                      const retTotal = calculateReturnTotal();
                      const diff = excPrice - retTotal;
                      return (
                        <p className={`text-xs font-medium ${diff > 0 ? 'text-orange-600' : diff < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                          {diff > 0 ? `Customer owes $${diff.toFixed(2)} more` : diff < 0 ? `Refund balance: $${Math.abs(diff).toFixed(2)} to wallet` : 'Even exchange — no price difference'}
                        </p>
                      );
                    })()}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={restockReturnItems}
                  onChange={(e) => setRestockReturnItems(e.target.checked)}
                  className="h-4 w-4"
                  id="restock-check"
                />
                <Label htmlFor="restock-check" className="text-sm">Restock returned items to inventory (overridden by damaged flag per item)</Label>
              </div>

              <Separator />
              <div className="p-4 bg-muted rounded-lg space-y-1">
                <div className="flex justify-between font-bold text-lg">
                  <span>{returnResolutionType === 'EXCHANGE' ? 'Return Value' : 'Refund Total'}</span>
                  <span>${calculateReturnTotal().toFixed(2)}</span>
                </div>
                {returnResolutionType === 'EXCHANGE' && returnExchangeItemId && (() => {
                  const excItem = products.find(p => String(p.id) === String(returnExchangeItemId));
                  if (!excItem) return null;
                  const excPrice = parseFloat(String(excItem.price || '0'));
                  const retTotal = calculateReturnTotal();
                  const diff = excPrice - retTotal;
                  return (
                    <div className={`text-sm font-semibold ${diff > 0 ? 'text-orange-600' : diff < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                      {diff > 0
                        ? `⚠ Customer owes $${diff.toFixed(2)} — collect payment before completing`
                        : diff < 0
                        ? `↩ $${Math.abs(diff).toFixed(2)} refunded to customer wallet`
                        : '✓ Even exchange — no additional payment needed'}
                    </div>
                  );
                })()}
                <p className="text-xs text-muted-foreground">
                  {returnResolutionType === 'WALLET' ? 'Will be credited to customer wallet' :
                   returnResolutionType === 'STORE_CREDIT' ? 'Store credit issued for this business' :
                   returnExchangeItemId ? 'Exchange recorded with price delta handled automatically' : 'Select replacement item above'}
                </p>
              </div>
              <Button
                className="w-full"
                size="lg"
                disabled={calculateReturnTotal() <= 0 || !returnReasonCode || (returnResolutionType === 'EXCHANGE' && !returnExchangeItemId) || processReturnMutation.isPending}
                onClick={processReturn}
              >
                {processReturnMutation.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing...</>
                ) : (
                  <>Process Return ${calculateReturnTotal().toFixed(2)}</>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Age Verification Dialog */}
      <AlertDialog open={showAgeVerification} onOpenChange={setShowAgeVerification}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-500" />
              Age Verification Required
            </AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-semibold">{ageVerificationProduct?.name}</span> is an age-restricted item.
              Customer must be at least <span className="font-bold text-amber-600">{ageVerificationProduct?.minimumAge || 18} years old</span> to purchase this product.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
              Have you verified the customer's age with a valid ID?
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setShowAgeVerification(false); setAgeVerificationProduct(null); }}>
              <XCircle className="h-4 w-4 mr-2" />
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleAgeVerificationConfirm} className="bg-green-600 hover:bg-green-700">
              <UserCheck className="h-4 w-4 mr-2" />
              Age Verified - Add to Cart
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Manager Override Dialog */}
      <Dialog open={showManagerOverride} onOpenChange={setShowManagerOverride}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-amber-500" />
              Manager Override Required
            </DialogTitle>
            <DialogDescription>
              This action requires supervisor or manager authorization. Enter the manager PIN to proceed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Manager PIN</Label>
              <Input
                type="password"
                maxLength={6}
                value={managerPin}
                onChange={(e) => { setManagerPin(e.target.value); setOverrideError(""); }}
                onKeyDown={(e) => e.key === 'Enter' && handleManagerOverride()}
                placeholder="Enter PIN..."
                autoFocus
              />
              {overrideError && (
                <p className="text-sm text-destructive">{overrideError}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowManagerOverride(false); setPendingAction(null); }}>
              Cancel
            </Button>
            <Button onClick={handleManagerOverride}>
              Authorize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return Confirmation */}
      <AlertDialog open={showReturnConfirm} onOpenChange={setShowReturnConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Return</AlertDialogTitle>
            <AlertDialogDescription>
              Process a refund of <span className="font-bold">${calculateReturnTotal().toFixed(2)}</span> via InWallet credit?
              {restockReturnItems && " Items will be restocked to inventory."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReturn}>Confirm Return</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Return Receipt */}
      <Dialog open={showReturnReceipt} onOpenChange={setShowReturnReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Return Processed
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">Return Receipt</p>
              </div>
              {lastReturn && (
                <>
                  <p className="text-sm">Return #{lastReturn.returnNumber}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>Refund Amount</span>
                    <span>${lastReturn.refundAmount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Refunded via InWallet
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
            <Button variant="outline" onClick={() => {
              if (lastReturn) {
                printFormattedReceipt({
                  businessName: business?.name || 'Business',
                  orderId: `RTN-${lastReturn.returnNumber || lastReturn.id}`,
                  items: (lastReturn.items || []).map((item: any) => ({
                    name: item.name,
                    quantity: item.quantity || 1,
                    price: -(parseFloat(item.price) || 0),
                  })),
                  subtotal: -calculateReturnTotal(),
                  tax: 0,
                  taxRate: 0,
                  total: -calculateReturnTotal(),
                  paymentMethod: 'InWallet Credit',
                });
              } else {
                window.print();
              }
            }} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <Button onClick={() => { setShowReturnReceipt(false); setPosMode("sell"); }}>
              Back to Sales
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Weight Dialog */}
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
              <Input type="number" step="0.01" value={weightValue} onChange={(e) => setWeightValue(e.target.value)} placeholder="0.00" />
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
            <Button variant="outline" onClick={() => setShowWeightDialog(false)}>{t('pos.cancel', 'Cancel')}</Button>
            <Button onClick={addWeightedItem}>{t('pos.addToCart', 'Add to Cart')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Checkout Dialog removed - now inline in cart sidebar */}

      {/* Shift Sales Summary / Z-Report Dialog */}
      <Dialog open={showShiftSummary} onOpenChange={setShowShiftSummary}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Z-Report — Shift Sales Summary
            </DialogTitle>
            <DialogDescription>
              Shift started: {new Date(shiftOpenedAt).toLocaleString()} · {new Date().toLocaleDateString()}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">{shiftSummaryData?.totalOrders ?? 0}</p>
                <p className="text-sm text-muted-foreground">Total Orders</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">${(shiftSummaryData?.totalSales ?? 0).toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Total Sales</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">{shiftSummaryData?.totalReturns ?? 0}</p>
                <p className="text-sm text-muted-foreground">Returns</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">${(shiftSummaryData?.totalRefunds ?? 0).toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Refunds</p>
              </div>
            </div>

            {shiftSummaryData?.paymentBreakdown && shiftSummaryData.paymentBreakdown.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Payment Method Breakdown</p>
                <div className="border rounded-lg divide-y">
                  {shiftSummaryData.paymentBreakdown.map((row) => (
                    <div key={row.method} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className="capitalize text-muted-foreground">{row.method}</span>
                      <span className="text-xs text-muted-foreground mr-auto ml-3">{row.count} order{row.count !== 1 ? 's' : ''}</span>
                      <span className="font-semibold">${row.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="destructive" onClick={confirmCloseShift} className="flex items-center gap-2">
              <XCircle className="h-4 w-4" />
              Close Shift
            </Button>
            <Button variant="outline" onClick={() => {
              const d = shiftSummaryData;
              if (!d) return;
              const w = window.open('', '_blank', 'width=400,height=600');
              if (!w) return;
              const breakdown = (d.paymentBreakdown || []).map(r =>
                `<tr><td style="padding:4px 8px;text-transform:capitalize;">${r.method}</td><td style="padding:4px 8px;color:#555;">${r.count} orders</td><td style="padding:4px 8px;text-align:right;font-weight:bold;">$${r.amount.toFixed(2)}</td></tr>`
              ).join('');
              w.document.write(`<!DOCTYPE html><html><head><title>Z-Report</title>
                <style>@page{margin:0;size:80mm auto;}body{font-family:'Courier New',monospace;font-size:12px;width:80mm;padding:4mm;color:#000;}
                h2{text-align:center;font-size:15px;margin:0 0 4px;}p{text-align:center;font-size:10px;color:#555;margin:0 0 8px;}
                table{width:100%;border-collapse:collapse;}.divider{border-top:1px dashed #000;margin:8px 0;}.total{font-weight:bold;font-size:13px;}</style></head>
                <body><h2>${business?.name || 'Store'}</h2>
                <p>Z-Report &mdash; ${new Date().toLocaleString()}</p>
                <div class="divider"></div>
                <table>
                  <tr><td>Orders</td><td style="text-align:right;font-weight:bold;">${d.totalOrders}</td></tr>
                  <tr><td>Total Sales</td><td style="text-align:right;font-weight:bold;">$${d.totalSales.toFixed(2)}</td></tr>
                  <tr><td>Returns</td><td style="text-align:right;">${d.totalReturns}</td></tr>
                  <tr><td>Refunds</td><td style="text-align:right;">$${d.totalRefunds.toFixed(2)}</td></tr>
                </table>
                ${breakdown ? `<div class="divider"></div><p style="text-align:left;font-weight:bold;margin-bottom:4px;">Payment Breakdown</p>
                <table>${breakdown}</table>` : ''}
                <div class="divider"></div>
                <p style="margin-top:8px;">*** END OF Z-REPORT ***</p>
                <script>window.onload=function(){window.print();window.onafterprint=function(){window.close();};setTimeout(function(){window.close();},10000);};</script>
                </body></html>`);
              w.document.close();
            }} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              Print Z-Report
            </Button>
            <Button onClick={() => setShowShiftSummary(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Dialog removed - now inline in cart sidebar */}

      {/* Sync Status Dialog */}
      <Dialog open={showSyncStatus} onOpenChange={setShowSyncStatus}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isOnline ? <Wifi className="h-5 w-5 text-green-500" /> : <WifiOff className="h-5 w-5 text-amber-500" />}
              Transaction Sync Status
            </DialogTitle>
            <DialogDescription>
              {isOnline ? "Connected — transactions will sync automatically" : "Offline — transactions queued for sync"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {syncingOffline && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Syncing...</span>
                  <span>{syncProgress.synced} / {syncProgress.total}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary rounded-full h-2 transition-all"
                    style={{ width: `${syncProgress.total > 0 ? (syncProgress.synced / syncProgress.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-3 bg-muted rounded-lg">
                <p className="text-2xl font-bold">{offlineQueue.length}</p>
                <p className="text-xs text-muted-foreground">Total Queued</p>
              </div>
              <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <p className="text-2xl font-bold text-blue-600">{pendingCount}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
              </div>
              <div className="text-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <p className="text-2xl font-bold text-red-600">{failedCount}</p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
            </div>

            {failedTransactions.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium flex items-center gap-1">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  Failed Transactions (Manual Review)
                </p>
                <ScrollArea className="max-h-[200px]">
                  <div className="space-y-2">
                    {failedTransactions.map(txn => (
                      <div key={txn.offlineId} className="p-3 border border-red-200 dark:border-red-800 rounded-lg bg-red-50/50 dark:bg-red-900/10">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">
                              {txn.offlineId.slice(0, 20)}...
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(txn.offlineTimestamp).toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Total: ${txn.totalAmount} • Items: {txn.items?.length || 0}
                            </p>
                            {txn.failReason && (
                              <p className="text-xs text-red-600 mt-1">{txn.failReason}</p>
                            )}
                          </div>
                          <div className="flex gap-1 ml-2">
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => retryFailedTransaction(txn.offlineId)}>
                              <RotateCcw className="h-3 w-3 mr-1" />
                              Retry
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-red-600" onClick={() => dismissFailedTransaction(txn.offlineId)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {offlineQueue.length === 0 && (
              <div className="text-center py-4 text-muted-foreground">
                <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-500" />
                <p className="text-sm">All transactions synced</p>
              </div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            {isOnline && pendingCount > 0 && (
              <Button onClick={() => { syncOfflineQueue(); }} disabled={syncingOffline}>
                {syncingOffline ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RotateCcw className="h-4 w-4 mr-2" />}
                Sync Now
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowSyncStatus(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
