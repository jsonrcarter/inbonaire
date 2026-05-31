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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  CreditCard as IdCard,
  Bike,
  Waves,
  Tent,
  Umbrella,
  Loader2,
  QrCode,
  WifiOff
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { TRANSACTION_FEES, formatCurrency } from "@shared/pricing";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";

interface RentalPOSProps {
  businessAccount: any;
  business: any;
}

interface RentalAsset {
  id: string;
  name: string;
  category: string;
  description: string;
  pricePerDay: number;
  pricePerHour: number;
  available: boolean;
  imageUrl?: string;
  features: string[];
  depositAmount: number;
  requiresDeposit: boolean;
  listingId: number;
}

interface RentalCartItem {
  id: string;
  listingId: number;
  name: string;
  pricePerDay: number;
  pricePerHour: number;
  duration: number;
  durationType: 'hour' | 'day';
  totalPrice: number;
  depositAmount: number;
  startDate: string;
  startTime: string;
  features: string[];
}


export function RentalPOS({ businessAccount, business }: RentalPOSProps) {
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder } = usePosOffline(business?.id, 'rental');
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const [cart, setCart] = useState<RentalCartItem[]>([]);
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
  
  const [showRentalDialog, setShowRentalDialog] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<RentalAsset | null>(null);
  const [rentalDate, setRentalDate] = useState("");
  const [rentalTime, setRentalTime] = useState("");
  const [rentalDuration, setRentalDuration] = useState("1");
  const [durationType, setDurationType] = useState<"hour" | "day">("day");
  
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerID, setCustomerID] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  const { data: assets = [] } = useQuery<RentalAsset[]>({
    queryKey: ['/api/rental-listings', { businessId: business?.id }],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/rental-listings?businessId=${business?.id}`);
      if (!res.ok) return [];
      const data = await res.json();
      const listings = Array.isArray(data) ? data : [];
      return listings.map((l: any) => ({
        id: String(l.id),
        name: l.name,
        category: l.category || 'equipment',
        description: l.description || '',
        pricePerDay: parseFloat(l.dailyRate) || 0,
        pricePerHour: l.weeklyRate ? parseFloat(l.weeklyRate) / 7 / 24 : 0,
        available: l.isAvailable && (l.availableQuantity ?? 1) > 0,
        imageUrl: Array.isArray(l.photos) ? l.photos[0] : undefined,
        features: l.features || [],
        depositAmount: parseFloat(l.depositAmount) || 0,
        requiresDeposit: l.requiresDeposit ?? false,
        listingId: l.id,
      }));
    },
    enabled: !!business?.id
  });

  const assetCategories = useMemo(() => {
    const categories = new Set<string>();
    categories.add("all");
    assets.forEach(asset => {
      if (asset.category) {
        categories.add(asset.category);
      }
    });

    const getCategoryIcon = (catId: string) => {
      const iconMap: Record<string, string> = {
        "all": "📦",
        "outdoor": "🚴",
        "water": "🏄",
        "camping": "⛺",
        "beach": "🏖️",
        "vehicles": "🚗",
        "equipment": "🔧"
      };
      return iconMap[catId] || "📋";
    };

    return Array.from(categories).map(catId => {
      if (catId === "all") return { id: "all", name: "All Assets", icon: getCategoryIcon("all") };

      return {
        id: catId,
        name: catId.charAt(0).toUpperCase() + catId.slice(1).replace(/-/g, ' '),
        icon: getCategoryIcon(catId)
      };
    });
  }, [assets]);

  const createBookingMutation = useMutation({
    mutationFn: async (bookingDataList: any[]) => {
      if (bookingDataList.length === 1) {
        const res = await apiRequest("POST", "/api/rental-bookings", bookingDataList[0]);
        return [await res.json()];
      }
      const res = await apiRequest("POST", "/api/rental-bookings/batch", { items: bookingDataList });
      return await res.json();
    },
    onSuccess: (bookings) => {
      setLastOrder(bookings[0]);
      setShowCheckout(false);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      setCustomerPhone("");
      setCustomerEmail("");
      setCustomerID("");
      setSelectedCustomer(null);
      queryClient.invalidateQueries({ queryKey: ['/api/rental-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/rental-listings', { businessId: business?.id }] });
      toast({ title: t('pos.rentalBookedSuccessfully', 'Rental booked successfully!') });
    },
    onError: () => {
      toast({ title: t('pos.failedToProcessRental', 'Failed to process rental'), variant: "destructive" });
    }
  });

  const filteredAssets = useMemo(() => {
    return assets.filter(asset => {
      const matchesSearch = asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           asset.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || asset.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [assets, searchTerm, selectedCategory]);

  const openRentalDialog = (asset: RentalAsset) => {
    if (!asset.available) {
      toast({ title: t('pos.itemUnavailable', 'This item is currently unavailable'), variant: "destructive" });
      return;
    }
    setSelectedAsset(asset);
    setRentalDate("");
    setRentalTime("");
    setRentalDuration("1");
    setDurationType(asset.pricePerHour > 0 ? "hour" : "day");
    setShowRentalDialog(true);
  };

  const addToCart = () => {
    if (!selectedAsset || !rentalDate) {
      toast({ title: t('pos.fillRequiredFieldsRental', 'Please fill in all required fields'), variant: "destructive" });
      return;
    }

    const duration = parseInt(rentalDuration) || 1;
    const pricePerUnit = durationType === 'hour' ? selectedAsset.pricePerHour : selectedAsset.pricePerDay;
    const totalPrice = pricePerUnit * duration;

    const cartItem: RentalCartItem = {
      id: crypto.randomUUID(),
      listingId: selectedAsset.listingId,
      name: selectedAsset.name,
      pricePerDay: selectedAsset.pricePerDay,
      pricePerHour: selectedAsset.pricePerHour,
      duration,
      durationType,
      totalPrice,
      depositAmount: selectedAsset.requiresDeposit ? selectedAsset.depositAmount : 0,
      startDate: rentalDate,
      startTime: rentalTime || "09:00",
      features: selectedAsset.features
    };

    setCart(prev => [...prev, cartItem]);
    setShowRentalDialog(false);
    toast({ title: t('pos.addedToCart', 'Added {{name}} to cart').replace('{{name}}', selectedAsset.name) });
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  const clearCart = () => setCart([]);

  const subtotal = cart.reduce((sum, item) => sum + item.totalPrice, 0);
  const depositTotal = cart.reduce((sum, item) => sum + item.depositAmount, 0);
  const taxRateValue = (business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0;
  const tax = subtotal * taxRateValue;
  const baseTotal = subtotal - discountAmount + tax + depositTotal;
  const inPersonFeePercent = TRANSACTION_FEES.IN_PERSON.percentageFee;
  const inPersonFeeFixed = TRANSACTION_FEES.IN_PERSON.fixedFee;
  const transactionFee = Math.round(((baseTotal * inPersonFeePercent / 100) + inPersonFeeFixed) * 100) / 100;
  const transactionFeeRate = `${inPersonFeePercent}% + $${inPersonFeeFixed.toFixed(2)}`;
  const total = baseTotal;
  const change = parseFloat(amountReceived) - total;

  const canCheckout = () => {
    return cart.length > 0 && customerName && customerPhone && customerID;
  };

  const handleCheckout = () => {
    if (!canCheckout()) {
      toast({ title: t('pos.fillCustomerInfo', 'Please fill in customer information'), variant: "destructive" });
      return;
    }
    setShowCheckout(true);
  };

  const processPayment = () => {
    if (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      toast({ title: t('pos.insufficientPayment', 'Insufficient payment amount'), variant: "destructive" });
      return;
    }

    const bookingDataList = cart.map(item => {
      const startDateTime = new Date(`${item.startDate}T${item.startTime}`);
      let endDateTime: Date;
      if (item.durationType === 'hour') {
        endDateTime = new Date(startDateTime.getTime() + item.duration * 60 * 60 * 1000);
      } else {
        endDateTime = new Date(startDateTime);
        endDateTime.setDate(endDateTime.getDate() + item.duration);
      }

      return {
        rentalListingId: item.listingId,
        businessId: business.id,
        customerUserId: selectedCustomer?.id || null,
        startDate: startDateTime.toISOString(),
        endDate: endDateTime.toISOString(),
        totalAmount: item.totalPrice.toFixed(2),
        depositAmount: item.depositAmount > 0 ? item.depositAmount.toFixed(2) : null,
        depositStatus: item.depositAmount > 0 ? 'HELD' : null,
        status: 'CONFIRMED',
        customerName,
        customerPhone,
        customerEmail: customerEmail || null,
        customerIdDoc: customerID,
        paymentMethod,
        duration: item.duration,
        durationType: item.durationType,
        dailyRate: item.pricePerDay.toFixed(2),
        pickupLocation: business.address || null,
      };
    });

    if (!isOnline) {
      let lastOfflineOrder: any;
      for (const bookingData of bookingDataList) {
        const { offlineOrder } = queueOfflineOrder({ ...bookingData, _syncEndpoint: '/api/rental-bookings' });
        lastOfflineOrder = offlineOrder;
      }
      setLastOrder(lastOfflineOrder);
      setShowCheckout(false);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      setCustomerPhone("");
      return;
    }
    createBookingMutation.mutate(bookingDataList);
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'outdoor': return <Bike className="h-5 w-5" />;
      case 'water': return <Waves className="h-5 w-5" />;
      case 'camping': return <Tent className="h-5 w-5" />;
      case 'beach': return <Umbrella className="h-5 w-5" />;
      default: return null;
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
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <User className="h-4 w-4" />
              {t('pos.customerNameRequired', 'Customer Name')} *
            </Label>
            <Input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={t('pos.fullName', 'Full name')}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <Phone className="h-4 w-4" />
              {t('pos.phone', 'Phone')} *
            </Label>
            <Input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={t('pos.phoneNumber', 'Phone number')}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <Mail className="h-4 w-4" />
              {t('pos.email', 'Email')}
            </Label>
            <Input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder={t('pos.emailOptional', 'Email (optional)')}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <IdCard className="h-4 w-4" />
              {t('pos.idLicense', 'ID/License')} *
            </Label>
            <Input
              value={customerID}
              onChange={(e) => setCustomerID(e.target.value)}
              placeholder={t('pos.idOrLicenseNumber', 'ID or license number')}
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:h-[calc(100vh-350px-var(--bottom-nav-height))] lg:min-h-[500px]">
        <div className="lg:col-span-2 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('pos.rentalAssets', 'Rental Assets')}</CardTitle>
                  <CardDescription>{t('pos.selectItemsToRent', 'Select items to rent')}</CardDescription>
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
                    placeholder={t('pos.searchAssets', 'Search assets...')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <ScrollArea className="w-full whitespace-nowrap mt-2">
                <div className="flex gap-2">
                  {assetCategories.map(cat => (
                    <Button
                      key={cat.id}
                      variant={selectedCategory === cat.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedCategory(cat.id)}
                    >
                      <span className="mr-1">{cat.icon}</span>
                      {t(`pos.rentalCat_${cat.id}`, cat.name)}
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                {assets.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-center px-4">
                    <p className="text-muted-foreground font-medium">{t('pos.noRentalItemsYet', 'No rental items added yet')}</p>
                    <p className="text-sm text-muted-foreground/70 mt-1">{t('pos.addRentalItemsFromDashboard', 'Add rental listings from your business dashboard to get started.')}</p>
                  </div>
                ) : filteredAssets.length === 0 ? (
                  <div className="flex items-center justify-center h-40">
                    <p className="text-muted-foreground">{t('pos.noAssetsFound', 'No assets found')}</p>
                  </div>
                ) : viewMode === "grid" ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {filteredAssets.map(asset => (
                      <button
                        key={asset.id}
                        onClick={() => openRentalDialog(asset)}
                        disabled={!asset.available}
                        className={`p-3 border rounded-lg text-left transition-colors ${
                          asset.available 
                            ? 'hover:border-primary hover:bg-accent cursor-pointer' 
                            : 'opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          {getCategoryIcon(asset.category)}
                          <Badge variant={asset.available ? "default" : "destructive"}>
                            {asset.available ? t('pos.available', 'Available') : t('pos.rented', 'Rented')}
                          </Badge>
                        </div>
                        <p className="font-medium truncate">{asset.name}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{asset.description}</p>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {asset.features.slice(0, 2).map((f, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">{f}</Badge>
                          ))}
                        </div>
                        <div className="text-sm">
                          {asset.pricePerHour > 0 && (
                            <p className="text-primary font-semibold">${asset.pricePerHour}/hr</p>
                          )}
                          <p className="text-primary font-semibold">${asset.pricePerDay}/day</p>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredAssets.map(asset => (
                      <button
                        key={asset.id}
                        onClick={() => openRentalDialog(asset)}
                        disabled={!asset.available}
                        className={`w-full p-3 border rounded-lg flex items-center justify-between transition-colors ${
                          asset.available 
                            ? 'hover:border-primary hover:bg-accent cursor-pointer' 
                            : 'opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="text-left flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{asset.name}</p>
                            <Badge variant={asset.available ? "default" : "destructive"} className="text-xs">
                              {asset.available ? t('pos.available', 'Available') : t('pos.rented', 'Rented')}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{asset.description}</p>
                        </div>
                        <div className="text-right">
                          {asset.pricePerHour > 0 && (
                            <p className="font-semibold text-primary">${asset.pricePerHour}/hr</p>
                          )}
                          <p className="font-semibold text-primary">${asset.pricePerDay}/day</p>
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
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                {t('pos.rentalCart', 'Rental Cart')}
                {cart.length > 0 && <Badge variant="secondary">{cart.length}</Badge>}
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
                  <p>{t('pos.noRentalsSelected', 'No rentals selected')}</p>
                  <p className="text-sm">{t('pos.clickItemsToAdd', 'Click on items to add')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(item => (
                    <div key={item.id} className="p-3 border rounded-lg">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <p className="font-medium">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.duration} {item.durationType}{item.duration > 1 ? 's' : ''} @ $
                            {item.durationType === 'hour' ? item.pricePerHour : item.pricePerDay}/{item.durationType}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => removeFromCart(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        <span>{item.startDate}</span>
                        <Clock className="h-3 w-3 ml-2" />
                        <span>{item.startTime}</span>
                      </div>
                      <p className="text-right font-semibold mt-2">${item.totalPrice.toFixed(2)}</p>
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
              {depositTotal > 0 && (
                <div className="flex justify-between text-sm text-blue-600">
                  <span>Security Deposit (refundable)</span>
                  <span>${depositTotal.toFixed(2)}</span>
                </div>
              )}
              {tax > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>{t('pos.tax', 'Tax')}</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
              )}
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
              disabled={!canCheckout()}
              onClick={handleCheckout}
            >
              {t('pos.bookRentals', 'Book Rentals')} ${total.toFixed(2)}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Dialog open={showRentalDialog} onOpenChange={setShowRentalDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.rent', 'Rent')} {selectedAsset?.name}</DialogTitle>
            <DialogDescription>{selectedAsset?.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('pos.startDate', 'Start Date')} *</Label>
                <Input
                  type="date"
                  value={rentalDate}
                  onChange={(e) => setRentalDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.startTime', 'Start Time')}</Label>
                <Input
                  type="time"
                  value={rentalTime}
                  onChange={(e) => setRentalTime(e.target.value)}
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label>{t('pos.durationType', 'Duration Type')}</Label>
              <RadioGroup 
                value={durationType} 
                onValueChange={(v) => setDurationType(v as 'hour' | 'day')}
                className="flex gap-4"
              >
                {selectedAsset?.pricePerHour && selectedAsset.pricePerHour > 0 && (
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="hour" id="hour" />
                    <Label htmlFor="hour">{t('pos.hourly', 'Hourly')} (${selectedAsset.pricePerHour}/{t('pos.hr', 'hr')})</Label>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="day" id="day" />
                  <Label htmlFor="day">{t('pos.daily', 'Daily')} (${selectedAsset?.pricePerDay}/{t('pos.day', 'day')})</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label>{t('pos.duration', 'Duration')} ({durationType === 'hour' ? t('pos.hours', 'Hours') : t('pos.days', 'Days')})</Label>
              <Select value={rentalDuration} onValueChange={setRentalDuration}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 12, 24].map(n => (
                    <SelectItem key={n} value={n.toString()}>
                      {n} {durationType === 'hour' ? (n > 1 ? t('pos.hours', 'hours') : t('pos.hour', 'hour')) : (n > 1 ? t('pos.days', 'days') : t('pos.day', 'day'))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedAsset?.features && selectedAsset.features.length > 0 && (
              <div className="space-y-2">
                <Label>{t('pos.includedFeatures', 'Included Features')}</Label>
                <div className="flex flex-wrap gap-2">
                  {selectedAsset.features.map((f, i) => (
                    <Badge key={i} variant="secondary">{f}</Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3 bg-muted rounded-lg space-y-1">
              <p className="text-sm">
                {t('pos.rentalCost', 'Rental Cost')}: <span className="font-bold text-lg">
                  ${((parseInt(rentalDuration) || 1) * (durationType === 'hour' 
                    ? (selectedAsset?.pricePerHour || 0) 
                    : (selectedAsset?.pricePerDay || 0))).toFixed(2)}
                </span>
              </p>
              {selectedAsset?.requiresDeposit && selectedAsset.depositAmount > 0 && (
                <p className="text-sm text-blue-600">
                  + Security Deposit: <span className="font-semibold">${selectedAsset.depositAmount.toFixed(2)}</span>
                  <span className="text-xs ml-1">(refundable on return)</span>
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRentalDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button onClick={addToCart}>
              {t('pos.addToCart', 'Add to Cart')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.completeRental', 'Complete Rental')}</DialogTitle>
            <DialogDescription>
              {t('pos.customer', 'Customer')}: {customerName} | {t('pos.total', 'Total')}: ${total.toFixed(2)}
            </DialogDescription>
          </DialogHeader>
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
                <div className="w-32 h-32 bg-white p-2 rounded-lg shadow-sm flex items-center justify-center">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    <rect x="0" y="0" width="100" height="100" fill="white"/>
                    <rect x="5" y="5" width="25" height="25" fill="black"/>
                    <rect x="10" y="10" width="15" height="15" fill="white"/>
                    <rect x="13" y="13" width="9" height="9" fill="black"/>
                    <rect x="70" y="5" width="25" height="25" fill="black"/>
                    <rect x="75" y="10" width="15" height="15" fill="white"/>
                    <rect x="78" y="13" width="9" height="9" fill="black"/>
                    <rect x="5" y="70" width="25" height="25" fill="black"/>
                    <rect x="10" y="75" width="15" height="15" fill="white"/>
                    <rect x="13" y="78" width="9" height="9" fill="black"/>
                    <rect x="35" y="35" width="30" height="30" fill="black"/>
                    <rect x="40" y="40" width="20" height="20" fill="white"/>
                    <rect x="45" y="45" width="10" height="10" fill="black"/>
                  </svg>
                </div>
                <p className="mt-3 text-sm text-muted-foreground text-center">
                  {t('pos.scanForLocalBankPayment', 'Scan to pay by Local Bank')}
                </p>
                <p className="font-semibold text-lg mt-1">${total.toFixed(2)}</p>
              </div>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCheckout(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={processPayment}
              disabled={createBookingMutation.isPending}
            >
              {createBookingMutation.isPending ? t('pos.processing', 'Processing...') : `${t('pos.confirm', 'Confirm')} $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              {t('pos.rentalConfirmed', 'Rental Confirmed')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">{t('pos.rentalAgreement', 'Rental Agreement')}</p>
              </div>
              {lastOrder && (
                <>
                  <p className="text-sm">{t('pos.booking', 'Booking')} #{lastOrder.id}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span>{t('pos.rentalCost', 'Rental Cost')}</span>
                    <span>${lastOrder.totalAmount}</span>
                  </div>
                  {lastOrder.depositAmount && parseFloat(lastOrder.depositAmount) > 0 && (
                    <div className="flex justify-between text-sm text-blue-600">
                      <span>Security Deposit (refundable)</span>
                      <span>${lastOrder.depositAmount}</span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>{t('pos.total', 'Total')}</span>
                    <span>${(parseFloat(lastOrder.totalAmount) + parseFloat(lastOrder.depositAmount || '0')).toFixed(2)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('pos.paidVia', 'Paid via')} {lastOrder.paymentMethod || paymentMethod}
                  </p>
                </>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => window.print()} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              {t('pos.printAgreement', 'Print Agreement')}
            </Button>
            <Button onClick={() => setShowReceipt(false)}>
              {t('pos.newRental', 'New Rental')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
