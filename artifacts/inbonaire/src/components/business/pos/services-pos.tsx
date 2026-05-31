import * as React from "react";
import { useState, useMemo } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  XCircle,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  MapPin,
  Car,
  Briefcase,
  DollarSign,
  Home,
  Loader2,
  QrCode,
  ShoppingBag,
  WifiOff
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { printFormattedReceipt, openCashDrawer } from "@/lib/pos-hardware";
import { useCashDrawer } from "@/hooks/use-cash-drawer";
import { TRANSACTION_FEES, formatCurrency } from "@shared/pricing";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";
import { QuickSellGrid } from "./quick-sell-grid";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";

interface ServicesPOSProps {
  businessAccount: any;
  business: any;
}

interface ServiceItem {
  id: number;
  name: string;
  description: string;
  duration: number;
  price: string;
  category: string;
  isActive: boolean;
  requiresPayment: boolean;
  maxCapacity: number;
  mobileAvailable?: boolean;
  mobileExtraCost?: number;
}

interface ServiceCartItem {
  id: number;
  name: string;
  price: number;
  duration: number;
  quantity: number;
  isMobile: boolean;
  mobileExtraCost: number;
  notes?: string;
  addOns: AddOn[];
  isInventoryItem?: boolean;
}

interface AddOn {
  id: string;
  name: string;
  price: number;
}

interface Booking {
  id: number;
  customerName: string;
  customerPhone: string;
  date: string;
  time: string;
  status: string;
  serviceName: string;
}




export function ServicesPOS({ businessAccount, business }: ServicesPOSProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder } = usePosOffline(business?.id, 'services');

  const { data: commonAddOns = [] } = useQuery<AddOn[]>({
    queryKey: ['/api/business/addons', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business?.id}/addons`);
      if (!res.ok) throw new Error('Failed to fetch addons');
      return res.json();
    },
    enabled: !!business?.id,
    initialData: []
  });

  const [cart, setCart] = useState<ServiceCartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeSection, setActiveSection] = useState<"services" | "bookings" | "shop">("services");
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutView, setCheckoutView] = useState<"cart" | "payment" | "cardWaiting" | "sentooWaiting" | "receipt">("cart");
  const [showPromoInput, setShowPromoInput] = useState(false);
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
  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState("");
  
  const [showServiceDialog, setShowServiceDialog] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [isMobileService, setIsMobileService] = useState(false);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [serviceNotes, setServiceNotes] = useState("");
  
  const [bookingStatuses, setBookingStatuses] = useState<Record<number, string>>({});
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [sentooRef, setSentooRef] = useState<string>(() => `pos-${Date.now()}`);
  const [sentooVerifyStatus, setSentooVerifyStatus] = useState<'idle' | 'checking' | 'verified' | 'pending'>('idle');
  const [cardConfirmed, setCardConfirmed] = useState(false);
  const cashDrawer = useCashDrawer();
  const [lastReceiptSnapshot, setLastReceiptSnapshot] = useState<{ items: { name: string; quantity: number; price: number }[]; subtotal: number; tax: number; total: number; paymentMethod: string; amountReceived?: number; change?: number; customerName?: string } | null>(null);

  const { data: services = [] } = useQuery<ServiceItem[]>({
    queryKey: ['/api/business/services', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business?.id}/services`);
      if (!res.ok) throw new Error('Failed to fetch services');
      return res.json();
    },
    enabled: !!business?.id
  });

  const { data: upcomingBookings = [] } = useQuery<Booking[]>({
    queryKey: ['/api/bookings', { businessId: business?.id, upcoming: 'true' }],
    enabled: !!business?.id
  });

  const serviceCategories = useMemo(() => {
    const categories = new Set<string>();
    categories.add("all");
    services.forEach(service => {
      if (service.category) {
        categories.add(service.category);
      }
    });
    
    const getCategoryIcon = (catId: string) => {
      const iconMap: Record<string, string> = {
        "all": "📋",
        "beauty": "💆",
        "wellness": "💆",
        "repair": "🔧",
        "cleaning": "🧹",
        "consulting": "💼",
        "health": "❤️",
        "tech": "💻"
      };
      return iconMap[catId] || "✨";
    };

    return Array.from(categories).map(catId => {
      if (catId === "all") return { id: "all", name: "All Services", icon: getCategoryIcon("all") };
      
      return { 
        id: catId, 
        name: catId.charAt(0).toUpperCase() + catId.slice(1).replace(/-/g, ' '), 
        icon: getCategoryIcon(catId)
      };
    });
  }, [services]);

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: async (response) => {
      const order = await response.json();
      setLastOrder(order);

      // Capture receipt snapshot from cart BEFORE clearing it
      const cartSnapshot = {
        items: cart.map(item => ({
          name: item.name,
          quantity: item.quantity || 1,
          price: getItemTotal(item) / (item.quantity || 1),
        })),
        subtotal,
        tax,
        total: parseFloat(order.totalAmount || total.toFixed(2)),
        paymentMethod: order.paymentMethod || paymentMethod,
        amountReceived: parseFloat(amountReceived) || undefined,
        change: change > 0 ? change : undefined,
        customerName: customerName || undefined,
      };
      setLastReceiptSnapshot(cartSnapshot);

      if (order.paymentMethod === 'bank') {
        const stableRef = `${order.id}-${Date.now()}`;
        try {
          await apiRequest("PATCH", `/api/orders/${order.id}`, {
            specialInstructions: JSON.stringify({ sentooRef: stableRef })
          });
        } catch {
          toast({ title: "Warning", description: "Could not persist payment reference — retrying checkout", variant: "destructive" });
          return;
        }
        setSentooRef(stableRef);
        setSentooVerifyStatus('idle');
        setCheckoutView('sentooWaiting');
        toast({ title: "QR ready", description: "Waiting for Sentoo/bank payment" });
      } else {
        setShowCheckout(false);
        setCheckoutView("receipt");
        const hadInventoryItems = cart.some((item) => item.isInventoryItem);
        if (hadInventoryItems) {
          queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory', 'sellable'] });
          queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory'] });
        }
        setCart([]);
        setAmountReceived("");
        resetCustomerForm();
        queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
        queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
        toast({ title: "Service booked successfully!" });
      }
    },
    onError: () => {
      toast({ title: "Failed to process booking", variant: "destructive" });
    }
  });

  React.useEffect(() => {
    if (checkoutView !== 'sentooWaiting' || sentooVerifyStatus === 'verified') return;
    const interval = setInterval(verifySentooPayment, 6000);
    return () => clearInterval(interval);
  }, [checkoutView, sentooVerifyStatus]);

  const updateBookingStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest("PATCH", `/api/bookings/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/bookings`, { businessId: business?.id, upcoming: 'true' }] });
    },
    onError: () => {
      toast({ title: "Failed to update booking status", variant: "destructive" });
    }
  });

  const resetCustomerForm = () => {
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setCustomerAddress("");
    setAppointmentDate("");
    setAppointmentTime("");
  };

  const filteredServices = useMemo(() => {
    return services.filter(service => {
      const matchesSearch = service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           service.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || service.category === selectedCategory;
      return matchesSearch && matchesCategory && service.isActive;
    });
  }, [services, searchTerm, selectedCategory]);

  const openServiceDialog = (service: ServiceItem) => {
    setSelectedService(service);
    setIsMobileService(false);
    setSelectedAddOns([]);
    setServiceNotes("");
    setShowServiceDialog(true);
  };

  const calculateServiceTotal = () => {
    if (!selectedService) return 0;
    let total = parseFloat(selectedService.price);
    if (isMobileService && selectedService.mobileExtraCost) {
      total += selectedService.mobileExtraCost;
    }
    selectedAddOns.forEach(addonId => {
      const addon = commonAddOns.find(a => a.id === addonId);
      if (addon) {
        total += addon.price;
      }
    });
    return total;
  };

  const addToCart = () => {
    if (!selectedService) return;

    const addOns = selectedAddOns.map(id => {
      const addon = commonAddOns.find(a => a.id === id);
      if (!addon) return null;
      return {
        ...addon,
        price: addon.price
      };
    }).filter(Boolean) as AddOn[];

    const cartItem: ServiceCartItem = {
      id: selectedService.id,
      name: selectedService.name,
      price: parseFloat(selectedService.price),
      duration: selectedService.duration,
      quantity: 1,
      isMobile: isMobileService,
      mobileExtraCost: isMobileService && selectedService.mobileExtraCost ? selectedService.mobileExtraCost : 0,
      notes: serviceNotes,
      addOns
    };

    setCart(prev => [...prev, cartItem]);
    setShowServiceDialog(false);
    toast({ title: `Added ${selectedService.name} to cart` });
  };

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const clearCart = () => setCart([]);

  const getItemTotal = (item: ServiceCartItem) => {
    let total = item.price + item.mobileExtraCost;
    item.addOns.forEach(addon => {
      total += addon.price;
    });
    return total * item.quantity;
  };

  const subtotal = cart.reduce((sum, item) => sum + getItemTotal(item), 0);
  const taxRateValue = (business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0;
  const tax = subtotal * taxRateValue;
  const tipAmount = tipPercentage ? (subtotal * tipPercentage / 100) : (parseFloat(customTip) || 0);
  const baseTotal = subtotal - discountAmount + tax + tipAmount;
  const inPersonFeePercent = TRANSACTION_FEES.IN_PERSON.percentageFee;
  const inPersonFeeFixed = TRANSACTION_FEES.IN_PERSON.fixedFee;
  const transactionFee = Math.round(((baseTotal * inPersonFeePercent / 100) + inPersonFeeFixed) * 100) / 100;
  const transactionFeeRate = `${inPersonFeePercent}% + $${inPersonFeeFixed.toFixed(2)}`;
  const total = baseTotal;
  const change = parseFloat(amountReceived) - total;

  const canCheckout = () => {
    if (cart.length === 0) return false;
    const allInventoryItems = cart.every(item => item.isInventoryItem);
    if (!allInventoryItems) {
      if (!customerName || !customerPhone) return false;
      if (cart.some(item => item.isMobile) && !customerAddress) return false;
    }
    return true;
  };

  const handleCheckout = () => {
    if (!canCheckout()) {
      const allInventoryItems = cart.every(item => item.isInventoryItem);
      if (!allInventoryItems && (!customerName || !customerPhone)) {
        toast({ title: "Please enter customer information", variant: "destructive" });
      } else if (cart.some(item => item.isMobile) && !customerAddress) {
        toast({ title: "Please enter address for mobile service", variant: "destructive" });
      }
      return;
    }
    setSentooRef(`pos-${Date.now()}`);
    setSentooVerifyStatus('idle');
    setCardConfirmed(false);
    setShowCheckout(true);
    setCheckoutView("payment");
  };

  const verifySentooPayment = async () => {
    setSentooVerifyStatus('checking');
    try {
      const res = await fetch(`/api/payments/sentoo/pos-status?ref=${encodeURIComponent(sentooRef)}&businessId=${business?.id}`);
      if (!res.ok) { setSentooVerifyStatus('pending'); return; }
      const data = await res.json();
      if (data.status === 'verified') {
        // Confirm server-side BEFORE marking UI as verified
        if (lastOrder?.id) {
          try {
            const confirmRes = await apiRequest("POST", `/api/orders/${lastOrder.id}/confirm-bank-payment`, { sentooRef });
            if (!confirmRes.ok) {
              const err = await confirmRes.json().catch(() => ({}));
              toast({ title: "Payment not confirmed", description: err.error || "Server could not confirm payment", variant: "destructive" });
              setSentooVerifyStatus('pending');
              return;
            }
          } catch {
            toast({ title: "Connection error", description: "Could not reach server to confirm payment", variant: "destructive" });
            setSentooVerifyStatus('pending');
            return;
          }
        }
        setSentooVerifyStatus('verified');
      } else {
        setSentooVerifyStatus('pending');
      }
    } catch {
      setSentooVerifyStatus('pending');
    }
  };

  const customerWalletBalance = selectedCustomer?.walletBalance ?? null;

  const processPayment = () => {
    if (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      toast({ title: "Insufficient payment amount", variant: "destructive" });
      return;
    }

    if (paymentMethod === 'wallet') {
      if (!selectedCustomer) {
        toast({ title: "No customer selected", description: "Look up a customer before using inWallet payment.", variant: "destructive" });
        return;
      }
      if (customerWalletBalance !== null && customerWalletBalance < total) {
        toast({ title: "Insufficient wallet balance", description: `Customer balance $${customerWalletBalance.toFixed(2)} is below the total $${total.toFixed(2)}.`, variant: "destructive" });
        return;
      }
    }

    const orderData = {
      businessId: business.id,
      customerId: selectedCustomer?.id || null,
      items: cart.map(item => ({
        itemId: item.id,
        name: item.name,
        price: getItemTotal(item).toString(),
        quantity: item.quantity,
        duration: item.duration,
        isMobile: item.isMobile,
        mobileExtraCost: item.mobileExtraCost,
        addOns: item.addOns,
        notes: item.notes,
        inventoryItemId: item.isInventoryItem ? item.id : undefined,
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      totalAmount: total.toFixed(2),
      paymentMethod,
      orderType: 'SERVICE',
      customerName: customerName || (cart.every(item => item.isInventoryItem) ? 'Walk-in' : ''),
      customerPhone: customerPhone || null,
      customerEmail: customerEmail || null,
      customerAddress: cart.some(item => item.isMobile) ? customerAddress : null,
      appointmentDate: appointmentDate || null,
      appointmentTime: appointmentTime || null,
      status: paymentMethod === 'bank' ? 'CONFIRMED' : cart.every(item => item.isInventoryItem) ? 'COMPLETED' : 'CONFIRMED',
      locationId: business?.locationId || null,
      ...(paymentMethod === 'bank' ? { specialInstructions: JSON.stringify({ sentooRef }) } : {}),
    };

    if (!isOnline) {
      const { offlineOrder } = queueOfflineOrder(orderData);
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

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return 'bg-green-100 text-green-800';
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'CANCELLED': return 'bg-red-100 text-red-800';
      case 'COMPLETED': return 'bg-blue-100 text-blue-800';
      case 'CHECKED_IN': return 'bg-indigo-100 text-indigo-800';
      case 'IN_PROGRESS': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <CustomerProfileLookup
        onCustomerSelect={(customer) => {
          setSelectedCustomer(customer);
          if (customer.fullName) setCustomerName(customer.fullName);
          if (customer.phone) setCustomerPhone(customer.phone);
          if (customer.email) setCustomerEmail(customer.email);
        }}
        selectedCustomer={selectedCustomer}
        onClear={() => setSelectedCustomer(null)}
        compact
        placeholder="Enter customer's Inbonaire ID# for faster checkout"
      />
      <div className="flex items-center gap-2 flex-wrap">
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
        {cashDrawer.connecting ? (
          <Badge variant="outline" className="flex items-center gap-1 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Drawer…
          </Badge>
        ) : cashDrawer.connected ? (
          <Badge variant="outline" className="flex items-center gap-1 text-xs border-green-300 text-green-700 bg-green-50 dark:bg-green-950/20 dark:text-green-400 dark:border-green-800">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500 inline-block" />
            Drawer
          </Badge>
        ) : (
          <button
            onClick={cashDrawer.reconnect}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground border border-dashed rounded px-1.5 py-0.5 hover:border-foreground transition-colors"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gray-400 inline-block" />
            Reconnect drawer
          </button>
        )}
      </div>
      <Tabs value={activeSection} onValueChange={(v) => setActiveSection(v as "services" | "bookings" | "shop")}>
        <TabsList>
          <TabsTrigger value="services" className="flex items-center gap-2">
            <Briefcase className="h-4 w-4" />
            Services POS
          </TabsTrigger>
          <TabsTrigger value="bookings" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Today's Appointments
          </TabsTrigger>
          <TabsTrigger value="shop" className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            Shop Items
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Appointments</CardTitle>
              <CardDescription>Today's scheduled appointments and bookings</CardDescription>
            </CardHeader>
            <CardContent>
              {upcomingBookings.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No appointments scheduled for today</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingBookings.map(booking => (
                    <div key={booking.id} className="p-4 border rounded-lg flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium">{booking.customerName}</p>
                          <Badge className={getStatusColor(bookingStatuses[booking.id] || booking.status)}>{bookingStatuses[booking.id] || booking.status}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{booking.serviceName}</p>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {booking.date}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {booking.time}
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {booking.customerPhone}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {(bookingStatuses[booking.id] || booking.status) !== "CHECKED_IN" && 
                         (bookingStatuses[booking.id] || booking.status) !== "IN_PROGRESS" && (
                          <Button 
                            size="sm" 
                            variant="outline"
                            disabled={updateBookingStatusMutation.isPending}
                            onClick={() => {
                              updateBookingStatusMutation.mutate({ 
                                id: booking.id, 
                                status: "CHECKED_IN" 
                              }, {
                                onSuccess: () => {
                                  setBookingStatuses(prev => ({ ...prev, [booking.id]: "CHECKED_IN" }));
                                  toast({ title: "Customer checked in" });
                                }
                              });
                            }}
                          >
                            {updateBookingStatusMutation.isPending && updateBookingStatusMutation.variables?.id === booking.id && updateBookingStatusMutation.variables?.status === "CHECKED_IN" ? (
                              <span className="flex items-center gap-2">
                                <span className="animate-spin h-3 w-3 border-2 border-primary border-t-transparent rounded-full" />
                                Checking In...
                              </span>
                            ) : "Check In"}
                          </Button>
                        )}
                        {(bookingStatuses[booking.id] || booking.status) !== "IN_PROGRESS" && (
                          <Button 
                            size="sm"
                            disabled={updateBookingStatusMutation.isPending}
                            onClick={() => {
                              updateBookingStatusMutation.mutate({ 
                                id: booking.id, 
                                status: "IN_PROGRESS" 
                              }, {
                                onSuccess: () => {
                                  setBookingStatuses(prev => ({ ...prev, [booking.id]: "IN_PROGRESS" }));
                                  toast({ title: "Service started" });
                                }
                              });
                            }}
                          >
                            {updateBookingStatusMutation.isPending && updateBookingStatusMutation.variables?.id === booking.id && updateBookingStatusMutation.variables?.status === "IN_PROGRESS" ? (
                              <span className="flex items-center gap-2">
                                <span className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full" />
                                Starting...
                              </span>
                            ) : "Start Service"}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shop" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <Card className="lg:h-[calc(100vh-300px-var(--bottom-nav-height))] lg:min-h-[400px]">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5" />
                    Shop Items
                  </CardTitle>
                  <CardDescription>Sellable inventory items</CardDescription>
                </CardHeader>
                <CardContent className="h-[calc(100%-80px)]">
                  <QuickSellGrid
                    businessId={business?.id}
                    onAddToCart={(item) => {
                      const cartItem: ServiceCartItem = {
                        id: item.inventoryItemId,
                        name: item.name,
                        price: item.price,
                        duration: 0,
                        quantity: item.quantity,
                        isMobile: false,
                        mobileExtraCost: 0,
                        addOns: [],
                        isInventoryItem: true,
                      };
                      setCart(prev => {
                        const existing = prev.find(i => i.id === item.inventoryItemId && i.isInventoryItem);
                        if (existing) {
                          return prev.map(i =>
                            i.id === item.inventoryItemId && i.isInventoryItem ? { ...i, quantity: i.quantity + item.quantity } : i
                          );
                        }
                        return [...prev, cartItem];
                      });
                      toast({ title: `Added ${item.name} to cart` });
                    }}
                  />
                </CardContent>
              </Card>
            </div>
            <Card className="flex flex-col pb-nav-safe lg:pb-0">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Cart ({cart.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto">
                {cart.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">Cart is empty</p>
                ) : (
                  <div className="space-y-2">
                    {cart.map((item, index) => (
                      <div key={index} className="flex items-center justify-between p-2 border rounded">
                        <div>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-muted-foreground">${item.price.toFixed(2)} × {item.quantity}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <p className="font-semibold text-sm mr-2">${(getItemTotal(item)).toFixed(2)}</p>
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removeFromCart(index)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
              {cart.length > 0 && (
                <CardFooter className="flex-col gap-2 border-t pt-4">
                  <div className="w-full flex justify-between font-semibold">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                  <Button className="w-full" onClick={handleCheckout}>
                    Checkout
                  </Button>
                </CardFooter>
              )}
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="services" className="mt-4">
          <Card className="p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  Customer Name *
                </Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Phone className="h-4 w-4" />
                  Phone *
                </Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone number"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  Email
                </Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email (optional)"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  Address (for mobile)
                </Label>
                <Input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Address if mobile service"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  Appointment Date
                </Label>
                <Input
                  type="date"
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  Appointment Time
                </Label>
                <Input
                  type="time"
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                />
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:h-[calc(100vh-500px-var(--bottom-nav-height))] lg:min-h-[400px]">
            <div className="lg:col-span-2 flex flex-col">
              <Card className="flex-1 flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Services</CardTitle>
                      <CardDescription>Select services to add</CardDescription>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")}>
                          {viewMode === "grid" ? <List className="h-4 w-4 mr-2" /> : <Grid3X3 className="h-4 w-4 mr-2" />}
                          {viewMode === "grid" ? "List View" : "Grid View"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search services..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <ScrollArea className="w-full whitespace-nowrap mt-2">
                    <div className="flex gap-2">
                      {serviceCategories.map(cat => (
                        <Button
                          key={cat.id}
                          variant={selectedCategory === cat.id ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(cat.id)}
                        >
                          <span className="mr-1">{cat.icon}</span>
                          {cat.name}
                        </Button>
                      ))}
                    </div>
                  </ScrollArea>
                </CardHeader>
                <CardContent className="flex-1 overflow-hidden">
                  <ScrollArea className="h-full">
                    {filteredServices.length === 0 ? (
                      <div className="flex items-center justify-center h-40">
                        <p className="text-muted-foreground">No services found</p>
                      </div>
                    ) : viewMode === "grid" ? (
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {filteredServices.map(service => (
                          <button
                            key={service.id}
                            onClick={() => openServiceDialog(service)}
                            className="p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors text-left"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <Badge variant="secondary" className="text-xs">{formatDuration(service.duration)}</Badge>
                              {service.mobileAvailable && (
                                <Badge variant="outline" className="text-xs">
                                  <Car className="h-3 w-3 mr-1" />
                                  Mobile
                                </Badge>
                              )}
                            </div>
                            <p className="font-medium truncate">{service.name}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{service.description}</p>
                            <p className="text-primary font-semibold">${parseFloat(service.price).toFixed(2)}</p>
                            {service.mobileAvailable && service.mobileExtraCost && service.mobileExtraCost > 0 && (
                              <p className="text-xs text-muted-foreground">+${service.mobileExtraCost} for mobile</p>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredServices.map(service => (
                          <button
                            key={service.id}
                            onClick={() => openServiceDialog(service)}
                            className="w-full p-3 border rounded-lg hover:border-primary hover:bg-accent transition-colors flex items-center justify-between"
                          >
                            <div className="text-left flex-1">
                              <div className="flex items-center gap-2">
                                <p className="font-medium">{service.name}</p>
                                <Badge variant="secondary" className="text-xs">{formatDuration(service.duration)}</Badge>
                                {service.mobileAvailable && (
                                  <Badge variant="outline" className="text-xs">
                                    <Car className="h-3 w-3 mr-1" />
                                    Mobile
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">{service.description}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-primary">${parseFloat(service.price).toFixed(2)}</p>
                              {service.mobileAvailable && service.mobileExtraCost && service.mobileExtraCost > 0 && (
                                <p className="text-xs text-muted-foreground">+${service.mobileExtraCost} mobile</p>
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
                      Service Cart
                      {cart.length > 0 && (
                        <span className="text-xs font-normal text-muted-foreground">({cart.length})</span>
                      )}
                    </CardTitle>
                  ) : checkoutView === "payment" ? (
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Button variant="ghost" size="icon" className="h-6 w-6 -ml-1" onClick={() => setCheckoutView("cart")}>
                        <Minus className="h-4 w-4" />
                      </Button>
                      {t('pos.payment', 'Payment')}
                    </CardTitle>
                  ) : checkoutView === "cardWaiting" ? (
                    <CardTitle className="flex items-center gap-2 text-base text-blue-600">
                      <CreditCard className="h-4 w-4" />
                      Card Terminal
                    </CardTitle>
                  ) : checkoutView === "sentooWaiting" ? (
                    <CardTitle className="flex items-center gap-2 text-base text-amber-600">
                      <QrCode className="h-4 w-4" />
                      Waiting for Payment
                    </CardTitle>
                  ) : (
                    <CardTitle className="flex items-center gap-2 text-base text-green-600">
                      <CheckCircle className="h-4 w-4" />
                      {t('pos.bookingConfirmed', 'Booking Confirmed')}
                    </CardTitle>
                  )}
                  {checkoutView === "cart" && cart.length > 0 && (
                    <Button variant="ghost" size="sm" className="text-xs h-7" onClick={clearCart}>Clear</Button>
                  )}
                </div>
              </CardHeader>

              {checkoutView === "cardWaiting" ? (
                <CardContent className="flex-1 flex flex-col">
                  <div className="flex-1 flex flex-col items-center justify-center gap-6 py-6">
                    <div className="rounded-full bg-blue-100 dark:bg-blue-900/30 p-5">
                      <CreditCard className="h-12 w-12 text-blue-600" />
                    </div>
                    <div className="text-center space-y-2">
                      <p className="font-semibold text-lg">Present card to terminal</p>
                      <p className="text-2xl font-bold">${total.toFixed(2)}</p>
                      <p className="text-xs text-muted-foreground">Tap, insert, or swipe card on the card reader</p>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1 text-center border rounded-lg px-4 py-3 bg-muted/30 w-full">
                      <p>1. Customer presents card on terminal</p>
                      <p>2. Terminal processes payment</p>
                      <p>3. Confirm result below</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t mt-3">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => { setCardConfirmed(false); setCheckoutView("payment"); }}
                    >
                      <XCircle className="h-5 w-5 mr-2" />
                      Declined
                    </Button>
                    <Button
                      size="lg"
                      className="bg-green-600 hover:bg-green-700 text-white"
                      disabled={createOrderMutation.isPending}
                      onClick={() => { setCardConfirmed(true); processPayment(); }}
                    >
                      {createOrderMutation.isPending ? (
                        <><Loader2 className="h-5 w-5 mr-2 animate-spin" /> Processing…</>
                      ) : (
                        <><CheckCircle className="h-5 w-5 mr-2" />Approved</>
                      )}
                    </Button>
                  </div>
                </CardContent>
              ) : checkoutView === "sentooWaiting" ? (
                <CardContent className="flex-1 flex flex-col">
                  <div className="flex-1 space-y-4">
                    <div className="text-center space-y-1">
                      <p className="font-semibold">Waiting for Bank/Sentoo Payment</p>
                      <p className="text-xs text-muted-foreground">Order #{lastOrder?.id} · ${lastOrder?.totalAmount}</p>
                    </div>
                    <div className="flex flex-col items-center gap-3 p-4 bg-muted/30 rounded-lg border border-dashed">
                      <div className="w-40 h-40 bg-white p-2 rounded-lg shadow-sm">
                        <QRCodeSVG value={`sentoo://pay?amount=${lastOrder?.totalAmount || total.toFixed(2)}&to=${businessAccount?.bankAccount || ''}&ref=${sentooRef}`} size={144} level="H" includeMargin />
                      </div>
                      <p className="text-xs text-muted-foreground">Scan via Sentoo or bank app</p>
                      <p className="font-mono text-xs text-muted-foreground">Ref: {sentooRef}</p>
                      {sentooVerifyStatus === 'verified' ? (
                        <div className="flex items-center gap-2 text-green-600 font-medium text-sm">
                          <CheckCircle className="h-4 w-4" />
                          Payment confirmed!
                        </div>
                      ) : sentooVerifyStatus === 'checking' ? (
                        <div className="flex items-center gap-2 text-muted-foreground text-sm">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Checking payment status...
                        </div>
                      ) : sentooVerifyStatus === 'pending' ? (
                        <p className="text-xs text-amber-600">Not yet received. Auto-checking every 6 s…</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">Auto-checking every 6 s…</p>
                      )}
                      <Button variant="outline" size="sm" className="w-full" disabled={sentooVerifyStatus === 'checking'} onClick={verifySentooPayment}>
                        {sentooVerifyStatus === 'checking' ? <><Loader2 className="h-3 w-3 mr-2 animate-spin" />Checking…</> : <><QrCode className="h-3 w-3 mr-2" />Check Now</>}
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 pt-3 border-t mt-3">
                    <Button
                      className="w-full"
                      disabled={sentooVerifyStatus !== 'verified'}
                      onClick={async () => {
                        const result = await openCashDrawer();
                        if (result.success) toast({ title: 'Cash drawer opened' });
                        else if (!result.success) toast({ title: 'Drawer error', description: result.error || 'Could not open drawer', variant: 'destructive' });
                        setShowCheckout(false);
                        setCheckoutView('receipt');
                        const hadInventoryItems = cart.some((item) => item.isInventoryItem);
                        if (hadInventoryItems) {
                          queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory', 'sellable'] });
                          queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory'] });
                        }
                        queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
                        queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
                        setAmountReceived("");
                        resetCustomerForm();
                        setCart([]);
                        toast({ title: "Service booked — payment confirmed!" });
                      }}
                    >
                      {sentooVerifyStatus === 'verified' ? <><CheckCircle className="h-4 w-4 mr-2" />Complete Booking</> : 'Waiting for payment…'}
                    </Button>
                  </div>
                </CardContent>
              ) : checkoutView === "receipt" ? (
                <CardContent className="flex-1 flex flex-col">
                  <div className="flex-1 space-y-3">
                    <div className="p-4 border rounded-lg space-y-2 text-center">
                      <p className="font-bold">{business?.name}</p>
                      <p className="text-xs text-muted-foreground">{t('pos.serviceConfirmation', 'Service Confirmation')}</p>
                      {lastOrder && (
                        <>
                          <Separator />
                          <p className="text-sm">Booking #{lastOrder.id}</p>
                          <p className="text-xs text-muted-foreground">{new Date().toLocaleString()}</p>
                          <Separator />
                          <div className="flex justify-between font-bold">
                            <span>Total</span>
                            <span>${lastOrder.totalAmount}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">Paid via {paymentMethod}</p>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 pt-3 border-t mt-3">
                    <Button variant="outline" size="sm" onClick={async () => {
                      const result = await openCashDrawer();
                      if (result.success) toast({ title: 'Cash drawer opened' });
                      else toast({ title: 'Drawer error', description: result.error, variant: 'destructive' });
                    }}>
                      <Printer className="h-3.5 w-3.5 mr-1" />
                      Open Drawer
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => {
                      if (lastOrder && lastReceiptSnapshot) {
                        printFormattedReceipt({
                          businessName: business?.name || 'Business',
                          logoUrl: business?.logoUrl || business?.imageUrl || undefined,
                          orderId: lastOrder.id,
                          items: lastReceiptSnapshot.items,
                          subtotal: lastReceiptSnapshot.subtotal,
                          tax: lastReceiptSnapshot.tax,
                          taxRate: taxRateValue,
                          taxLabel: business?.taxLabel || undefined,
                          total: lastReceiptSnapshot.total,
                          paymentMethod: lastReceiptSnapshot.paymentMethod,
                          amountReceived: lastReceiptSnapshot.amountReceived,
                          change: lastReceiptSnapshot.change,
                          customerName: lastReceiptSnapshot.customerName,
                        });
                      }
                    }}>
                      <Printer className="h-3.5 w-3.5 mr-1" />
                      Print Receipt
                    </Button>
                    <Button className="w-full" onClick={() => { setCheckoutView("cart"); setShowReceipt(false); }}>
                      {t('pos.newBooking', 'New Booking')}
                    </Button>
                  </div>
                </CardContent>
              ) : checkoutView === "payment" ? (
                <CardContent className="flex-1 flex flex-col overflow-hidden">
                  <ScrollArea className="flex-1">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{t('pos.paymentMethod', 'Payment Method')}</p>
                        <div className="grid grid-cols-2 gap-2">
                          {([
                            { value: "cash" as const, label: t('pos.cash', 'Cash'), icon: <Banknote className="h-4 w-4" /> },
                            { value: "card" as const, label: t('pos.card', 'Card'), icon: <CreditCard className="h-4 w-4" /> },
                            { value: "wallet" as const, label: "inWallet", icon: <Wallet className="h-4 w-4" /> },
                            { value: "bank" as const, label: t('pos.localBank', 'Bank Transfer'), icon: <QrCode className="h-4 w-4" /> },
                          ]).map(method => {
                            const isWalletNoCustomer = method.value === 'wallet' && !selectedCustomer;
                            return (
                              <Button
                                key={method.value}
                                variant={paymentMethod === method.value ? "default" : "outline"}
                                size="sm"
                                className="justify-start gap-2 h-9"
                                disabled={isWalletNoCustomer}
                                title={isWalletNoCustomer ? "Look up a customer first to use inWallet" : undefined}
                                onClick={() => {
                                  setPaymentMethod(method.value);
                                  if (method.value !== 'card') setCardConfirmed(false);
                                }}
                              >
                                {method.icon}
                                {method.label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>

                      {paymentMethod === "cash" && (
                        <div className="space-y-2">
                          <Label className="text-xs">Amount Received</Label>
                          <Input type="number" step="0.01" value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} placeholder="0.00" className="h-9" />
                          {parseFloat(amountReceived) >= total && (
                            <p className="text-sm font-medium text-green-600">Change: ${change.toFixed(2)}</p>
                          )}
                        </div>
                      )}
                      {paymentMethod === "card" && (
                        <div className="rounded-lg border border-blue-200 bg-blue-50/40 dark:bg-blue-950/20 dark:border-blue-800 p-3 flex items-center gap-3 text-sm text-blue-700 dark:text-blue-300">
                          <CreditCard className="h-5 w-5 shrink-0 text-blue-600" />
                          <span>Ready to charge <span className="font-bold">${total.toFixed(2)}</span> — tap the button below to proceed to terminal</span>
                        </div>
                      )}
                      {paymentMethod === "wallet" && (
                        <div className="rounded-lg border p-3 space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-1.5 text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> Customer balance</span>
                            <span className={`font-semibold ${customerWalletBalance !== null && customerWalletBalance < total ? 'text-red-600' : 'text-green-600'}`}>
                              {customerWalletBalance !== null ? `$${customerWalletBalance.toFixed(2)}` : '—'}
                            </span>
                          </div>
                          {customerWalletBalance !== null && customerWalletBalance < total && (
                            <p className="text-xs text-red-600 font-medium">Insufficient balance — customer needs ${(total - customerWalletBalance).toFixed(2)} more.</p>
                          )}
                        </div>
                      )}
                      {paymentMethod === "bank" && (
                        <div className="flex flex-col items-center p-4 bg-muted/30 rounded-lg border border-dashed gap-3">
                          <div className="w-32 h-32 bg-white p-1 rounded-lg shadow-sm flex items-center justify-center">
                            <QRCodeSVG value={`sentoo://pay?amount=${total.toFixed(2)}&to=${businessAccount?.bankAccount || ''}&ref=${sentooRef}`} size={120} level="H" includeMargin={true} />
                          </div>
                          <p className="text-xs text-muted-foreground">Scan to pay via Sentoo / bank transfer</p>
                          <p className="font-semibold">${total.toFixed(2)}</p>
                          <p className="text-xs text-muted-foreground font-mono">Ref: {sentooRef}</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full"
                            disabled={sentooVerifyStatus === 'checking'}
                            onClick={verifySentooPayment}
                          >
                            {sentooVerifyStatus === 'checking' ? (
                              <><Loader2 className="h-3 w-3 mr-2 animate-spin" />Checking...</>
                            ) : sentooVerifyStatus === 'verified' ? (
                              <><CheckCircle className="h-3 w-3 mr-2 text-green-600" />Payment Verified</>
                            ) : sentooVerifyStatus === 'pending' ? (
                              <><QrCode className="h-3 w-3 mr-2 text-amber-500" />Not yet received — check again</>
                            ) : (
                              <><QrCode className="h-3 w-3 mr-2" />Verify Payment</>
                            )}
                          </Button>
                        </div>
                      )}

                      <div className="space-y-3 pt-2">
                        <Label className="text-sm font-medium">{t('pos.addTip', 'Add Tip')}</Label>
                        <div className="grid grid-cols-4 gap-2">
                          {[15, 18, 20, 25].map((percent) => (
                            <Button
                              key={percent}
                              variant={tipPercentage === percent ? "default" : "outline"}
                              size="sm"
                              onClick={() => { setTipPercentage(tipPercentage === percent ? null : percent); setCustomTip(""); }}
                              className="font-medium"
                            >
                              {percent}%
                            </Button>
                          ))}
                        </div>
                        <div className="flex gap-2 items-center">
                          <Input type="number" step="0.01" min="0" value={customTip} onChange={(e) => { setCustomTip(e.target.value); setTipPercentage(null); }} placeholder="Custom tip" className="flex-1 h-8 text-sm" />
                          <span className="text-xs text-muted-foreground whitespace-nowrap">Tip: ${tipAmount.toFixed(2)}</span>
                        </div>
                      </div>

                      <button type="button" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1" onClick={() => setShowPromoInput(!showPromoInput)}>
                        {showPromoInput ? t('pos.hidePromoCode', 'Hide promo code') : t('pos.havePromoCode', 'Have a promo code?')}
                      </button>
                      {showPromoInput && (
                        <div className="flex gap-2">
                          <Input placeholder="Enter code" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} className="h-8 text-sm" />
                          <Button type="button" variant="outline" size="sm" onClick={handleApplyPromo} disabled={isValidatingPromo}>
                            {isValidatingPromo ? <Loader2 className="h-3 w-3 animate-spin" /> : t('pos.apply', 'Apply')}
                          </Button>
                        </div>
                      )}

                      <Separator />
                      <div className="space-y-1.5 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Subtotal</span>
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
                            <span>Tax</span>
                            <span>${tax.toFixed(2)}</span>
                          </div>
                        )}
                        {tipAmount > 0 && (
                          <div className="flex justify-between">
                            <span>Tip</span>
                            <span>${tipAmount.toFixed(2)}</span>
                          </div>
                        )}
                        <Separator />
                        <div className="flex justify-between font-bold text-lg">
                          <span>Total</span>
                          <span>${total.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </ScrollArea>
                  <Button
                    className="w-full mt-3 shrink-0"
                    size="lg"
                    onClick={paymentMethod === 'card' ? () => setCheckoutView("cardWaiting") : processPayment}
                    disabled={
                      createOrderMutation.isPending ||
                      (paymentMethod === 'wallet' && (!selectedCustomer || (customerWalletBalance !== null && customerWalletBalance < total)))
                    }
                  >
                    {createOrderMutation.isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing...</>
                    ) : paymentMethod === 'card' ? (
                      <><CreditCard className="h-4 w-4 mr-2" />Charge Card ${total.toFixed(2)}</>
                    ) : (
                      `Confirm $${total.toFixed(2)}`
                    )}
                  </Button>
                </CardContent>
              ) : (
                <>
                  <CardContent className="flex-1 overflow-hidden">
                    <ScrollArea className="h-full">
                      {cart.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                          <Briefcase className="h-10 w-10 mb-2 opacity-50" />
                          <p className="text-sm">No services selected</p>
                          <p className="text-xs">Click on services to add</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {cart.map((item, index) => (
                            <div key={index} className="p-2 border rounded-lg">
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{item.name}</p>
                                  <p className="text-xs text-muted-foreground">{formatDuration(item.duration)}</p>
                                  {item.isMobile && (
                                    <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                                      <Car className="h-3 w-3" /> Mobile (+${item.mobileExtraCost})
                                    </span>
                                  )}
                                </div>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0" onClick={() => removeFromCart(index)}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                              <p className="text-right font-semibold text-sm">${getItemTotal(item).toFixed(2)}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </ScrollArea>
                  </CardContent>
                  <CardFooter className="flex-col border-t pt-3">
                    <div className="w-full space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Subtotal</span>
                        <span>${subtotal.toFixed(2)}</span>
                      </div>
                      {tax > 0 && (
                        <div className="flex justify-between text-muted-foreground text-xs">
                          <span>Tax</span>
                          <span>${tax.toFixed(2)}</span>
                        </div>
                      )}
                      <Separator />
                      <div className="flex justify-between font-bold text-base">
                        <span>Total</span>
                        <span>${total.toFixed(2)}</span>
                      </div>
                    </div>
                    <Button className="w-full mt-3" size="lg" disabled={!canCheckout()} onClick={handleCheckout}>
                      Book Services ${total.toFixed(2)}
                    </Button>
                  </CardFooter>
                </>
              )}
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={showServiceDialog} onOpenChange={setShowServiceDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedService?.name}</DialogTitle>
            <DialogDescription>
              {selectedService?.description} - {formatDuration(selectedService?.duration || 0)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedService?.mobileAvailable && (
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-2">
                  <Car className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-medium">Mobile Service (We Come to You)</p>
                    {selectedService.mobileExtraCost && selectedService.mobileExtraCost > 0 ? (
                      <p className="text-xs text-muted-foreground">+${selectedService.mobileExtraCost} extra</p>
                    ) : (
                      <p className="text-xs text-green-600">No extra charge</p>
                    )}
                  </div>
                </div>
                <Switch
                  checked={isMobileService}
                  onCheckedChange={setIsMobileService}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Add-ons (optional)</Label>
              <div className="space-y-2">
                {commonAddOns.map(addon => (
                  <div key={addon.id} className="flex items-center gap-2">
                    <Checkbox
                      id={addon.id}
                      checked={selectedAddOns.includes(addon.id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedAddOns(prev => [...prev, addon.id]);
                        } else {
                          setSelectedAddOns(prev => prev.filter(id => id !== addon.id));
                        }
                      }}
                    />
                    <Label htmlFor={addon.id} className="flex-1 cursor-pointer">
                      {addon.name}
                    </Label>
                    <span className="text-sm text-muted-foreground">
                      {addon.id === "addon-1" ? `+$${(parseFloat(selectedService?.price || "0") * 0.5).toFixed(2)}` : `+$${addon.price}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Special Notes</Label>
              <Textarea
                value={serviceNotes}
                onChange={(e) => setServiceNotes(e.target.value)}
                placeholder="Any special requests or notes..."
                rows={2}
              />
            </div>

            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm">
                Total: <span className="font-bold text-lg">${calculateServiceTotal().toFixed(2)}</span>
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowServiceDialog(false)}>
              Cancel
            </Button>
            <Button onClick={addToCart}>
              Add to Cart
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Checkout and Receipt Dialogs removed - now inline in cart sidebar */}
    </div>
  );
}
