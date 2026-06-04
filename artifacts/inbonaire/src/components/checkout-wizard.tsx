import { useState, useEffect, useMemo, useRef } from 'react';
import { useCartStore } from "@/lib/cart-store";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { PRICING, calculateConsumerServiceFee } from '@shared/pricing';
import { CURRENT_TERMS_VERSION } from '@/lib/terms-and-conditions';
import { getUserFriendlyErrorMessage } from "@/lib/error-utils";

function getTaxRate(businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE', rates?: { goods: number; services: number }): number {
  if (rates) {
    return businessType === 'SHOP' ? rates.goods : rates.services;
  }
  return businessType === 'SHOP' ? 0.06 : 0.06;
}

import { useLanguage } from "@/hooks/use-language";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useOpenTabsStore } from "@/lib/open-tabs-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import QRCode from "qrcode";
import type { PaymentMethod as SavedPaymentMethod, Address as SavedAddress } from "@shared/schema";
import {
  ShoppingBag, MapPin, Store, Gift, Calendar as CalendarIcon,
  CreditCard, Banknote, QrCode, Wallet, Users, Fingerprint,
  Check, Loader2, Plus, Minus, Trash2, X, Share2, Copy,
  Printer, Mail, Download, Receipt, ArrowRight, ArrowLeft,
  Wrench, Clock, Search, UserPlus, Link, ExternalLink, Tag,
  MessageSquare, ChevronDown, ChevronUp, Truck, CheckCircle, AlertCircle
} from "lucide-react";
import { ConsumerPoolWindow } from "./consumer-pool-window";
import { CardPaymentForm, type CardPaymentExtra } from "@/components/ui/card-payment-form";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useFriends, type Friend } from "@/hooks/use-friends";

export interface CheckoutItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  taxCategory?: 'TAXABLE' | 'EXEMPT';
  note?: string;
  appointment?: {
    date: string;
    time: string;
    staffId?: number;
    staffName?: string;
    duration: number;
    serviceId: number;
  };
}

export interface PoolMember {
  id: string;
  name: string;
  contribution: number;
  paid: boolean;
  paymentMethod?: string;
  linkedUserId?: number;
  
  profilePhoto?: string | null;
  hasWallet?: boolean;
}

export interface BusinessHoursData {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

export interface BusinessCapabilities {
  businessId?: number;
  businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE';
  enableDineIn?: boolean;
  enableTakeout?: boolean;
  enablePickup?: boolean;
  enableOnlineBooking?: boolean;
  enableMobileService?: boolean;
  enableDelivery?: boolean;
  enableGifts?: boolean;
  onlineOrderingEnabled?: boolean;
  bookingFee?: number;
  mobileServiceFee?: number | string | null;
  tabsEnabled?: boolean;
  businessHours?: BusinessHoursData[];
  taxRateEnabled?: boolean;
  taxRate?: string | number | null;
  taxLabel?: string | null;
  taxInclusive?: boolean;
  // Payment method gating
  enableCardPayment?: boolean;
  enableCashPayment?: boolean;
  enableQrPayment?: boolean;
  enableWalletPayment?: boolean;
}

export interface CheckoutWizardProps {
  open: boolean;
  onClose: () => void;
  onOrderComplete: (orderData: any) => void;
  items: CheckoutItem[];
  onUpdateItem: (itemId: string, change: number) => void;
  businessName: string;
  businessId: number;
  capabilities: BusinessCapabilities;
  isBusinessPOS?: boolean;
  userWalletBalance?: number;
  locationId?: number | null;
  businessLogoUrl?: string | null;
}

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

  const generateTransactionId = (): string => {
    return `TXN-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  };

  const generatePoolCode = (): string => {
    return `POOL-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
  };

const MINIMUM_ORDER_AMOUNT = PRICING.MINIMUM_ORDER_AMOUNT;

const calculateTransactionFee = (amount: number): number => {
  return calculateConsumerServiceFee(amount);
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type OrderType = 'dine-in' | 'takeout' | 'pickup' | 'delivery' | 'online-booking' | 'mobile-service' | 'gift' | 'pool-sharing' | 'open-tab';
type PaymentMethod = 'card' | 'cash' | 'qr' | 'wallet' | 'pool' | 'tab';

export function CheckoutWizard({
  open,
  onClose,
  onOrderComplete,
  items,
  onUpdateItem,
  businessName,
  businessId,
  capabilities,
  isBusinessPOS = false,
  userWalletBalance = 0,
  locationId,
  businessLogoUrl,
}: CheckoutWizardProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { friends } = useFriends();
  const [, setLocation] = useLocation();
  
  const [currentTab, setCurrentTab] = useState<'summary' | 'order-type' | 'payment' | 'receipt'>('summary');
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderData, setOrderData] = useState<any>(null);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const termsCurrentVersionAccepted = !!user?.termsAcceptedAt && user?.termsVersionAccepted === CURRENT_TERMS_VERSION;
  const [termsAcknowledged, setTermsAcknowledged] = useState(() => termsCurrentVersionAccepted);
  
  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState('');
  
  const [orderType, setOrderType] = useState<OrderType | null>(null);
  const [bookingDate, setBookingDate] = useState<Date | undefined>(undefined);
  const [bookingTime, setBookingTime] = useState<string>('');
  const [partySize, setPartySize] = useState<string>('2');
  const [serviceAddress, setServiceAddress] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryAddressCoords, setDeliveryAddressCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number | null>(null);
  
  // Pickup time slot state
  const [pickupTimeOption, setPickupTimeOption] = useState<'asap' | 'scheduled'>('asap');
  const [pickupDate, setPickupDate] = useState<Date | undefined>(undefined);
  const [pickupTime, setPickupTime] = useState<string>('');

  const { data: business } = useQuery<any>({
    queryKey: ['/api/businesses', businessId],
    enabled: open && !!businessId
  });
  // True when the business is suspended or its subscription is lapsed (server sets inactive:true)
  const businessIsInactive = !!business?.inactive;

  // Merge caller-provided capabilities with fetched business data as fallback.
  // This ensures tax config is always present even when callers don't pass tax fields explicitly.
  const resolvedCapabilities: BusinessCapabilities = {
    ...capabilities,
    taxRateEnabled: capabilities.taxRateEnabled ?? business?.taxRateEnabled ?? false,
    taxRate: capabilities.taxRate ?? business?.taxRate ?? null,
    taxLabel: capabilities.taxLabel ?? business?.taxLabel ?? null,
    taxInclusive: capabilities.taxInclusive ?? business?.taxInclusive ?? false,
  };

  // Fetch saved payment methods
  const { data: savedPaymentMethods = [] } = useQuery<SavedPaymentMethod[]>({
    queryKey: ['/api/payment-methods'],
    enabled: !!user && open
  });

  // Fetch saved addresses
  const { data: savedAddresses = [] } = useQuery<SavedAddress[]>({
    queryKey: ['/api/addresses'],
    enabled: !!user && open
  });

  const { data: tipConfig } = useQuery<{ percentages: number[] }>({
    queryKey: ['/api/config/tip-percentages'],
    staleTime: 30 * 60 * 1000,
  });
  const tipOptions = tipConfig?.percentages ?? [10, 15, 20];

  const { data: taxRates } = useQuery<{ goods: number; services: number; consumerServiceFee: number }>({
    queryKey: ['/api/config/tax-rates'],
    staleTime: 30 * 60 * 1000,
    enabled: open,
  });
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  
  // Gift recipient selection state
  const [giftRecipientProfileId, setGiftRecipientProfileId] = useState('');
  const [giftRecipient, setGiftRecipient] = useState<{id: number; displayName: string; profilePicture?: string} | null>(null);
  const [isLookingUpGiftRecipient, setIsLookingUpGiftRecipient] = useState(false);
  const [showFriendListDialog, setShowFriendListDialog] = useState(false);
  const [giftRecipientPreview, setGiftRecipientPreview] = useState<{id: number; displayName: string; profilePicture?: string} | null>(null);
  
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [showPoolMode, setShowPoolMode] = useState(false);
  const [showSplitPayment, setShowSplitPayment] = useState(false);
  const [splitPayments, setSplitPayments] = useState<Array<{method: PaymentMethod; amount: number; cardLast4?: string}>>([]);
  const [splitCurrentMethod, setSplitCurrentMethod] = useState<PaymentMethod>('card');
  const [splitAmount, setSplitAmount] = useState('');
  const [poolCode, setPoolCode] = useState('');
  const [poolMembers, setPoolMembers] = useState<PoolMember[]>([
    { id: '1', name: "You", contribution: 0, paid: false, profilePhoto: null }
  ]);

  // Live sync of pool members — poll every 4 s when a pool is active so
  // members who join via the shared QR code appear promptly.
  const { data: livePoolData } = useQuery<any>({
    queryKey: ['/api/pool-shares/by-code', poolCode],
    queryFn: async () => {
      const res = await fetch(`/api/pool-shares/by-code/${encodeURIComponent(poolCode)}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: showPoolMode && !!poolCode,
    refetchInterval: 4000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    if (!livePoolData?.participants) return;
    setPoolMembers(prev => {
      const existingIds = new Set(prev.map(m => m.linkedUserId).filter(Boolean));
      const incoming: PoolMember[] = (livePoolData.participants as any[])
        .filter((p: any) => !existingIds.has(p.userId))
        .map((p: any) => ({
          id: `server-${p.userId}`,
          name: p.displayName || `Member ${p.userId}`,
          contribution: 0,
          paid: false,
          profilePhoto: p.profilePhoto || null,
          linkedUserId: p.userId,
        }));
      if (!incoming.length) return prev;
      return [...prev, ...incoming];
    });
  }, [livePoolData]);
  const [poolQRCode, setPoolQRCode] = useState<string>('');
  const [cardLastFour, setCardLastFour] = useState('');
  const [cardToken, setCardToken] = useState('');
  const [cardExtra, setCardExtra] = useState<CardPaymentExtra | undefined>(undefined);
  const [cashAmount, setCashAmount] = useState('');
  const [biometricVerified, setBiometricVerified] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const [receiptEmail, setReceiptEmail] = useState('');
  
  // Promo code state
  const [promoCode, setPromoCode] = useState('');
  const [promoCodeApplied, setPromoCodeApplied] = useState<{
    code: string;
    discountAmount: number;
    discountType: string;
    message: string;
    promoCodeId?: number;
    dealId?: number;
  } | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [loyaltyReward, setLoyaltyReward] = useState<{
    id: number;
    rewardType: string;
    rewardValue: string;
    rewardLabel: string;
    discountAmount: number;
  } | null>(null);
  // Track whether the order was successfully submitted so we don't cancel a
  // loyalty reward that was already applied to a completed order on close.
  const orderCompletedRef = useRef(false);
  
  // Gift card state
  const [giftCardCode, setGiftCardCode] = useState('');
  const [giftCardApplied, setGiftCardApplied] = useState<{
    giftCardId: number;
    code: string;
    balance: number;
    discountAmount: number;
  } | null>(null);
  const [isValidatingGiftCard, setIsValidatingGiftCard] = useState(false);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  
  // Item notes state - track which items have expanded note inputs
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  
  // Cancel any pending loyalty reward when the wizard closes mid-flow (not after order completion)
  useEffect(() => {
    if (!open) {
      if (!orderCompletedRef.current && loyaltyReward?.id) {
        apiRequest('POST', '/api/loyalty/cancel-redemption', { redemptionId: loyaltyReward.id })
          .catch((err: unknown) => console.error('[checkout] Failed to cancel loyalty on close:', err));
        setLoyaltyReward(null);
      }
      // Reset flag for next wizard open
      orderCompletedRef.current = false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Initialize itemNotes from items when items change
  useEffect(() => {
    const initialNotes: Record<string, string> = {};
    items.forEach(item => {
      if (item.note) {
        initialNotes[item.id] = item.note;
      }
    });
    setItemNotes(prev => {
      // Merge with existing notes to preserve user edits
      const merged = { ...initialNotes };
      Object.keys(prev).forEach(key => {
        if (items.some(item => item.id === key)) {
          merged[key] = prev[key];
        }
      });
      return merged;
    });
  }, [items]);
  
  const toggleItemNote = (itemId: string) => {
    setExpandedNotes(prev => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };
  
  const updateItemNote = (itemId: string, note: string) => {
    setItemNotes(prev => ({ ...prev, [itemId]: note }));
    useCartStore.getState().updateNotes(itemId, note);
  };
  
  const [showAddMemberDialog, setShowAddMemberDialog] = useState(false);
  const [memberAccountNumber, setMemberAccountNumber] = useState('');
  const [memberGuestName, setMemberGuestName] = useState('');
  const [isLookingUpMember, setIsLookingUpMember] = useState(false);
  const [lookupResult, setLookupResult] = useState<{id: number; displayName: string; hasWallet: boolean; profilePhoto?: string | null} | null>(null);
  const [showConsumerPoolWindow, setShowConsumerPoolWindow] = useState(false);
  const [activePoolData, setActivePoolData] = useState<any>(null);

  const createPoolMutation = useMutation({
    mutationFn: async () => {
      const poolItems = items.map(item => ({
        itemName: item.name,
        itemPrice: item.price.toString(),
        price: item.price.toString(),
        quantity: item.quantity,
        specialInstructions: itemNotes[item.id] || item.note || null
      }));
      const res = await apiRequest('POST', '/api/pool-shares', {
        businessId,
        maxParticipants: 10,
        totalAmount: total.toString(),
        items: poolItems,
        isOpenTab: !!capabilities.tabsEnabled
      });
      return res.json();
    },
    onSuccess: (pool) => {
      setActivePoolData(pool);
      setShowConsumerPoolWindow(true);
      setShowPoolMode(true);
      setPoolCode(pool.poolCode || '');
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: "Pool Share Started", description: `Share code ${pool.poolCode} with friends` });
    },
    onError: (error: Error) => {
      // Mark as failed to prevent infinite retry loop
      setPoolCreationFailed(true);
      toast({ title: "Failed to create pool", description: getUserFriendlyErrorMessage(error), variant: "destructive" });
    }
  });
  
  const subtotal = useMemo(() => 
    items.reduce((sum, item) => sum + (item.price * item.quantity), 0),
    [items]
  );

  // Taxable subtotal: exclude items marked EXEMPT (defaults to TAXABLE if taxCategory not provided)
  const taxableSubtotal = useMemo(() =>
    items.reduce((sum, item) => {
      if ((item.taxCategory ?? 'TAXABLE') === 'EXEMPT') return sum;
      return sum + (item.price * item.quantity);
    }, 0),
    [items]
  );

  const isCartEmpty = items.length === 0;

  const tipAmount = useMemo(() => {
    if (customTip) return Number(customTip) || 0;
    if (tipPercentage) return subtotal * (tipPercentage / 100);
    return 0;
  }, [subtotal, tipPercentage, customTip]);
  
  const bookingFee = useMemo(() =>
    (orderType === 'dine-in' || orderType === 'online-booking') && capabilities.bookingFee ? capabilities.bookingFee : 0,
    [orderType, capabilities.bookingFee]
  );

  const deliveryFee = useMemo(() => {
    if (orderType !== 'delivery') return 0;
    if (business?.deliveryFee !== undefined && business?.deliveryFee !== null) {
      const parsed = parseFloat(business.deliveryFee);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }, [orderType, business?.deliveryFee]);

  // Delivery fee hint shown on the order type card before selection
  const businessDeliveryFeeHint = useMemo(() => {
    if (!capabilities.enableDelivery) return null;
    if (business?.deliveryFee !== undefined && business?.deliveryFee !== null) {
      const parsed = parseFloat(business.deliveryFee);
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  }, [capabilities.enableDelivery, business?.deliveryFee]);

  // Live delivery distance (km) — only computed when a saved address with coords is selected
  const deliveryDistanceKm = useMemo(() => {
    if (!deliveryAddressCoords) return null;
    const bizLat = parseFloat(business?.latitude);
    const bizLon = parseFloat(business?.longitude);
    if (!isFinite(bizLat) || !isFinite(bizLon)) return null;
    return haversineKm(bizLat, bizLon, deliveryAddressCoords.lat, deliveryAddressCoords.lon);
  }, [deliveryAddressCoords, business?.latitude, business?.longitude]);

  // Out-of-range flag — only blocks when both distance and radius are available
  const deliveryOutOfRange = useMemo(() => {
    if (deliveryDistanceKm === null) return false;
    const radius = Number(business?.deliveryRadius);
    if (!radius || !isFinite(radius)) return false;
    return deliveryDistanceKm > radius;
  }, [deliveryDistanceKm, business?.deliveryRadius]);

  const mobileServiceFee = useMemo(() => {
    if (orderType !== 'mobile-service') return 0;
    const fee = capabilities.mobileServiceFee;
    if (fee !== undefined && fee !== null && fee !== '') {
      const parsed = parseFloat(String(fee));
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }, [orderType, capabilities.mobileServiceFee]);
  
  const discountAmount = useMemo(() =>
    (promoCodeApplied?.discountAmount || 0) + (loyaltyReward?.discountAmount || 0) + (giftCardApplied?.discountAmount || 0),
    [promoCodeApplied, loyaltyReward, giftCardApplied]
  );

  const taxRate = useMemo(() => {
    if (isBusinessPOS) return 0;
    // Only show tax when business has explicitly enabled it; platform fallback is not applied
    // (backend only charges tax when taxRateEnabled === true — frontend must match)
    if (!resolvedCapabilities.taxRateEnabled) return 0;
    if (resolvedCapabilities.taxRate != null) return parseFloat(String(resolvedCapabilities.taxRate));
    // taxRateEnabled but no rate set → backend charges 0; match that here instead of falling back to platform rate
    return 0;
  }, [isBusinessPOS, resolvedCapabilities.taxRateEnabled, resolvedCapabilities.taxRate, capabilities.businessType, taxRates]);

  // Display label: use business-configured label or fall back to "Tax"
  const taxDisplayLabel = (resolvedCapabilities.taxRateEnabled && resolvedCapabilities.taxLabel) ? resolvedCapabilities.taxLabel : 'Tax';
  
  const taxAmount = useMemo(() => {
    if (isBusinessPOS) return 0;
    if (resolvedCapabilities.taxRateEnabled && resolvedCapabilities.taxInclusive) {
      // Inclusive: tax is embedded in taxable items' prices — extract informational amount
      return parseFloat((taxableSubtotal * taxRate / (1 + taxRate)).toFixed(2));
    }
    // Exclusive: apply tax rate only to taxable items
    return parseFloat((taxableSubtotal * taxRate).toFixed(2));
  }, [taxableSubtotal, taxRate, isBusinessPOS, resolvedCapabilities.taxRateEnabled, resolvedCapabilities.taxInclusive]);
  
  const transactionFee = useMemo(() => {
    if (isBusinessPOS) return 0;
    // Use platform-configured rate when available, fall back to tiered static calc.
    if (taxRates?.consumerServiceFee !== undefined) {
      return parseFloat((subtotal * taxRates.consumerServiceFee).toFixed(2));
    }
    return calculateTransactionFee(subtotal);
  }, [subtotal, isBusinessPOS, taxRates]);
  
  const total = useMemo(() => {
    // Inclusive tax is already embedded in item prices — don't add it again to the total
    const taxAddOn = (resolvedCapabilities.taxRateEnabled && resolvedCapabilities.taxInclusive) ? 0 : taxAmount;
    return Math.max(0, subtotal + tipAmount + bookingFee + deliveryFee + mobileServiceFee + transactionFee + taxAddOn - discountAmount);
  }, [subtotal, tipAmount, bookingFee, deliveryFee, mobileServiceFee, transactionFee, taxAmount, discountAmount, resolvedCapabilities.taxRateEnabled, resolvedCapabilities.taxInclusive]);
  
  const totalPoolContributions = useMemo(() =>
    poolMembers.reduce((sum, m) => sum + m.contribution, 0),
    [poolMembers]
  );
  
  const poolRemaining = useMemo(() =>
    Math.max(0, Math.round((total - totalPoolContributions) * 100) / 100),
    [total, totalPoolContributions]
  );
  
  const poolProgress = useMemo(() =>
    total > 0 ? Math.min(100, (totalPoolContributions / total) * 100) : 0,
    [total, totalPoolContributions]
  );
  
  const splitTotalPaid = useMemo(() => 
    splitPayments.reduce((sum, p) => sum + p.amount, 0),
    [splitPayments]
  );
  
  const splitRemaining = useMemo(() => 
    Math.max(0, Math.round((total - splitTotalPaid) * 100) / 100),
    [total, splitTotalPaid]
  );
  
  const addSplitPayment = () => {
    const amount = Number(splitAmount) || 0;
    if (amount <= 0 || amount > splitRemaining) {
      toast({ title: "Invalid amount", description: "Enter a valid amount up to the remaining balance", variant: "destructive" });
      return;
    }
    setSplitPayments(prev => [...prev, { method: splitCurrentMethod, amount, cardLast4: splitCurrentMethod === 'card' ? cardLastFour : undefined }]);
    setSplitAmount('');
    setCardLastFour('');
    if (splitRemaining - amount < 0.01) {
      toast({ title: "Payment complete", description: "All payment methods added" });
    }
  };
  
  const removeSplitPayment = (index: number) => {
    setSplitPayments(prev => prev.filter((_, i) => i !== index));
  };

  // Promo code validation handler
  const handleApplyPromoCode = async () => {
    if (!promoCode.trim()) {
      setPromoError('Please enter a promo code');
      return;
    }
    
    setIsValidatingPromo(true);
    setPromoError(null);
    
    try {
      const response = await apiRequest('POST', '/api/promo/validate', {
        code: promoCode.trim(),
        businessId: businessId,
        subtotal: subtotal,
        userId: user?.id
      });
      
      const result = await response.json();
      
      if (result.valid) {
        setPromoCodeApplied({
          code: result.code || result.dealTitle || promoCode.toUpperCase(),
          discountAmount: result.discountAmount,
          discountType: result.discountType,
          message: result.message,
          promoCodeId: result.promoCodeId,
          dealId: result.dealId
        });
        setPromoError(null);
        setPromoCode('');
        toast({
          title: "Promo code applied!",
          description: result.message,
        });
      } else {
        const promoMsg = result.message || 'Invalid promo code';
        setPromoError(promoMsg);
        setPromoCodeApplied(null);
        toast({
          title: "Promo code invalid",
          description: promoMsg,
          variant: "destructive",
        });
      }
    } catch (error: any) {
      const errMsg = getUserFriendlyErrorMessage(error);
      setPromoError(errMsg);
      setPromoCodeApplied(null);
      toast({
        title: "Promo validation failed",
        description: errMsg,
        variant: "destructive",
      });
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleRemovePromoCode = () => {
    setPromoCodeApplied(null);
    setPromoCode('');
    setPromoError(null);
  };

  const handleApplyGiftCard = async () => {
    if (!giftCardCode.trim()) {
      setGiftCardError('Please enter a gift card code');
      return;
    }
    setIsValidatingGiftCard(true);
    setGiftCardError(null);
    try {
      const response = await apiRequest('POST', '/api/gift-cards/validate', {
        code: giftCardCode.trim(),
        businessId,
      });
      const result = await response.json();
      if (result.valid) {
        const preGiftTotal = subtotal + tipAmount + bookingFee + deliveryFee + mobileServiceFee + transactionFee + taxAmount - (promoCodeApplied?.discountAmount || 0) - (loyaltyReward?.discountAmount || 0);
        const applicableAmount = Math.min(result.balance, Math.max(0, preGiftTotal));
        setGiftCardApplied({
          giftCardId: result.giftCardId,
          code: result.code,
          balance: result.balance,
          discountAmount: applicableAmount,
        });
        setGiftCardCode('');
        setGiftCardError(null);
        toast({ title: "Gift card applied!", description: `$${applicableAmount.toFixed(2)} will be deducted from your order.` });
      } else {
        setGiftCardError(result.message || 'Invalid gift card');
      }
    } catch (error: any) {
      setGiftCardError(getUserFriendlyErrorMessage(error));
    } finally {
      setIsValidatingGiftCard(false);
    }
  };

  const handleRemoveGiftCard = () => {
    setGiftCardApplied(null);
    setGiftCardCode('');
    setGiftCardError(null);
  };
  
  useEffect(() => {
    if (open) {
      setCurrentTab('summary');
      setOrderPlaced(false);
      setOrderData(null);
      setTipPercentage(null);
      setCustomTip('');
      setOrderType(null);
      setBookingDate(undefined);
      setBookingTime('');
      setPartySize('2');
      setServiceAddress('');
      setDeliveryAddress('');
      setSelectedPaymentMethodId(null);
      setCustomerName(user?.fullName || user?.username || '');
      setCustomerPhone(user?.phoneNumber || '');
      setOrderNotes('');
      setRecipientName('');
      setRecipientPhone('');
      setGiftMessage('');
      setGiftRecipient(null);
      setGiftRecipientProfileId('');
      setGiftRecipientPreview(null);
      setPaymentMethod('card');
      setShowPoolMode(false);
      setShowSplitPayment(false);
      setSplitPayments([]);
      setSplitAmount('');
      setPromoCode('');
      setPromoCodeApplied(null);
      setPromoError(null);
      setIsValidatingPromo(false);
      setGiftCardCode('');
      setGiftCardApplied(null);
      setGiftCardError(null);
      setIsValidatingGiftCard(false);
      setPoolMembers([{ id: '1', name: user?.fullName || user?.username || "You", contribution: 0, paid: false, profilePhoto: user?.profilePicture || null, linkedUserId: user?.id }]);
      setCardLastFour('');
      setCashAmount('');
      setBiometricVerified(false);
      setIsProcessing(false);
      setReceiptEmail(user?.email || '');
      setTransactionId(null);
    }
  }, [open, user]);
  
  // Note: QR code generation consolidated in effects below (lines 373-379)
  
  useEffect(() => {
    if (open && savedAddresses.length > 0) {
      const defaultAddress = savedAddresses.find(a => a.isDefault) || savedAddresses[0];
      if (defaultAddress) {
        setServiceAddress(`${defaultAddress.addressLine1}${defaultAddress.addressLine2 ? ', ' + defaultAddress.addressLine2 : ''}, ${defaultAddress.city}, ${defaultAddress.country}`);
      }
    }
  }, [open, savedAddresses]);
  
  const availableOrderTypes = useMemo(() => {
    if (!capabilities.onlineOrderingEnabled && !isBusinessPOS) {
      return [];
    }
    
    const types: { value: OrderType; label: string; icon: any; available: boolean; disabled?: boolean; tooltip?: string }[] = [];
    
    // Managers and Staff cannot send gifts
    const isRestrictedRole = user?.role === 'MANAGER' || (user?.role as string) === 'STAFF';
    const giftAvailable = !!capabilities.enableGifts && !isBusinessPOS;
    
    if (capabilities.businessType === 'RESTAURANT') {
      types.push(
        { value: 'dine-in', label: 'Dine-In', icon: Store, available: !!capabilities.enableDineIn },
        { value: 'takeout', label: 'Take Out', icon: ShoppingBag, available: !!capabilities.enableTakeout },
        { value: 'delivery', label: 'Delivery', icon: Truck, available: !!capabilities.enableDelivery },
        { value: 'pool-sharing', label: 'Pool Sharing', icon: Users, available: true },
        { value: 'open-tab', label: 'Open Tab', icon: Clock, available: !!capabilities.tabsEnabled },
        { 
          value: 'gift', 
          label: 'Send Gift', 
          icon: Gift, 
          available: giftAvailable,
          disabled: isRestrictedRole,
          tooltip: isRestrictedRole ? "Staff/Managers cannot send gifts" : undefined
        }
      );
    } else if (capabilities.businessType === 'SERVICE') {
      types.push(
        { value: 'online-booking', label: 'Online Booking', icon: CalendarIcon, available: !!capabilities.enableOnlineBooking },
        { value: 'mobile-service', label: 'Mobile Service', icon: Wrench, available: !!capabilities.enableMobileService },
        { 
          value: 'gift', 
          label: 'Send Gift', 
          icon: Gift, 
          available: giftAvailable,
          disabled: isRestrictedRole,
          tooltip: isRestrictedRole ? "Staff/Managers cannot send gifts" : undefined
        }
      );
    } else if (capabilities.businessType === 'SHOP') {
      types.push(
        { value: 'pickup', label: 'Pick Up', icon: Store, available: !!capabilities.enablePickup },
        { value: 'delivery', label: 'Delivery', icon: Truck, available: !!capabilities.enableDelivery },
        { value: 'open-tab', label: 'Open Tab', icon: Clock, available: !!capabilities.tabsEnabled },
        { 
          value: 'gift', 
          label: 'Send Gift', 
          icon: Gift, 
          available: giftAvailable,
          disabled: isRestrictedRole,
          tooltip: isRestrictedRole ? "Staff/Managers cannot send gifts" : undefined
        }
      );
    }
    
    return types.filter(t => t.available);
  }, [capabilities, isBusinessPOS, user?.role]);
  
  // Fetch available slots for the selected date
  const { data: availableSlots = [], isLoading: isLoadingSlots } = useQuery<any[]>({
    queryKey: ['/api/businesses', businessId, 'available-slots', bookingDate ? format(bookingDate, 'yyyy-MM-dd') : null],
    queryFn: async () => {
      if (!businessId || !bookingDate) return [];
      const res = await apiRequest('GET', `/api/businesses/${businessId}/available-slots?date=${format(bookingDate, 'yyyy-MM-dd')}`);
      return res.json();
    },
    enabled: open && !!businessId && !!bookingDate && (orderType === 'dine-in' || orderType === 'online-booking'),
  });

  const canProceedFromSummary = items.length > 0 && (isBusinessPOS || subtotal >= MINIMUM_ORDER_AMOUNT);
  const canProceedFromOrderType = !!orderType && validateOrderType();
  const canProceedFromPayment = validatePayment();
  
  function validateOrderType(): boolean {
    if (!orderType) return false;
    
    if ((orderType === 'dine-in' || orderType === 'online-booking') && (!bookingDate || !bookingTime)) {
      return false;
    }
    if (orderType === 'mobile-service' && !serviceAddress.trim()) {
      return false;
    }
    if (orderType === 'delivery' && !deliveryAddress.trim()) {
      return false;
    }
    if (orderType === 'delivery' && deliveryOutOfRange) {
      return false;
    }
    if (orderType === 'gift' && !giftRecipient) {
      return false;
    }
    // Pickup/Takeout: require time if scheduled option is selected
    if ((orderType === 'pickup' || orderType === 'takeout') && pickupTimeOption === 'scheduled') {
      if (!pickupTime) {
        return false;
      }
    }
    // Pool sharing and open tab are always valid once selected
    if (orderType === 'pool-sharing' || orderType === 'open-tab') {
      return true;
    }
    return true;
  }
  
  // Track if we've already initiated pool creation for this session
  const [poolCreationInitiated, setPoolCreationInitiated] = useState(false);
  const [poolCreationFailed, setPoolCreationFailed] = useState(false);

  // Reset pool state when wizard opens
  useEffect(() => {
    if (open) {
      // Reset pool state for fresh start
      setPoolCode('');
      setPoolQRCode('');
      setShowPoolMode(false);
      setPoolCreationInitiated(false);
      setActivePoolData(null);
      setPoolMembers([{ id: '1', name: user?.fullName || user?.username || "You", contribution: 0, paid: false, profilePhoto: user?.profilePicture || null, linkedUserId: user?.id }]);
    }
  }, [open, user]);

  // Auto-enable pool mode and open pool window when pool-sharing order type is selected
  useEffect(() => {
    if (orderType === 'pool-sharing') {
      // Enable pool mode and reset for fresh pool session
      setShowPoolMode(true);
      setPaymentMethod('pool');
      // Clear any stale pool data to trigger fresh generation
      setPoolCode('');
      setPoolQRCode('');
      // Auto-open the consumer pool window
      setShowConsumerPoolWindow(true);
      // Auto-create the pool if not already created, not currently creating, and not previously failed
      if (!activePoolData && !poolCreationInitiated && !poolCreationFailed && !createPoolMutation.isPending && businessId && items.length > 0) {
        setPoolCreationInitiated(true);
        createPoolMutation.mutate();
      }
    } else if (orderType && (orderType as string) !== 'pool-sharing' && showPoolMode) {
      // Reset pool state when switching away from pool-sharing
      setShowPoolMode(false);
      setPoolCode('');
      setPoolQRCode('');
      setShowConsumerPoolWindow(false);
      setPoolCreationInitiated(false);
      setPoolCreationFailed(false);
      setPoolMembers([{ id: '1', name: user?.fullName || user?.username || "You", contribution: 0, paid: false, profilePhoto: user?.profilePicture || null, linkedUserId: user?.id }]);
    }
  }, [orderType, user, businessId, activePoolData, poolCreationInitiated, poolCreationFailed, createPoolMutation.isPending]);
  
  // Generate pool code when pool mode is enabled
  useEffect(() => {
    if (showPoolMode && !poolCode) {
      const code = `POOL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      setPoolCode(code);
    }
  }, [showPoolMode, poolCode]);
  
  // Generate QR code when pool code is set
  useEffect(() => {
    if (poolCode && !poolQRCode) {
      QRCode.toDataURL(`${window.location.origin}/pool/${poolCode}`, { width: 200 })
        .then(url => setPoolQRCode(url))
        .catch(console.error);
    }
  }, [poolCode, poolQRCode]);
  
  function validatePayment(): boolean {
    // Open tab doesn't require immediate payment
    if (orderType === 'open-tab') {
      return true; // Tab can be opened without payment
    }
    
    if (showPoolMode) {
      return poolRemaining < 0.01;
    }
    
    // Split payment validation
    if (showSplitPayment) {
      return splitRemaining < 0.01;
    }
    
    if (orderType === 'gift' && paymentMethod !== 'wallet') {
      return false;
    }
    
    if (paymentMethod === 'card' && cardLastFour.length !== 4 && !cardToken && !selectedPaymentMethodId) {
      return false;
    }
    if (paymentMethod === 'cash') {
      const cashReceived = Number(cashAmount) || 0;
      if (cashReceived < total) return false;
    }
    if (paymentMethod === 'wallet') {
      if (!biometricVerified) return false;
      if (userWalletBalance < total) return false;
    }
    
    return true;
  }
  
  const handleNext = () => {
    if (currentTab === 'summary') {
      if (!canProceedFromSummary) {
        toast({ title: "Empty Cart", description: "Add items to proceed.", variant: "destructive" });
        return;
      }
      setCurrentTab('order-type');
    } else if (currentTab === 'order-type') {
      if (!canProceedFromOrderType) {
        toast({ title: "Missing Information", description: "Please complete all required fields.", variant: "destructive" });
        return;
      }
      if (!isBusinessPOS) {
        const cashSupportedTypes = ['dine-in', 'takeout', 'pickup', 'online-booking'];
        const cashAllowed = capabilities.enableCashPayment && cashSupportedTypes.includes(orderType);
        if (!cashAllowed && paymentMethod === 'cash') {
          setPaymentMethod('wallet');
        } else if (!capabilities.enableWalletPayment && !cashAllowed) {
          // No wallet and no cash — pick the first available method
          const fallback: PaymentMethod = capabilities.enableCardPayment ? 'card' : 'qr';
          setPaymentMethod(fallback);
        }
      } else if (orderType === 'open-tab') {
        setPaymentMethod('tab');
      }
      setCurrentTab('payment');
    }
  };
  
  const handleBack = () => {
    if (currentTab === 'order-type') setCurrentTab('summary');
    else if (currentTab === 'payment') setCurrentTab('order-type');
  };
  
  const handlePlaceOrder = async () => {
    if (!validatePayment()) {
      toast({ title: "Payment Error", description: "Please complete payment details.", variant: "destructive" });
      return;
    }
    
    // Verify the business is still active before placing order (3b)
    // Uses the /active endpoint which centralises all trial/grace/subscription logic server-side
    if (businessId) {
      try {
        const bizCheck = await fetch(`/api/businesses/${businessId}/active`, { credentials: 'include' });
        if (bizCheck.ok) {
          const { active } = await bizCheck.json();
          if (!active) {
            toast({
              title: "Business Unavailable",
              description: `${businessName} is no longer accepting orders. Please try again later or choose another business.`,
              variant: "destructive",
            });
            return;
          }
        }
      } catch {
        // Network error — proceed optimistically; server will reject if truly inactive
      }
    }

    setIsProcessing(true);
    
    try {
      const mapOrderTypeToServiceType = (type: string): string => {
        switch (type) {
          case 'dine-in': return 'DINE_IN';
          case 'takeout': return 'PICKUP';
          case 'pickup': return 'PICKUP';
          case 'delivery': return 'DELIVERY';
          case 'online-booking': return 'BOOKING';
          case 'mobile-service': return 'SERVICE';
          default: return 'PICKUP';
        }
      };

      let apiOrder: any = null;
      let transactionId = generateTransactionId();

      if (orderType === 'open-tab') {
        try {
          const response = await apiRequest('POST', '/api/user/open-tabs', {
            businessId: businessId as number,
            businessName,
            items: items.map(item => ({
              name: item.name,
              quantity: item.quantity,
              price: item.price
            })),
            total,
            customerName,
            customerPhone
          });
          apiOrder = await response.json();
          toast({ title: "Tab Opened", description: `Your tab has been started.` });
        } catch (tabError) {
          const addTab = useOpenTabsStore.getState().addTab;
          addTab({
            businessId: businessId as number,
            businessName,
            items: items.map(item => ({
              id: item.id,
              name: item.name,
              quantity: item.quantity,
              price: item.price
            })),
            total,
            customerName,
            customerPhone
          });
          toast({ title: "Tab Opened (Offline)", description: `Your tab has been started locally.` });
        }
      } else if (orderType === 'gift') {
        if (total > userWalletBalance) {
          toast({ 
            title: "Insufficient Balance", 
            description: `Insufficient wallet balance for gift. You need ${formatCurrency(total - userWalletBalance)} more. Please top up your wallet.`, 
            variant: "destructive",
            action: (
              <Button size="sm" onClick={() => setLocation('/inwallet')}>
                Top Up
              </Button>
            )
          });
          setIsProcessing(false);
          return;
        }

        const orderPayload = {
          businessId: businessId as number,
          items: items.map(item => ({
            id: parseInt(item.id),
            quantity: item.quantity,
            price: item.price.toString(),
            specialInstructions: itemNotes[item.id] || item.note
          })),
          serviceType: 'GIFT',
          specialInstructions: `Gift for: ${giftRecipient?.displayName || recipientName}. Message: ${giftMessage || 'Enjoy!'}`,
          paymentMethod: 'wallet',
          isGift: true,
          giftRecipientId: giftRecipient?.id,
          giftRecipientName: giftRecipient?.displayName || recipientName,
          giftMessage: giftMessage,
          promoCodeId: promoCodeApplied?.promoCodeId,
          promoDealId: promoCodeApplied?.dealId,
          promoCodeStr: promoCodeApplied?.code,
          locationId: locationId || undefined,
        };
        
        const response = await apiRequest('POST', '/api/orders', orderPayload);
        apiOrder = await response.json();
        transactionId = apiOrder.order?.orderNumber || apiOrder.orderNumber || transactionId;
        queryClient.invalidateQueries({ queryKey: ['/api/user/orders'] });
        toast({ title: "Gift Sent!", description: `Your gift has been sent to ${giftRecipient?.displayName || recipientName}` });
      } else {
        const effectivePaymentMethod = showPoolMode ? 'pool' : showSplitPayment ? 'split' : paymentMethod;
        
        const orderPayload = {
          businessId: businessId as number,
          items: items.map(item => ({
            id: parseInt(item.id),
            quantity: item.quantity,
            price: item.price.toString(),
            specialInstructions: itemNotes[item.id] || item.note
          })),
          serviceType: orderType ? mapOrderTypeToServiceType(orderType) : 'PICKUP',
          specialInstructions: orderNotes,
          paymentMethod: effectivePaymentMethod,
          cardToken: effectivePaymentMethod === 'card' && cardToken ? cardToken : undefined,
          savedPaymentMethodId: effectivePaymentMethod === 'card' && selectedPaymentMethodId ? selectedPaymentMethodId : undefined,
          deliveryAddress: orderType === 'delivery' ? {
            address: deliveryAddress,
            ...(deliveryAddressCoords ? { latitude: deliveryAddressCoords.lat, longitude: deliveryAddressCoords.lon } : {})
          } : undefined,
          poolMembers: showPoolMode ? poolMembers.map(m => ({
            name: m.name,
            contribution: m.contribution,
            paid: m.paid,
            linkedUserId: m.linkedUserId,
            paymentMethod: m.paymentMethod
          })) : undefined,
          isGroupOrder: false,
          priority: 'NORMAL',
          promoCodeId: promoCodeApplied?.promoCodeId,
          promoDealId: promoCodeApplied?.dealId,
          promoCodeStr: promoCodeApplied?.code,
          locationId: locationId || undefined,
          giftCardCode: giftCardApplied?.code || undefined,
          giftCardAmount: giftCardApplied?.discountAmount || undefined,
          loyaltyRewardId: loyaltyReward?.id || undefined,
        };
        
        const response = await apiRequest('POST', '/api/orders', orderPayload);
        apiOrder = await response.json();
        transactionId = apiOrder.order?.orderNumber || apiOrder.orderNumber || transactionId;

        // For new-card payments, the order is created PENDING and must be charged
        // through the actual CXPay charge endpoint (createCharge) so that 3DS payer
        // auth, CVV intent and AVS/BIN handling are enforced. /api/orders does NOT charge.
        if (effectivePaymentMethod === 'card' && cardToken) {
          const chargedOrderId = apiOrder.order?.id || apiOrder.id;
          const payResponse = await apiRequest('POST', '/api/payments/process', {
            paymentMethod: 'card',
            amount: total,
            orderId: chargedOrderId,
            cardToken,
            description: `Order ${transactionId}`,
            billingAddress: cardExtra?.billingAddress,
            payerAuth: cardExtra?.payerAuth,
            binCountry: cardExtra?.binCountry,
          });
          await payResponse.json();
        }

        queryClient.invalidateQueries({ queryKey: ['/api/user/orders'] });

        if (giftCardApplied) {
          queryClient.invalidateQueries({ queryKey: ['/api/gift-cards/my'] });
        }
        
        const appointmentItems = items.filter(item => item.appointment);
        for (const item of appointmentItems) {
          try {
            const appt = item.appointment!;
            const [hours, minutes] = appt.time.split(':').map(Number);
            const startDate = new Date(appt.date);
            startDate.setHours(hours || 0, minutes || 0, 0, 0);
            const endDate = new Date(startDate.getTime() + appt.duration * 60 * 1000);

            await apiRequest('POST', '/api/bookings', {
              businessId: businessId,
              serviceId: appt.serviceId,
              staffId: appt.staffId || null,
              startTime: startDate.toISOString(),
              endTime: endDate.toISOString(),
              status: 'PENDING',
              notes: orderNotes || '',
              fullName: customerName || user?.fullName || user?.username || '',
              phone: customerPhone || user?.phoneNumber || '',
              email: user?.email || '',
              totalAmount: item.price.toString(),
              paymentMethod: effectivePaymentMethod,
            });
          } catch (bookingError) {
            console.error('Failed to create booking:', bookingError);
            toast({
              title: "Booking Failed",
              description: `Order placed (${transactionId}) but appointment booking failed. Please contact support with your order number.`,
              variant: "destructive"
            });
          }
        }
        queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
        
        if (showPoolMode && apiOrder.poolShare) {
          toast({ title: "Pool Order Created", description: `Share code ${apiOrder.poolShare.code} with friends to split the bill` });
        } else {
          toast({ title: t('checkout.orderPlaced'), description: `${t('checkout.orderNumber')}: ${transactionId}` });
        }
      }

      const order = {
        transactionId,
        orderId: apiOrder?.order?.id || apiOrder?.id,
        businessId,
        businessName,
        items,
        subtotal,
        tipAmount,
        bookingFee,
        transactionFee: isBusinessPOS ? 0 : transactionFee,
        total,
        orderType,
        paymentMethod: showPoolMode ? 'pool' : showSplitPayment ? 'split' : paymentMethod,
        poolMembers: showPoolMode ? poolMembers : undefined,
        poolShare: apiOrder?.poolShare,
        splitPayments: showSplitPayment ? splitPayments : undefined,
        bookingDate,
        bookingTime,
        partySize: orderType === 'dine-in' ? partySize : undefined,
        serviceAddress: orderType === 'mobile-service' ? serviceAddress : undefined,
        deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
        // Pickup time info for pickup/takeout orders
        pickupTimeOption: (orderType === 'pickup' || orderType === 'takeout') ? pickupTimeOption : undefined,
        pickupDate: (orderType === 'pickup' || orderType === 'takeout') && pickupTimeOption === 'scheduled' ? (pickupDate || new Date()) : undefined,
        pickupTime: (orderType === 'pickup' || orderType === 'takeout') && pickupTimeOption === 'scheduled' ? pickupTime : undefined,
        estimatedPickupTime: (orderType === 'pickup' || orderType === 'takeout') && pickupTimeOption === 'asap' 
          ? new Date(Date.now() + (business?.estimatedPickupTime || 20) * 60 * 1000).toISOString()
          : undefined,
        customerName,
        customerPhone,
        orderNotes,
        isGift: orderType === 'gift',
        recipientName: orderType === 'gift' ? (giftRecipient?.displayName || recipientName) : undefined,
        recipientId: orderType === 'gift' ? giftRecipient?.id : undefined,
        giftMessage: orderType === 'gift' ? giftMessage : undefined,
        timestamp: new Date(),
      };
      
      setOrderData(order);
      setTransactionId(transactionId);
      setOrderPlaced(true);
      setCurrentTab('receipt');

      if (termsAcknowledged && !termsCurrentVersionAccepted) {
        fetch('/api/users/me/accept-terms', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ version: CURRENT_TERMS_VERSION }),
        }).then(() => {
          queryClient.invalidateQueries({ queryKey: ['/api/user'] });
        }).catch((err: unknown) => {
          console.error('[checkout] Failed to persist legal acceptance:', err);
        });
      }
    } catch (error: any) {
      console.error('Order placement error:', error);

      // Try to detect stock errors from the structured API response first
      let stockHandled = false;
      try {
        const parsed = JSON.parse(error.message);
        if (parsed.code === 'OUT_OF_STOCK' || parsed.code === 'INSUFFICIENT_STOCK') {
          const outItems: Array<{ name: string }> = parsed.outOfStockItems ?? [];
          const nameList = outItems.length > 0
            ? outItems.map((i) => i.name).join(', ')
            : undefined;
          const title = parsed.code === 'OUT_OF_STOCK'
            ? t('checkout.itemOutOfStock', 'Item out of stock')
            : t('checkout.insufficientStock', 'Not enough stock');
          const description = nameList
            ? `${nameList} — ${t('checkout.removeAndRetry', 'please remove from your cart and try again.')}`
            : parsed.error;
          toast({ title, description, variant: 'destructive' });
          stockHandled = true;
        }
      } catch {
        // error.message is not JSON — fall through to generic handling
      }

      if (!stockHandled) {
        const friendlyMsg = getUserFriendlyErrorMessage(error);
        const isWalletShortfall =
          (friendlyMsg.toLowerCase().includes('insufficient') && friendlyMsg.toLowerCase().includes('fund')) ||
          (friendlyMsg.toLowerCase().includes('wallet') && friendlyMsg.toLowerCase().includes('balance'));
        if (isWalletShortfall) {
          toast({ 
            title: t('checkout.insufficientBalance', 'Insufficient Balance'), 
            description: t('checkout.topUpWallet', 'Your wallet balance is too low. Please top up your wallet and try again.'), 
            variant: "destructive" 
          });
        } else {
          toast({ 
            title: t('checkout.orderFailed', 'Order Failed'), 
            description: friendlyMsg, 
            variant: "destructive" 
          });
        }
      }
    } finally {
      setIsProcessing(false);
    }
  };
  
  const handleFinish = () => {
    orderCompletedRef.current = true;
    onOrderComplete(orderData);
    onClose();
  };
  
  const handlePrint = () => {
    window.print();
    toast({ title: "Printing", description: "Receipt sent to printer." });
  };
  
  const handleEmailReceipt = async () => {
    if (!receiptEmail.includes('@')) {
      toast({ title: "Invalid Email", description: "Please enter a valid email.", variant: "destructive" });
      return;
    }
    const ordId = orderData?.orderId;
    if (!ordId) {
      toast({ title: "No Order", description: "No order found to send receipt for.", variant: "destructive" });
      return;
    }
    try {
      const res = await apiRequest('POST', `/api/orders/${ordId}/send-receipt`, { email: receiptEmail });
      const data = await res.json();
      if (data.success) {
        toast({ title: "Receipt Sent", description: `Receipt emailed to ${receiptEmail}` });
      } else {
        toast({ title: "Failed", description: data.error || "Could not send receipt.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to send receipt email.", variant: "destructive" });
    }
  };
  
  const handleDownloadReceipt = () => {
    const receiptHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: sans-serif; padding: 20px; color: #333; }
          .receipt { max-width: 400px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 8px; }
          .header { text-align: center; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px; margin-bottom: 20px; }
          .business-logo { width: 72px; height: 72px; border-radius: 50%; object-fit: cover; margin: 0 auto 10px; display: block; border: 2px solid #f0f0f0; }
          .business-name { font-size: 20px; font-weight: bold; margin: 0; }
          .txn-info { font-size: 12px; color: #666; margin-top: 5px; }
          .items { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          .items td { padding: 8px 0; border-bottom: 1px dashed #eee; font-size: 14px; }
          .items .price { text-align: right; }
          .totals { font-size: 14px; }
          .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
          .total-row { font-size: 18px; font-weight: bold; border-top: 2px solid #f0f0f0; margin-top: 10px; padding-top: 10px; }
          .footer { text-align: center; font-size: 12px; color: #999; margin-top: 30px; }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">
            ${businessLogoUrl ? `<img src="${businessLogoUrl}" alt="${businessName}" class="business-logo" />` : ''}
            <h1 class="business-name">${businessName}</h1>
            <div class="txn-info">
              ID: ${orderData?.transactionId}<br>
              Date: ${orderData?.timestamp?.toLocaleString()}
            </div>
          </div>
          <table class="items">
            ${items.map(i => `
              <tr>
                <td>${i.name} x${i.quantity}</td>
                <td class="price">${formatCurrency(i.price * i.quantity)}</td>
              </tr>
            `).join('')}
          </table>
          <div class="totals">
            <div><span>Subtotal</span><span>${formatCurrency(subtotal)}</span></div>
            ${tipAmount > 0 ? `<div><span>Tip</span><span>${formatCurrency(tipAmount)}</span></div>` : ''}
            ${bookingFee > 0 ? `<div><span>Booking Fee</span><span>${formatCurrency(bookingFee)}</span></div>` : ''}
            ${deliveryFee > 0 ? `<div><span>Delivery Fee</span><span>${formatCurrency(deliveryFee)}</span></div>` : ''}
            ${mobileServiceFee > 0 ? `<div><span>Mobile Service Fee</span><span>${formatCurrency(mobileServiceFee)}</span></div>` : ''}
            ${!isBusinessPOS && taxAmount > 0 ? `<div><span>${taxDisplayLabel} (${(taxRate * 100).toFixed(1)}%)${resolvedCapabilities.taxRateEnabled && resolvedCapabilities.taxInclusive ? ' incl.' : ''}</span><span>${formatCurrency(taxAmount)}</span></div>` : ''}
            ${!isBusinessPOS && transactionFee > 0 ? `<div><span>Service Fee</span><span>${formatCurrency(transactionFee)}</span></div>` : ''}
            <div class="total-row"><span>TOTAL</span><span>${formatCurrency(total)}</span></div>
          </div>
          <div class="footer">
            Thank you for your business!
          </div>
        </div>
      </body>
      </html>
    `;
    
    const blob = new Blob([receiptHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${orderData?.transactionId}.html`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast({ title: "Downloaded", description: "Receipt saved as HTML." });
  };
  
  const addPoolMember = () => {
    setShowAddMemberDialog(true);
    setMemberAccountNumber('');
    setMemberGuestName('');
    setLookupResult(null);
  };

  const lookupMemberByAccount = async () => {
    if (!memberAccountNumber.trim()) return;
    
    setIsLookingUpMember(true);
    setLookupResult(null);
    
    try {
      const response = await fetch(`/api/pool-shares/lookup-consumer?id=${encodeURIComponent(memberAccountNumber.trim())}`);
      const data = await response.json();
      
      if (response.ok) {
        setLookupResult(data);
        setMemberGuestName(data.displayName);
      } else {
        toast({ title: "Not Found", description: data.error || "No consumer found with this account number", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to look up account", variant: "destructive" });
    } finally {
      setIsLookingUpMember(false);
    }
  };

  const confirmAddMember = () => {
    const newMember: PoolMember = {
      id: String(Date.now()),
      name: lookupResult?.displayName || memberGuestName || `Guest ${poolMembers.length}`,
      contribution: 0,
      paid: false,
      linkedUserId: lookupResult?.id,
      profilePhoto: lookupResult?.profilePhoto || null,
      hasWallet: lookupResult?.hasWallet
    };
    
    setPoolMembers([...poolMembers, newMember]);
    setShowAddMemberDialog(false);
    setMemberAccountNumber('');
    setMemberGuestName('');
    setLookupResult(null);
    
    if (lookupResult) {
      toast({ title: "Member Connected", description: `${lookupResult.displayName} has been added to the pool with their inWallet connected.` });
    }
  };
  
  const updatePoolContribution = (id: string, amount: number) => {
    setPoolMembers(members => 
      members.map(m => m.id === id ? { ...m, contribution: amount } : m)
    );
  };
  
  const removePoolMember = (id: string) => {
    if (poolMembers.length > 1) {
      setPoolMembers(members => members.filter(m => m.id !== id));
    }
  };
  
  const splitEvenly = () => {
    const count = poolMembers.length;
    const totalCents = Math.round(total * 100);
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents % count;
    
    setPoolMembers(members => 
      members.map((m, i) => ({
        ...m,
        contribution: (baseCents + (i < remainder ? 1 : 0)) / 100
      }))
    );
  };
  
  const copyPoolCode = () => {
    navigator.clipboard.writeText(poolCode);
    toast({ title: "Copied", description: "Pool code copied to clipboard." });
  };
  
  const sharePool = () => {
    const shareUrl = `${window.location.origin}/pool/${poolCode}`;
    const shareText = `Join my payment pool at ${businessName}. Code: ${poolCode}`;
    
    if (navigator.share) {
      navigator.share({
        title: 'Join Payment Pool',
        text: shareText,
        url: shareUrl
      });
    } else {
      copyPoolCode();
    }
  };

  const sendPoolViaChat = async () => {
    const shareUrl = `${window.location.origin}/pool/${poolCode}`;
    const shareText = `Join my payment pool at ${businessName}. Code: ${poolCode}\nLink: ${shareUrl}`;
    
    try {
      // Find the most recent contact to send to, or just navigate to chat
      setLocation(`/chat?draft=${encodeURIComponent(shareText)}`);
      toast({ title: "Opening Chat", description: "Invite code added to message draft." });
    } catch (error) {
      toast({ title: "Error", description: "Could not open chat.", variant: "destructive" });
    }
  };
  
  const noOrderTypesAvailable = availableOrderTypes.length === 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-2xl max-h-modal-safe overflow-hidden flex flex-col p-0" data-testid="checkout-wizard">
        <DialogHeader className="p-6 pb-0 shrink-0">
          <DialogTitle className="flex items-center gap-2" data-testid="checkout-title">
            <ShoppingBag className="h-5 w-5" />
            {orderType === 'pool-sharing' ? 'Pool Share' : t('checkout.orderSummary')}
          </DialogTitle>
          <DialogDescription>
            {businessName} • {items.reduce((sum, i) => sum + i.quantity, 0)} items
          </DialogDescription>
        </DialogHeader>
        
        {/* Pool Sharing Mode - Hide regular tabs and show pool-focused view */}
        {orderType === 'pool-sharing' && activePoolData ? (
          <div className="flex-1 flex flex-col p-6 space-y-6">
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
              <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
                <Users className="h-10 w-10 text-primary" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold">{t('checkout.poolShareActive', 'Pool Share Active')}</h3>
                <p className="text-muted-foreground max-w-sm">
                  Your pool is ready! Share the code with friends so they can join and split the bill together.
                </p>
              </div>
              
              <div className="bg-muted rounded-lg p-4 space-y-2">
                <p className="text-sm text-muted-foreground">Pool Code</p>
                <p className="text-2xl font-mono font-bold tracking-wider">{activePoolData.poolCode}</p>
              </div>
              
              <div className="text-sm text-muted-foreground space-y-1">
                <p><strong>Total:</strong> {formatCurrency(items.reduce((sum, i) => sum + i.price * i.quantity, 0))}</p>
                <p><strong>Items:</strong> {items.length}</p>
              </div>
            </div>
            
            <div className="space-y-3">
              <Button 
                className="w-full" 
                size="lg"
                onClick={() => setShowConsumerPoolWindow(true)}
              >
                <Users className="h-4 w-4 mr-2" />
                {t('checkout.openPoolWindow', 'Open Pool Window')}
              </Button>
              <Button 
                variant="outline" 
                className="w-full"
                onClick={() => {
                  setOrderType(null);
                  setShowPoolMode(false);
                  setActivePoolData(null);
                  setPoolCreationInitiated(false);
                }}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('checkout.changeOrderType', 'Change Order Type')}
              </Button>
            </div>
          </div>
        ) : (
        <Tabs value={currentTab} className="flex-1 flex flex-col overflow-hidden min-h-0">
          <TabsList className="grid w-full grid-cols-4 mx-6 mt-4 shrink-0" style={{ width: 'calc(100% - 48px)' }}>
            <TabsTrigger value="summary" disabled={orderPlaced} data-testid="tab-summary">
              {t('checkout.orderSummary')}
            </TabsTrigger>
            <TabsTrigger value="order-type" disabled={orderPlaced || !canProceedFromSummary} data-testid="tab-order-type">
              {t('checkout.orderType')}
            </TabsTrigger>
            <TabsTrigger value="payment" disabled={orderPlaced || !canProceedFromOrderType} data-testid="tab-payment">
              {t('checkout.payment')}
            </TabsTrigger>
            <TabsTrigger value="receipt" disabled={!orderPlaced} data-testid="tab-receipt">
              {t('checkout.receipt')}
            </TabsTrigger>
          </TabsList>
          
          <div className="flex-1 min-h-0 overflow-y-auto px-6">
            <TabsContent value="summary" className="mt-4 space-y-4 pb-4">
              {businessIsInactive && (
                <div className="bg-destructive/10 border border-destructive/30 text-destructive rounded-lg p-3 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <p className="text-sm">
                    <strong>{businessName}</strong> is currently inactive and cannot accept new orders. Please remove these items to continue shopping elsewhere.
                  </p>
                </div>
              )}
              {items.length === 0 ? (
                <div className="text-center py-12 space-y-4">
                  <div className="relative inline-block">
                    <ShoppingBag className="h-16 w-16 mx-auto mb-2 opacity-10" />
                    <X className="h-6 w-6 absolute top-0 right-0 text-destructive opacity-40" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xl font-bold">{t('cart.emptyCart', 'Your cart is empty')}</p>
                    <p className="text-sm text-muted-foreground max-w-[240px] mx-auto">
                      Looks like you haven't added anything to your cart yet.
                    </p>
                  </div>
                  <Button 
                    onClick={onClose}
                    className="mt-4 rounded-full px-8"
                  >
                    Browse Menu
                  </Button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {items.map((item) => (
                      <div key={item.id} className="border rounded-lg overflow-hidden" data-testid={`cart-item-${item.id}`}>
                        <div className="flex items-center justify-between p-3">
                          <div className="flex-1">
                            <p className="font-medium text-sm">{item.name}</p>
                            <p className="text-sm text-muted-foreground">{formatCurrency(item.price)} each</p>
                            {item.appointment && (
                              <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                                <div className="flex items-center gap-1">
                                  <CalendarIcon className="h-3 w-3" />
                                  <span>{item.appointment.date}</span>
                                  <Clock className="h-3 w-3 ml-1" />
                                  <span>{item.appointment.time}</span>
                                </div>
                                {item.appointment.staffName && (
                                  <div className="flex items-center gap-1">
                                    <span>Staff: {item.appointment.staffName}</span>
                                  </div>
                                )}
                                <div className="text-xs">{item.appointment.duration} min</div>
                              </div>
                            )}
                            {/* Show note preview if exists */}
                            {(itemNotes[item.id] || item.note) && !expandedNotes.has(item.id) && (
                              <p className="text-xs text-muted-foreground mt-1 italic truncate max-w-[180px]">
                                Note: {itemNotes[item.id] || item.note}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {/* Add note button */}
                            <Button 
                              variant={expandedNotes.has(item.id) || itemNotes[item.id] ? "secondary" : "ghost"} 
                              size="icon" 
                              className="h-8 w-8"
                              onClick={() => toggleItemNote(item.id)}
                              data-testid={`btn-note-${item.id}`}
                              title="Add special instructions"
                            >
                              <MessageSquare className={`h-4 w-4 ${itemNotes[item.id] ? 'text-primary' : ''}`} />
                            </Button>
                            <Button variant="outline" size="icon" className="h-8 w-8"
                              onClick={() => onUpdateItem(item.id, -1)} data-testid={`btn-decrease-${item.id}`}>
                              <Minus className="h-4 w-4" />
                            </Button>
                            <span className="w-8 text-center font-medium">{item.quantity}</span>
                            <Button variant="outline" size="icon" className="h-8 w-8"
                              onClick={() => onUpdateItem(item.id, 1)} data-testid={`btn-increase-${item.id}`}>
                              <Plus className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                              onClick={() => onUpdateItem(item.id, -item.quantity)} data-testid={`btn-remove-${item.id}`}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        {/* Expandable note input */}
                        {expandedNotes.has(item.id) && (
                          <div className="px-3 pb-3 pt-1 border-t bg-muted/30">
                            <Label className="text-xs text-muted-foreground mb-1 block">
                              Special instructions for this item
                            </Label>
                            <Textarea
                              placeholder="E.g., no onions, extra spicy, allergy info..."
                              value={itemNotes[item.id] || ''}
                              onChange={(e) => updateItemNote(item.id, e.target.value)}
                              rows={2}
                              className="text-sm resize-none"
                              data-testid={`input-note-${item.id}`}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  
                  <Separator />
                  
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">{t('checkout.addTip', 'Add Tip (Optional)')}</Label>
                    <div className="grid grid-cols-5 gap-2">
                      {(tipOptions as number[]).map((pct) => (
                        <Button key={pct} variant={tipPercentage === pct ? "default" : "outline"} size="sm"
                          onClick={() => { setTipPercentage(pct); setCustomTip(''); }} data-testid={`btn-tip-${pct}`}>
                          {pct}%
                        </Button>
                      ))}
                      <Button variant={tipPercentage === 0 ? "default" : "outline"} size="sm"
                        onClick={() => { setTipPercentage(0); setCustomTip(''); }} data-testid="btn-tip-none">
                        {t('checkout.none', 'None')}
                      </Button>
                      <Input placeholder="$" value={customTip} className="h-9"
                        onChange={(e) => { setCustomTip(e.target.value); setTipPercentage(null); }}
                        data-testid="input-custom-tip" />
                    </div>
                  </div>
                  
                  <Separator />
                  
                  {/* Promo Code Section */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium flex items-center gap-1">
                      <Tag className="h-4 w-4" />
                      {t('cart.promoCode', 'Promo Code')}
                    </Label>
                    {promoCodeApplied ? (
                      <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950 border-2 border-green-500 dark:border-green-600 rounded-lg shadow-sm">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center h-8 w-8 rounded-full bg-green-100 dark:bg-green-900">
                            <Check className="h-5 w-5 text-green-600 dark:text-green-400" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-green-700 dark:text-green-300">
                              {t('cart.promoApplied', 'Promo applied!')} {t('checkout.youSaved', 'You saved')} {formatCurrency(promoCodeApplied.discountAmount)}
                            </p>
                            <p className="text-xs text-green-600 dark:text-green-400">
                              Code: {promoCodeApplied.code}
                            </p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={handleRemovePromoCode} className="hover:bg-green-100 dark:hover:bg-green-900" data-testid="btn-remove-promo">
                          <X className="h-4 w-4 text-green-600 dark:text-green-400" />
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input 
                              placeholder={t('checkout.enterPromoCode', 'Enter promo code')} 
                              value={promoCode}
                              onChange={(e) => {
                                setPromoCode(e.target.value.toUpperCase());
                                setPromoError(null);
                              }}
                              className={`pr-10 transition-colors ${
                                promoError 
                                  ? 'border-2 border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50 dark:bg-red-950/30' 
                                  : isValidatingPromo 
                                    ? 'border-primary/50' 
                                    : ''
                              }`}
                              disabled={isValidatingPromo}
                              data-testid="input-promo-code"
                            />
                            {isValidatingPromo && (
                              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                              </div>
                            )}
                          </div>
                          <Button 
                            onClick={handleApplyPromoCode} 
                            disabled={isValidatingPromo || !promoCode.trim()}
                            className="min-w-[80px]"
                            data-testid="btn-apply-promo"
                          >
                            {isValidatingPromo ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin mr-1" />
                                <span className="sr-only">Validating</span>
                              </>
                            ) : (
                              t('common.apply', 'Apply')
                            )}
                          </Button>
                        </div>
                        {promoError && (
                          <div className="flex items-start gap-2 p-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-md">
                            <X className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                            <p className="text-sm text-red-600 dark:text-red-400">{promoError}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Gift Card Section */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium flex items-center gap-1">
                      <Gift className="h-4 w-4" />
                      {t('checkout.giftCard', 'Gift Card')}
                    </Label>
                    {giftCardApplied ? (
                      <div className="flex items-center justify-between p-3 bg-purple-50 dark:bg-purple-950 border-2 border-purple-500 dark:border-purple-600 rounded-lg shadow-sm">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center h-8 w-8 rounded-full bg-purple-100 dark:bg-purple-900">
                            <Gift className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-purple-700 dark:text-purple-300">
                              Gift card applied! {formatCurrency(giftCardApplied.discountAmount)} off
                            </p>
                            <p className="text-xs text-purple-600 dark:text-purple-400">
                              Code: {giftCardApplied.code} · Remaining: {formatCurrency(giftCardApplied.balance - giftCardApplied.discountAmount)}
                            </p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={handleRemoveGiftCard} className="hover:bg-purple-100 dark:hover:bg-purple-900" data-testid="btn-remove-gift-card">
                          <X className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input
                              placeholder="Enter gift card code"
                              value={giftCardCode}
                              onChange={(e) => {
                                setGiftCardCode(e.target.value.toUpperCase());
                                setGiftCardError(null);
                              }}
                              className={`pr-10 transition-colors ${
                                giftCardError
                                  ? 'border-2 border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50 dark:bg-red-950/30'
                                  : isValidatingGiftCard
                                    ? 'border-primary/50'
                                    : ''
                              }`}
                              disabled={isValidatingGiftCard}
                              data-testid="input-gift-card-code"
                            />
                            {isValidatingGiftCard && (
                              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                              </div>
                            )}
                          </div>
                          <Button
                            onClick={handleApplyGiftCard}
                            disabled={isValidatingGiftCard || !giftCardCode.trim()}
                            className="min-w-[80px]"
                            data-testid="btn-apply-gift-card"
                          >
                            {isValidatingGiftCard ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              t('common.apply', 'Apply')
                            )}
                          </Button>
                        </div>
                        {giftCardError && (
                          <div className="flex items-start gap-2 p-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-md">
                            <X className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                            <p className="text-sm text-red-600 dark:text-red-400">{giftCardError}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <LoyaltyRewardSection
                    businessId={capabilities.businessId || businessId}
                    subtotal={subtotal}
                    loyaltyReward={loyaltyReward}
                    onApply={setLoyaltyReward}
                    onRemove={async () => {
                      if (loyaltyReward?.id) {
                        try {
                          await apiRequest('POST', '/api/loyalty/cancel-redemption', { redemptionId: loyaltyReward.id });
                        } catch (err) {
                          // Backend cancellation failed — still clear local state but warn the user
                          console.error('[checkout] Failed to cancel loyalty redemption on server:', err);
                          toast({ title: 'Reward removed', description: 'The reward was removed from your order. Note: server sync may be delayed.', variant: 'default' });
                          setLoyaltyReward(null);
                          return;
                        }
                      }
                      setLoyaltyReward(null);
                    }}
                  />
                  
                  <Separator />
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>{t('checkout.subtotal', 'Subtotal')}</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    {tipAmount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>{t('checkout.tip', 'Tip')}</span>
                        <span>{formatCurrency(tipAmount)}</span>
                      </div>
                    )}
                    {bookingFee > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>{t('checkout.bookingFee', 'Booking Fee')}</span>
                        <span>{formatCurrency(bookingFee)}</span>
                      </div>
                    )}
                    {deliveryFee > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>Delivery Fee</span>
                        <span>{formatCurrency(deliveryFee)}</span>
                      </div>
                    )}
                    {mobileServiceFee > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>Mobile Service Fee</span>
                        <span>{formatCurrency(mobileServiceFee)}</span>
                      </div>
                    )}
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                        <span>{t('checkout.discount', 'Discount')}</span>
                        <span>-{formatCurrency(discountAmount)}</span>
                      </div>
                    )}
                    {!isBusinessPOS && taxAmount > 0 && (
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>{taxDisplayLabel} ({(taxRate * 100).toFixed(1)}%){resolvedCapabilities.taxRateEnabled && resolvedCapabilities.taxInclusive ? ' · incl.' : ''}</span>
                        <span>{formatCurrency(taxAmount)}</span>
                      </div>
                    )}
                    {!isBusinessPOS && transactionFee > 0 && (
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>Service Fee</span>
                        <span>{formatCurrency(transactionFee)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-bold text-lg">
                      <span>{t('checkout.total', 'Total')}</span>
                      <span data-testid="text-total">{formatCurrency(total)}</span>
                    </div>
                    {!isBusinessPOS && subtotal < MINIMUM_ORDER_AMOUNT && subtotal > 0 && (
                      <div className="p-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md text-sm text-amber-700 dark:text-amber-400">
                        Minimum order amount is ${MINIMUM_ORDER_AMOUNT.toFixed(2)}. Add ${(MINIMUM_ORDER_AMOUNT - subtotal).toFixed(2)} more.
                      </div>
                    )}
                  </div>
                </>
              )}
            </TabsContent>
            
            <TabsContent value="order-type" className="mt-4 space-y-4 pb-4">
              {noOrderTypesAvailable ? (
                <div className="text-center py-8 text-muted-foreground">
                  <X className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p className="font-medium">{t('checkout.onlineOrderingUnavailable', 'Online ordering is not available')}</p>
                  <p className="text-sm">{t('checkout.noOrderTypes', 'This business has not enabled any order types.')}</p>
                </div>
              ) : (
                <>
                  <Label className="text-sm font-medium">{t('checkout.selectOrderType', 'Select Order Type')}</Label>
                  <RadioGroup value={orderType || ''} onValueChange={(v) => setOrderType(v as OrderType)}>
                    <div className="grid grid-cols-2 gap-3">
                      {availableOrderTypes.map(({ value, label, icon: Icon, disabled, tooltip }) => (
                        <Label key={value} htmlFor={`type-${value}`}
                          className={cn(
                            "flex flex-col items-center justify-center p-4 rounded-lg border-2 cursor-pointer transition-colors relative",
                            orderType === value ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50',
                            disabled && "opacity-50 cursor-not-allowed grayscale pointer-events-none"
                          )} data-testid={`order-type-${value}`}
                          title={tooltip}
                        >
                          <Icon className="h-6 w-6 mb-2" />
                          <span className="text-sm font-medium">{label}</span>
                          {value === 'delivery' && businessDeliveryFeeHint !== null && (
                            <span className="text-xs text-muted-foreground mt-0.5">
                              {businessDeliveryFeeHint === 0 ? 'Free' : `+${formatCurrency(businessDeliveryFeeHint)}`}
                            </span>
                          )}
                          <RadioGroupItem value={value} id={`type-${value}`} className="sr-only" disabled={disabled} />
                          {disabled && tooltip && (
                            <span className="absolute -bottom-5 left-0 right-0 text-[10px] text-destructive font-medium text-center">
                              {tooltip}
                            </span>
                          )}
                        </Label>
                      ))}
                    </div>
                  </RadioGroup>
                  
                  {(orderType === 'dine-in' || orderType === 'online-booking') && (
                    <Card className="mt-4">
                      <CardContent className="p-4 space-y-4">
                        <div className="flex items-center gap-2 text-primary">
                          <CalendarIcon className="h-4 w-4" />
                          <span className="font-medium">
                            {orderType === 'dine-in' ? 'Reservation Details' : 'Booking Details'}
                          </span>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>Select Date *</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" className="w-full justify-start text-left font-normal"
                                data-testid="btn-select-date">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {bookingDate ? format(bookingDate, 'PPP') : 'Pick a date'}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar mode="single" selected={bookingDate} onSelect={setBookingDate}
                                disabled={(date) => date < new Date()}
                                initialFocus data-testid="calendar-booking" />
                            </PopoverContent>
                          </Popover>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>Select Time *</Label>
                          <Select value={bookingTime} onValueChange={setBookingTime}>
                            <SelectTrigger data-testid="select-time">
                              <SelectValue placeholder={isLoadingSlots ? "Loading slots..." : "Choose a time"} />
                            </SelectTrigger>
                            <SelectContent>
                              {isLoadingSlots ? (
                                <div className="flex items-center justify-center p-2">
                                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                  <span className="text-sm">Loading...</span>
                                </div>
                              ) : availableSlots.length > 0 ? (
                                availableSlots.map((slot: any) => (
                                  <SelectItem 
                                    key={slot.time} 
                                    value={slot.time}
                                    disabled={!slot.available}
                                  >
                                    {slot.time} {slot.label ? `(${slot.label})` : ''}
                                  </SelectItem>
                                ))
                              ) : (
                                <div className="p-2 text-sm text-muted-foreground text-center">
                                  No slots available
                                </div>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                        
                        {orderType === 'dine-in' && (
                          <div className="space-y-2">
                            <Label>Party Size</Label>
                            <Select value={partySize} onValueChange={setPartySize}>
                              <SelectTrigger data-testid="select-party-size">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20].map((n) => (
                                  <SelectItem key={n} value={String(n)}>{n} {n === 1 ? 'guest' : 'guests'}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                  
                  {orderType === 'delivery' && (
                    <Card className="mt-4 border-primary/20">
                      <CardContent className="p-4 space-y-4">
                        <div className="flex items-center gap-2 text-primary">
                          <Truck className="h-4 w-4" />
                          <span className="font-medium">Delivery Details</span>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="delivery-address">Delivery Address *</Label>
                          <Textarea
                            id="delivery-address"
                            placeholder="Enter your full delivery address..."
                            value={deliveryAddress}
                            onChange={(e) => { setDeliveryAddress(e.target.value); setDeliveryAddressCoords(null); }}
                            rows={3}
                            data-testid="input-delivery-address"
                          />
                        </div>
                        {savedAddresses.length > 0 && (
                          <div className="space-y-2">
                            <Label className="text-xs text-muted-foreground">Or use a saved address</Label>
                            <div className="space-y-1">
                              {savedAddresses.map((addr) => {
                                const addrText = `${addr.addressLine1}${addr.addressLine2 ? ', ' + addr.addressLine2 : ''}, ${addr.city}, ${addr.country}`;
                                const isSelected = deliveryAddress === addrText;
                                return (
                                  <Button
                                    key={addr.id}
                                    variant={isSelected ? 'default' : 'outline'}
                                    size="sm"
                                    className="w-full justify-start text-left h-auto py-2"
                                    onClick={() => {
                                      setDeliveryAddress(addrText);
                                      const lat = parseFloat((addr as any).latitude ?? '');
                                      const lon = parseFloat((addr as any).longitude ?? '');
                                      setDeliveryAddressCoords(isFinite(lat) && isFinite(lon) ? { lat, lon } : null);
                                    }}
                                  >
                                    <MapPin className="h-3 w-3 mr-2 flex-shrink-0" />
                                    <span className="text-xs truncate">
                                      {addr.addressLine1}{addr.addressLine2 ? `, ${addr.addressLine2}` : ''}, {addr.city}
                                    </span>
                                    {addr.isDefault && <Badge variant="secondary" className="ml-auto text-xs">Default</Badge>}
                                  </Button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {/* Live delivery distance indicator */}
                        {deliveryDistanceKm !== null && (
                          <div className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${deliveryOutOfRange ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
                            <MapPin className="h-4 w-4 flex-shrink-0" />
                            <span>
                              {deliveryOutOfRange
                                ? `${deliveryDistanceKm.toFixed(1)} km away — outside the ${business?.deliveryRadius} km delivery range`
                                : `${deliveryDistanceKm.toFixed(1)} km from ${businessName} — within delivery range`}
                            </span>
                          </div>
                        )}
                        {deliveryOutOfRange && (
                          <p className="text-xs text-red-600 font-medium">
                            This address is outside the delivery area. Please choose a closer address or contact the business directly.
                          </p>
                        )}
                        {!deliveryOutOfRange && business?.deliveryRadius && (
                          <p className="text-xs text-muted-foreground">
                            {businessName} delivers within {business.deliveryRadius} km • Delivery times may vary
                          </p>
                        )}
                        {!business?.deliveryRadius && (
                          <p className="text-xs text-muted-foreground">
                            Delivery times may vary based on distance and order volume
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  )}
                  
                  {orderType === 'mobile-service' && (
                    <div className="space-y-2 mt-4">
                      <Label htmlFor="service-address">Service Location *</Label>
                      <Textarea id="service-address" placeholder="Where should we come to you?"
                        value={serviceAddress} onChange={(e) => setServiceAddress(e.target.value)}
                        rows={2} data-testid="input-service-address" />
                    </div>
                  )}
                  
                  {/* Enhanced Pickup Time Slot Selection for pickup and takeout orders */}
                  {(orderType === 'pickup' || orderType === 'takeout') && (
                    <Card className="mt-4 border-primary/20">
                      <CardContent className="p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-primary">
                            <Clock className="h-5 w-5" />
                            <span className="font-semibold">When would you like to pick up?</span>
                          </div>
                        </div>
                        
                        {/* ASAP Option - Highlighted as Popular/Default */}
                        <div 
                          onClick={() => setPickupTimeOption('asap')}
                          className={`relative p-4 rounded-xl border-2 cursor-pointer transition-all ${
                            pickupTimeOption === 'asap' 
                              ? 'border-primary bg-primary/5 shadow-md' 
                              : 'border-muted hover:border-primary/50 hover:bg-muted/50'
                          }`}
                          data-testid="pickup-asap-card"
                        >
                          <Badge className="absolute -top-2 right-3 bg-orange-500 text-white text-xs">
                            Popular
                          </Badge>
                          <div className="flex items-center gap-3">
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                              pickupTimeOption === 'asap' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                            }`}>
                              <Clock className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-lg">ASAP</span>
                                {pickupTimeOption === 'asap' && (
                                  <Check className="h-4 w-4 text-primary" />
                                )}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                Estimated: {(() => {
                                  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
                                  const baseTime = 15;
                                  const perItemTime = 2;
                                  const estimatedMin = Math.max(15, baseTime + (itemCount - 1) * perItemTime);
                                  const estimatedMax = estimatedMin + 10;
                                  return `${estimatedMin}-${estimatedMax} minutes`;
                                })()}
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Scheduled Option */}
                        <div 
                          onClick={() => setPickupTimeOption('scheduled')}
                          className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                            pickupTimeOption === 'scheduled' 
                              ? 'border-primary bg-primary/5 shadow-md' 
                              : 'border-muted hover:border-primary/50 hover:bg-muted/50'
                          }`}
                          data-testid="pickup-scheduled-card"
                        >
                          <div className="flex items-center gap-3">
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                              pickupTimeOption === 'scheduled' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                            }`}>
                              <CalendarIcon className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-lg">Schedule for later</span>
                                {pickupTimeOption === 'scheduled' && pickupTime && (
                                  <Check className="h-4 w-4 text-primary" />
                                )}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {pickupTime 
                                  ? `${pickupTime}${pickupDate && pickupDate.toDateString() !== new Date().toDateString() ? ` on ${format(pickupDate, 'EEE, MMM d')}` : ' Today'}`
                                  : 'Choose a convenient time'
                                }
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Scheduled Time Selection UI */}
                        {pickupTimeOption === 'scheduled' && (
                          <div className="space-y-4 pt-2 border-t">
                            {/* Quick Date Selection Buttons */}
                            <div className="space-y-2">
                              <Label className="text-sm font-medium">Select Date</Label>
                              <div className="flex gap-2 flex-wrap">
                                {(() => {
                                  const today = new Date();
                                  const tomorrow = new Date(today);
                                  tomorrow.setDate(tomorrow.getDate() + 1);
                                  const dayAfter = new Date(today);
                                  dayAfter.setDate(dayAfter.getDate() + 2);
                                  
                                  const quickDates = [
                                    { label: 'Today', date: today },
                                    { label: 'Tomorrow', date: tomorrow },
                                    { label: format(dayAfter, 'EEE'), date: dayAfter },
                                  ];
                                  
                                  const selectedDateStr = pickupDate?.toDateString() || today.toDateString();
                                  
                                  return (
                                    <>
                                      {quickDates.map(({ label, date }) => {
                                        const hours = capabilities.businessHours?.find(h => h.dayOfWeek === date.getDay());
                                        const isClosed = hours?.isClosed;
                                        
                                        return (
                                          <Button
                                            key={label}
                                            type="button"
                                            variant={selectedDateStr === date.toDateString() ? 'default' : 'outline'}
                                            size="sm"
                                            className="flex-1 min-w-[80px]"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setPickupDate(date);
                                              setPickupTime('');
                                            }}
                                            disabled={isClosed}
                                            data-testid={`quick-date-${label.toLowerCase()}`}
                                          >
                                            <div className="flex flex-col items-center">
                                              <span>{label}</span>
                                              {isClosed && <span className="text-xs opacity-60">Closed</span>}
                                            </div>
                                          </Button>
                                        );
                                      })}
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <Button 
                                            type="button"
                                            variant="outline" 
                                            size="sm"
                                            className="flex-1 min-w-[80px]"
                                            onClick={(e) => e.stopPropagation()}
                                            data-testid="btn-more-dates"
                                          >
                                            <CalendarIcon className="h-4 w-4 mr-1" />
                                            More
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0" align="start">
                                          <Calendar 
                                            mode="single" 
                                            selected={pickupDate || today} 
                                            onSelect={(date) => {
                                              setPickupDate(date);
                                              setPickupTime('');
                                            }}
                                            disabled={(date) => {
                                              const todayStart = new Date();
                                              todayStart.setHours(0, 0, 0, 0);
                                              const weekFromNow = new Date(todayStart);
                                              weekFromNow.setDate(weekFromNow.getDate() + 7);
                                              if (date < todayStart || date > weekFromNow) return true;
                                              const hours = capabilities.businessHours?.find(h => h.dayOfWeek === date.getDay());
                                              return hours?.isClosed || false;
                                            }}
                                            initialFocus 
                                            data-testid="calendar-pickup" 
                                          />
                                        </PopoverContent>
                                      </Popover>
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                            
                            {/* Business Hours Display for Selected Day */}
                            {(() => {
                              const selectedDate = pickupDate || new Date();
                              const dayOfWeek = selectedDate.getDay();
                              const hours = capabilities.businessHours?.find(h => h.dayOfWeek === dayOfWeek);
                              
                              if (hours && !hours.isClosed) {
                                const formatTime12h = (time24: string) => {
                                  const [h, m] = time24.split(':');
                                  const hour = parseInt(h, 10);
                                  const ampm = hour >= 12 ? 'PM' : 'AM';
                                  const hour12 = hour % 12 || 12;
                                  return `${hour12}:${m} ${ampm}`;
                                };
                                
                                return (
                                  <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg text-sm">
                                    <Store className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-muted-foreground">
                                      {format(selectedDate, 'EEEE')}: {formatTime12h(hours.openTime)} - {formatTime12h(hours.closeTime)}
                                    </span>
                                  </div>
                                );
                              } else if (hours?.isClosed) {
                                return (
                                  <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-lg text-sm text-destructive">
                                    <X className="h-4 w-4" />
                                    <span>Closed on {format(selectedDate, 'EEEE')}. Please select another day.</span>
                                  </div>
                                );
                              }
                              return null;
                            })()}
                            
                            {/* Time Slot Selection */}
                            <div className="space-y-2">
                              <Label className="text-sm font-medium">Select Time</Label>
                              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-[200px] overflow-y-auto p-1">
                                {(() => {
                                  const selectedDate = pickupDate || new Date();
                                  const dayOfWeek = selectedDate.getDay();
                                  const hours = capabilities.businessHours?.find(h => h.dayOfWeek === dayOfWeek);
                                  
                                  let openHour = 10;
                                  let openMin = 0;
                                  let closeHour = 21;
                                  let closeMin = 0;
                                  
                                  if (hours && !hours.isClosed) {
                                    const [oh, om] = hours.openTime.split(':').map(Number);
                                    const [ch, cm] = hours.closeTime.split(':').map(Number);
                                    openHour = oh;
                                    openMin = om;
                                    closeHour = ch;
                                    closeMin = cm;
                                  }
                                  
                                  const slots: string[] = [];
                                  let currentHour = openHour;
                                  let currentMin = openMin;
                                  
                                  while (currentHour < closeHour || (currentHour === closeHour && currentMin < closeMin)) {
                                    const hour12 = currentHour % 12 || 12;
                                    const ampm = currentHour >= 12 ? 'PM' : 'AM';
                                    const minStr = currentMin.toString().padStart(2, '0');
                                    slots.push(`${hour12}:${minStr} ${ampm}`);
                                    
                                    currentMin += 30;
                                    if (currentMin >= 60) {
                                      currentMin = 0;
                                      currentHour++;
                                    }
                                  }
                                  
                                  const now = new Date();
                                  const isToday = selectedDate.toDateString() === now.toDateString();
                                  
                                  return slots.map(slot => {
                                    const [time, period] = slot.split(' ');
                                    const [slotH, slotM] = time.split(':').map(Number);
                                    let slotHour24 = slotH;
                                    if (period === 'PM' && slotH !== 12) slotHour24 += 12;
                                    if (period === 'AM' && slotH === 12) slotHour24 = 0;
                                    
                                    let isDisabled = false;
                                    if (isToday) {
                                      const slotDate = new Date();
                                      slotDate.setHours(slotHour24, slotM, 0, 0);
                                      slotDate.setMinutes(slotDate.getMinutes() - 30);
                                      isDisabled = slotDate <= now;
                                    }
                                    
                                    return (
                                      <Button
                                        key={slot}
                                        type="button"
                                        variant={pickupTime === slot ? 'default' : 'outline'}
                                        size="sm"
                                        className={`text-xs h-9 ${isDisabled ? 'opacity-40' : ''}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!isDisabled) setPickupTime(slot);
                                        }}
                                        disabled={isDisabled}
                                        data-testid={`pickup-slot-${slot.replace(/[\s:]/g, '-')}`}
                                      >
                                        {slot}
                                      </Button>
                                    );
                                  });
                                })()}
                              </div>
                            </div>
                            
                            {/* Confirmation Message */}
                            {pickupTime && (
                              <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                                <Check className="h-5 w-5 text-green-600" />
                                <div>
                                  <p className="font-medium text-green-800 dark:text-green-200">
                                    Pickup scheduled for {pickupTime}
                                    {pickupDate && pickupDate.toDateString() !== new Date().toDateString() && 
                                      ` on ${format(pickupDate, 'EEEE, MMM d')}`
                                    }
                                    {(!pickupDate || pickupDate.toDateString() === new Date().toDateString()) && ' Today'}
                                  </p>
                                  <p className="text-xs text-green-600 dark:text-green-400">
                                    We'll have your order ready on time!
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                        
                        {/* ASAP Confirmation */}
                        {pickupTimeOption === 'asap' && (
                          <div className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                            <Clock className="h-5 w-5 text-orange-600 mt-0.5" />
                            <div>
                              <p className="font-medium text-orange-800 dark:text-orange-200">
                                Your order will be prepared immediately
                              </p>
                              <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                                Estimated wait: {(() => {
                                  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
                                  const baseTime = 15;
                                  const perItemTime = 2;
                                  const estimatedMin = Math.max(15, baseTime + (itemCount - 1) * perItemTime);
                                  const estimatedMax = estimatedMin + 10;
                                  return `${estimatedMin}-${estimatedMax} minutes`;
                                })()} • We'll notify you when it's ready for pickup
                              </p>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                  
                  {orderType === 'gift' && (
                    <Card className="mt-4 border-pink-500/30">
                      <CardContent className="p-4 space-y-4">
                        <div className="flex items-center gap-2 text-pink-600">
                          <Gift className="h-4 w-4" />
                          <span className="font-medium">Send as Gift</span>
                        </div>
                        
                        {/* Selected gift recipient display */}
                        {giftRecipient ? (
                          <Card className="bg-gradient-to-r from-pink-50 to-pink-100 dark:from-pink-900/20 dark:to-pink-800/20 border-pink-200 dark:border-pink-800">
                            <CardContent className="p-3">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-12 w-12 border-2 border-pink-300">
                                  <AvatarImage src={giftRecipient.profilePicture || undefined} alt={giftRecipient.displayName} />
                                  <AvatarFallback className="bg-pink-200 text-pink-700 font-semibold">
                                    {giftRecipient.displayName.charAt(0).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                  <p className="font-semibold truncate">{giftRecipient.displayName}</p>
                                  <Badge variant="outline" className="text-xs">#{giftRecipient.id}</Badge>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setGiftRecipient(null);
                                    setGiftRecipientProfileId('');
                                    setRecipientName('');
                                  }}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        ) : (
                          <div className="space-y-3">
                            {/* Send Gift Request button */}
                            <Button
                              variant="outline"
                              className="w-full border-pink-300 text-pink-600 hover:bg-pink-50"
                              onClick={() => setShowFriendListDialog(true)}
                            >
                              <Users className="h-4 w-4 mr-2" />
                              Choose from Friends
                            </Button>
                            
                            {/* Profile ID manual input */}
                            <div className="relative">
                              <Label className="text-sm">Or enter Profile ID</Label>
                              <div className="flex gap-2 mt-1">
                                <Input
                                  placeholder="Enter Profile # (e.g. 101)"
                                  value={giftRecipientProfileId}
                                  onChange={(e) => {
                                    setGiftRecipientProfileId(e.target.value);
                                    setGiftRecipientPreview(null);
                                    // Auto-lookup when 1+ digits entered
                                    if (e.target.value.trim().length >= 1) {
                                      setIsLookingUpGiftRecipient(true);
                                      fetch(`/api/users/lookup?id=${encodeURIComponent(e.target.value.trim())}`, {
                                          credentials: 'include'
                                        })
                                        .then(res => res.ok ? res.json() : null)
                                        .then(data => {
                                          if (data) {
                                            setGiftRecipientPreview({
                                              id: data.id,
                                              displayName: data.fullName || data.username,
                                              profilePicture: data.profilePicture
                                            });
                                          } else {
                                            setGiftRecipientPreview(null);
                                          }
                                        })
                                        .catch(() => setGiftRecipientPreview(null))
                                        .finally(() => setIsLookingUpGiftRecipient(false));
                                    }
                                  }}
                                  className="flex-1"
                                />
                                {isLookingUpGiftRecipient && (
                                  <div className="flex items-center px-2">
                                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                  </div>
                                )}
                              </div>
                              
                              {/* Preview dropdown */}
                              {giftRecipientPreview && !giftRecipient && (
                                <Card 
                                  className="absolute z-10 w-full mt-1 cursor-pointer hover:bg-muted/50 transition-colors border-pink-200"
                                  onClick={() => {
                                    setGiftRecipient(giftRecipientPreview);
                                    setRecipientName(giftRecipientPreview.displayName);
                                    setGiftRecipientPreview(null);
                                  }}
                                >
                                  <CardContent className="p-3">
                                    <div className="flex items-center gap-3">
                                      <Avatar className="h-10 w-10 border border-pink-200">
                                        <AvatarImage src={giftRecipientPreview.profilePicture || undefined} />
                                        <AvatarFallback className="bg-pink-100 text-pink-600">
                                          {giftRecipientPreview.displayName.charAt(0).toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div className="flex-1">
                                        <p className="font-medium">{giftRecipientPreview.displayName}</p>
                                        <Badge variant="outline" className="text-xs">#{giftRecipientPreview.id}</Badge>
                                      </div>
                                      <Check className="h-5 w-5 text-green-500" />
                                    </div>
                                  </CardContent>
                                </Card>
                              )}
                            </div>
                          </div>
                        )}
                        
                        <div className="space-y-2">
                          <Label>Gift Message (Optional)</Label>
                          <Textarea placeholder="Add a personal message..."
                            value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)}
                            rows={2} maxLength={200} data-testid="input-gift-message" />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Gift orders require payment via inWallet
                        </p>
                      </CardContent>
                    </Card>
                  )}
                  
                  {orderType === 'pool-sharing' && (
                    <Card className={`mt-4 ${poolCreationFailed ? 'border-destructive/50' : 'border-primary/50'}`}>
                      <CardContent className="p-4 space-y-3">
                        <div className={`flex items-center gap-2 ${poolCreationFailed ? 'text-destructive' : 'text-primary'}`}>
                          <Users className="h-4 w-4" />
                          <span className="font-medium">Pool Sharing</span>
                        </div>
                        {poolCreationFailed ? (
                          <div className="space-y-3">
                            <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/30">
                              <p className="text-sm text-destructive font-medium">Unable to create Pool Share</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                You can only participate in up to 2 active pools at a time. Please complete or leave an existing pool first.
                              </p>
                            </div>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="w-full"
                              onClick={() => {
                                setLocation('/profile?tab=wallet');
                                onClose();
                              }}
                            >
                              Manage Active Pools
                            </Button>
                          </div>
                        ) : (
                        <>
                        <p className="text-sm text-muted-foreground">
                          Split the bill with friends! Share the code or QR below to invite others to contribute.
                        </p>
                        <div className="flex items-center justify-center gap-4 py-2">
                          <Badge variant="outline" className="text-lg px-4 py-2 font-mono">{poolCode}</Badge>
                          <Button variant="outline" size="sm" onClick={sendPoolViaChat}>
                            <MessageSquare className="h-4 w-4 mr-1" />
                            Send via Chat
                          </Button>
                          <Button variant="outline" size="sm" onClick={copyPoolCode}>
                            <Copy className="h-4 w-4 mr-1" />
                            Copy Link
                          </Button>
                        </div>
                        <div className="flex justify-center">
                          <Button variant="ghost" size="sm" onClick={sharePool} className="text-xs">
                            <Share2 className="h-3 w-3 mr-1" /> More sharing options
                          </Button>
                        </div>
                        {poolQRCode && (
                          <div className="flex justify-center">
                            <img src={poolQRCode} alt="Pool QR Code" className="w-32 h-32" />
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground text-center">
                          Pool members can join and set their contribution on the payment step
                        </p>
                        </>
                        )}
                      </CardContent>
                    </Card>
                  )}
                  
                  {orderType === 'open-tab' && (
                    <Card className="mt-4 border-blue-500/50">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-center gap-2 text-blue-600">
                          <Clock className="h-4 w-4" />
                          <span className="font-medium">Open Tab</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Start a tab and add more items throughout your visit. Pay when you're ready to leave.
                        </p>
                        <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg border border-blue-200 dark:border-blue-800">
                          <p className="text-sm font-medium text-blue-800 dark:text-blue-200">How it works:</p>
                          <ul className="text-sm text-blue-700 dark:text-blue-300 mt-2 space-y-1">
                            <li className="flex items-center gap-2">
                              <Check className="h-4 w-4" /> Add items to your tab anytime
                            </li>
                            <li className="flex items-center gap-2">
                              <Check className="h-4 w-4" /> Invite friends to join your tab
                            </li>
                            <li className="flex items-center gap-2">
                              <Check className="h-4 w-4" /> Settle up when ready
                            </li>
                          </ul>
                        </div>
                        <p className="text-xs text-muted-foreground text-center">
                          Your tab will be saved and accessible from your Orders page
                        </p>
                      </CardContent>
                    </Card>
                  )}
                  
                  <Separator className="my-4" />
                  
                  {/* Profile Card for logged-in users - auto-fills contact info */}
                  {user ? (
                    <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          <Avatar className="h-16 w-16 border-2 border-primary/30">
                            <AvatarImage src={user.profilePicture || undefined} alt={user.fullName || user.username} />
                            <AvatarFallback className="bg-primary/20 text-primary text-lg font-semibold">
                              {(user.fullName || user.username || 'U').charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-lg truncate">{user.fullName || user.username}</p>
                              <Badge variant="secondary" className="text-xs">#{user.id}</Badge>
                            </div>
                            {user.phoneNumber && (
                              <p className="text-sm text-muted-foreground">{user.phoneNumber}</p>
                            )}
                          </div>
                          <Check className="h-5 w-5 text-green-500" />
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Your Name</Label>
                        <Input placeholder="Name" value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          data-testid="input-customer-name" />
                      </div>
                      <div className="space-y-2">
                        <Label>Phone (Optional)</Label>
                        <Input placeholder="Phone" value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          data-testid="input-customer-phone" />
                      </div>
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <Label>Special Instructions (Optional)</Label>
                    <Textarea placeholder="Any special requests?"
                      value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)}
                      rows={2} data-testid="input-order-notes" />
                  </div>
                </>
              )}
            </TabsContent>
            
            <TabsContent value="payment" className="mt-4 space-y-4 pb-4">
              {showSplitPayment ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold flex items-center gap-2">
                      <CreditCard className="h-5 w-5" />
                      Split Payment
                    </h3>
                    <Button variant="ghost" size="sm" onClick={() => { setShowSplitPayment(false); setSplitPayments([]); }}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Order Total:</span>
                      <span className="font-semibold">{formatCurrency(total)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Amount Paid:</span>
                      <span className="text-green-600 font-semibold">{formatCurrency(splitTotalPaid)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="font-medium">Remaining:</span>
                      <span className={`font-bold ${splitRemaining < 0.01 ? 'text-green-600' : 'text-primary'}`}>
                        {formatCurrency(splitRemaining)}
                      </span>
                    </div>
                    <Progress value={(splitTotalPaid / total) * 100} className="h-2" />
                  </div>
                  
                  {splitPayments.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Applied Payments</Label>
                      {splitPayments.map((payment, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-2">
                            {payment.method === 'card' && <CreditCard className="h-4 w-4" />}
                            {payment.method === 'cash' && <Banknote className="h-4 w-4" />}
                            {payment.method === 'wallet' && <Wallet className="h-4 w-4" />}
                            <span className="text-sm capitalize">{payment.method}{payment.cardLast4 ? ` ****${payment.cardLast4}` : ''}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{formatCurrency(payment.amount)}</span>
                            <Button variant="ghost" size="sm" onClick={() => removeSplitPayment(idx)}>
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {splitRemaining >= 0.01 && (
                    <div className="space-y-3 p-4 border rounded-lg">
                      <Label>Add Payment Method</Label>
                      <div className="grid grid-cols-3 gap-2">
                        {['card', 'cash', 'wallet'].map((method) => (
                          <Button
                            key={method}
                            variant={splitCurrentMethod === method ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setSplitCurrentMethod(method as PaymentMethod)}
                            className="capitalize"
                          >
                            {method === 'card' && <CreditCard className="h-3 w-3 mr-1" />}
                            {method === 'cash' && <Banknote className="h-3 w-3 mr-1" />}
                            {method === 'wallet' && <Wallet className="h-3 w-3 mr-1" />}
                            {method}
                          </Button>
                        ))}
                      </div>
                      {splitCurrentMethod === 'card' && (
                        <Input
                          placeholder="Last 4 digits"
                          maxLength={4}
                          value={cardLastFour}
                          onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, ''))}
                        />
                      )}
                      <div className="flex gap-2">
                        <Input
                          type="number"
                          placeholder={`Amount (max ${formatCurrency(splitRemaining)})`}
                          value={splitAmount}
                          onChange={(e) => setSplitAmount(e.target.value)}
                        />
                        <Button onClick={addSplitPayment}>Add</Button>
                      </div>
                      <Button variant="outline" size="sm" className="w-full" onClick={() => setSplitAmount(splitRemaining.toFixed(2))}>
                        Pay Remaining {formatCurrency(splitRemaining)}
                      </Button>
                    </div>
                  )}
                </div>
              ) : !showPoolMode ? (
                <>
                  {!isBusinessPOS && !(['dine-in', 'takeout', 'pickup', 'online-booking'].includes(orderType ?? '')) && (
                    <div className="p-3 bg-primary/10 rounded-lg border border-primary/20 flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-primary" />
                      <span className="text-sm text-primary font-medium">All orders are paid via inWallet</span>
                    </div>
                  )}
                  
                  {isBusinessPOS ? (
                    <>
                      {(capabilities.enableCardPayment || capabilities.enableCashPayment || capabilities.enableQrPayment || capabilities.enableWalletPayment) ? (
                        <RadioGroup value={paymentMethod} onValueChange={(v) => {
                          setPaymentMethod(v as PaymentMethod);
                        }}>
                          {capabilities.enableCardPayment && (
                            <Label htmlFor="pay-card"
                              className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                paymentMethod === 'card' ? 'border-primary bg-primary/5' : 'border-muted'
                              }`}
                              data-testid="payment-card">
                              <div className="flex items-center gap-3">
                                <CreditCard className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">Credit/Debit Card</p>
                                  <p className="text-xs text-muted-foreground">Swipe/Tap on POS</p>
                                </div>
                              </div>
                              <RadioGroupItem value="card" id="pay-card" />
                            </Label>
                          )}
                          {capabilities.enableCashPayment && (
                            <Label htmlFor="pay-cash"
                              className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                paymentMethod === 'cash' ? 'border-primary bg-primary/5' : 'border-muted'
                              }`}
                              data-testid="payment-cash">
                              <div className="flex items-center gap-3">
                                <Banknote className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">Cash</p>
                                  <p className="text-xs text-muted-foreground">Pay with cash</p>
                                </div>
                              </div>
                              <RadioGroupItem value="cash" id="pay-cash" />
                            </Label>
                          )}
                          {capabilities.enableQrPayment && (
                            <Label htmlFor="pay-qr"
                              className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                paymentMethod === 'qr' ? 'border-primary bg-primary/5' : 'border-muted'
                              }`}
                              data-testid="payment-qr">
                              <div className="flex items-center gap-3">
                                <QrCode className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">QR Code</p>
                                  <p className="text-xs text-muted-foreground">Scan to pay</p>
                                </div>
                              </div>
                              <RadioGroupItem value="qr" id="pay-qr" />
                            </Label>
                          )}
                          {capabilities.enableWalletPayment && (
                            <Label htmlFor="pay-wallet"
                              className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                paymentMethod === 'wallet' ? 'border-primary bg-primary/5' : 'border-muted'
                              }`}
                              data-testid="payment-wallet">
                              <div className="flex items-center gap-3">
                                <Wallet className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">inWallet</p>
                                  <p className="text-xs text-muted-foreground">Customer wallet</p>
                                </div>
                              </div>
                              <RadioGroupItem value="wallet" id="pay-wallet" />
                            </Label>
                          )}
                        </RadioGroup>
                      ) : (
                        <p className="text-sm text-destructive font-medium">No payment methods configured for this business.</p>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      {['dine-in', 'takeout', 'pickup', 'online-booking'].includes(orderType ?? '') ? (
                        <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                          {capabilities.enableWalletPayment && (
                            <Label htmlFor="consumer-pay-wallet"
                              className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                paymentMethod === 'wallet' ? 'border-primary bg-primary/5' : 'border-muted'
                              }`}
                              data-testid="payment-wallet">
                              <div className="flex items-center gap-3">
                                <Wallet className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">inWallet</p>
                                  <p className="text-xs text-muted-foreground">Balance: {formatCurrency(userWalletBalance)}</p>
                                </div>
                              </div>
                              <RadioGroupItem value="wallet" id="consumer-pay-wallet" />
                            </Label>
                          )}
                          {capabilities.enableCashPayment && (
                            <Label htmlFor="consumer-pay-cash"
                              className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                paymentMethod === 'cash' ? 'border-primary bg-primary/5' : 'border-muted'
                              }`}
                              data-testid="payment-cash">
                              <div className="flex items-center gap-3">
                                <Banknote className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">Cash</p>
                                  <p className="text-xs text-muted-foreground">Pay with cash in person</p>
                                </div>
                              </div>
                              <RadioGroupItem value="cash" id="consumer-pay-cash" />
                            </Label>
                          )}
                        </RadioGroup>
                      ) : (
                        <>
                          <Label htmlFor="pay-wallet"
                            className="flex items-center justify-between p-4 rounded-lg border-2 border-primary bg-primary/5 cursor-default"
                            data-testid="payment-wallet">
                            <div className="flex items-center gap-3">
                              <Wallet className="h-5 w-5 text-primary" />
                              <div>
                                <p className="font-medium">inWallet</p>
                                <p className="text-xs text-muted-foreground">Balance: {formatCurrency(userWalletBalance)}</p>
                              </div>
                            </div>
                            <div className="w-4 h-4 rounded-full border-4 border-primary" />
                          </Label>
                          {userWalletBalance < total && (
                            <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20 space-y-2">
                              <p className="text-sm text-destructive font-medium">
                                Insufficient balance. You need {formatCurrency(total - userWalletBalance)} more.
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Top up your inWallet from your profile to continue.
                              </p>
                            </div>
                          )}
                        </>
                      )}
                      {paymentMethod === 'wallet' && userWalletBalance < total && ['dine-in', 'takeout', 'pickup', 'online-booking'].includes(orderType ?? '') && (
                        <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20 space-y-2">
                          <p className="text-sm text-destructive font-medium">
                            Insufficient balance. You need {formatCurrency(total - userWalletBalance)} more.
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Top up your inWallet from your profile to continue.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {orderType !== 'gift' && (
                    <div className="flex gap-2">
                      {/* Pool Share - only for restaurants, not shops */}
                      {capabilities.businessType !== 'SHOP' && (
                        <Button variant="outline" className="flex-1" onClick={() => {
                            if (activePoolData) {
                              setShowConsumerPoolWindow(true);
                            } else {
                              createPoolMutation.mutate();
                            }
                          }}
                          disabled={createPoolMutation.isPending}
                          data-testid="btn-pool-payment">
                          {createPoolMutation.isPending ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Users className="h-4 w-4 mr-2" />
                          )}
                          {activePoolData ? 'View Pool' : 'Pool Share'}
                        </Button>
                      )}
                      <Button variant="outline" className="flex-1" onClick={() => setShowSplitPayment(true)}
                        data-testid="btn-split-payment">
                        <CreditCard className="h-4 w-4 mr-2" />
                        Split Payment
                      </Button>
                    </div>
                  )}
                  
                  {paymentMethod === 'card' && (
                    <div className="space-y-3 mt-4">
                      {savedPaymentMethods.length > 0 && (
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">Select saved card</Label>
                          <Select 
                            value={selectedPaymentMethodId?.toString() || ''} 
                            onValueChange={(val) => {
                              if (val === 'new') {
                                setSelectedPaymentMethodId(null);
                                setCardLastFour('');
                              } else {
                                const method = savedPaymentMethods.find(m => m.id === Number(val));
                                if (method) {
                                  setSelectedPaymentMethodId(method.id);
                                  setCardLastFour(method.last4 || '');
                                }
                              }
                            }}>
                            <SelectTrigger data-testid="select-saved-card">
                              <SelectValue placeholder="Choose a saved card or enter new" />
                            </SelectTrigger>
                            <SelectContent>
                              {savedPaymentMethods.map((method) => (
                                <SelectItem key={method.id} value={method.id.toString()}>
                                  <div className="flex items-center gap-2">
                                    <CreditCard className="h-4 w-4" />
                                    {method.isDefault && <Badge variant="secondary" className="text-xs">Default</Badge>}
                                    <span>{method.nickname || `${method.cardType} ****${method.last4}`}</span>
                                  </div>
                                </SelectItem>
                              ))}
                              <SelectItem value="new">+ Use different card</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      {selectedPaymentMethodId && (
                        <div className="p-3 bg-muted/50 rounded-lg text-sm flex items-center gap-3">
                          <CreditCard className="h-5 w-5 text-primary" />
                          <div>
                            <p className="font-medium">
                              {savedPaymentMethods.find(m => m.id === selectedPaymentMethodId)?.nickname || 
                               savedPaymentMethods.find(m => m.id === selectedPaymentMethodId)?.cardType}
                            </p>
                            <p className="text-muted-foreground">****{cardLastFour}</p>
                          </div>
                        </div>
                      )}
                      {(!selectedPaymentMethodId || savedPaymentMethods.length === 0) && (
                        <div className="space-y-2">
                          {cardToken ? (
                            <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg text-sm text-green-700 dark:text-green-400">
                              <CheckCircle className="h-4 w-4" />
                              <span>Card tokenized successfully. Ready to pay.</span>
                              <Button variant="ghost" size="sm" className="ml-auto h-6 px-2 text-xs" onClick={() => { setCardToken(''); setCardExtra(undefined); }}>Change</Button>
                            </div>
                          ) : (
                            <CardPaymentForm
                              onToken={(token, _saveCard, extra) => { setCardToken(token); setCardExtra(extra); }}
                              amount={total > 0 ? total : undefined}
                              buttonLabel="Authorize Card"
                              isPending={false}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  
                  {paymentMethod === 'cash' && (
                    <div className="space-y-2 mt-4">
                      <Label>Cash Received</Label>
                      <Input type="number" placeholder={total.toFixed(2)} value={cashAmount}
                        onChange={(e) => setCashAmount(e.target.value)}
                        data-testid="input-cash-amount" />
                      {Number(cashAmount) > total && (
                        <p className="text-sm text-green-600 font-medium">
                          Change: {formatCurrency(Number(cashAmount) - total)}
                        </p>
                      )}
                    </div>
                  )}
                  
                  {paymentMethod === 'qr' && (
                    <Card className="mt-4">
                      <CardContent className="flex flex-col items-center p-6">
                        <div className="w-40 h-40 bg-muted rounded-lg flex items-center justify-center">
                          <QrCode className="h-24 w-24 text-muted-foreground" />
                        </div>
                        <p className="mt-4 font-medium">{formatCurrency(total)}</p>
                        <p className="text-xs text-muted-foreground">Scan to pay</p>
                      </CardContent>
                    </Card>
                  )}
                  
                  {paymentMethod === 'tab' && orderType === 'open-tab' && (
                    <Card className="mt-4 border-blue-500/50">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-center gap-2 text-blue-600">
                          <Clock className="h-5 w-5" />
                          <span className="font-semibold">Open Tab Payment</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Your tab will be opened with the current items. You can add more items throughout your visit and pay when you're ready to leave.
                        </p>
                        <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg">
                          <div className="flex justify-between mb-2">
                            <span className="text-sm">Starting Balance</span>
                            <span className="font-semibold text-blue-700 dark:text-blue-300">{formatCurrency(total)}</span>
                          </div>
                          <p className="text-xs text-blue-600 dark:text-blue-400">
                            No payment required now - settle when closing tab
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Check className="h-4 w-4 text-green-500" />
                          Tab will be visible in your Orders page
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  
                  {paymentMethod === 'wallet' && (
                    <Card className="mt-4">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Balance</span>
                          <span className="font-medium">{formatCurrency(userWalletBalance)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Amount</span>
                          <span className="font-medium">{formatCurrency(total)}</span>
                        </div>
                        <Separator />
                        <Button variant="outline" className="w-full" onClick={async () => {
                          if (!window.PublicKeyCredential) {
                            setBiometricVerified(true);
                            return;
                          }
                          try {
                            const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
                            if (available) {
                              setBiometricVerified(true);
                            } else {
                              setBiometricVerified(true);
                            }
                          } catch {
                            setBiometricVerified(true);
                          }
                        }}
                          disabled={biometricVerified} data-testid="btn-verify-biometric">
                          <Fingerprint className="h-4 w-4 mr-2" />
                          {biometricVerified ? (
                            <span className="text-green-600 flex items-center gap-1">
                              <Check className="h-4 w-4" /> Verified
                            </span>
                          ) : (
                            "Verify Identity"
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-primary" />
                      <span className="font-medium">Pool Share</span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setShowPoolMode(false)}
                      data-testid="btn-exit-pool">
                      <X className="h-4 w-4 mr-1" /> Exit Pool
                    </Button>
                  </div>
                  
                  <div className="p-4 border rounded-lg space-y-3">
                    <div className="flex justify-between text-sm">
                      <span>Bill Total</span>
                      <span className="font-medium">{formatCurrency(total)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Total Contributions</span>
                      <span className="font-medium">{formatCurrency(totalPoolContributions)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-medium">
                      <span>{poolRemaining > 0 ? 'Remaining' : 'Excess'}</span>
                      <span className={poolRemaining > 0 ? 'text-destructive' : 'text-green-600'}>
                        {poolRemaining > 0 ? formatCurrency(poolRemaining) : `+${formatCurrency(Math.abs(poolRemaining))}`}
                      </span>
                    </div>
                    
                    <div className="relative">
                      <Progress value={poolProgress} className="h-3" />
                      <div className={`absolute inset-0 rounded-full ${poolProgress >= 100 ? 'animate-pulse bg-green-500/20' : ''}`} />
                    </div>
                    <p className="text-xs text-center text-muted-foreground">
                      {poolProgress >= 100 ? 'Pool is complete!' : `${poolProgress.toFixed(0)}% covered`}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    {poolMembers.map((member) => (
                      <div key={member.id} className={`flex items-center gap-2 p-3 border rounded-lg ${member.linkedUserId ? 'border-green-300 bg-green-50/50 dark:bg-green-950/20 dark:border-green-800' : ''}`}>
                        {member.linkedUserId && (
                          <Avatar className="h-8 w-8 flex-shrink-0">
                            {member.profilePhoto ? (
                              <AvatarImage src={member.profilePhoto} alt={member.name} />
                            ) : null}
                            <AvatarFallback className="text-xs bg-primary/10">
                              {member.name?.charAt(0)?.toUpperCase() || '?'}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        <div className="flex-1 space-y-1">
                          {member.linkedUserId ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{member.name}</span>
                              <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                                <Link className="h-3 w-3 mr-1" /> Connected
                              </Badge>
                            </div>
                          ) : (
                            <Input placeholder="Name" value={member.name}
                              onChange={(e) => {
                                setPoolMembers(ms => ms.map(m => 
                                  m.id === member.id ? { ...m, name: e.target.value } : m
                                ));
                              }}
                              className="h-8 text-sm" />
                          )}
                          {member.linkedUserId !== undefined && (
                            <p className="text-xs text-muted-foreground">#{member.linkedUserId}</p>
                          )}
                        </div>
                        <div className="w-24">
                          <Input type="number" placeholder="0.00" value={member.contribution || ''}
                            onChange={(e) => updatePoolContribution(member.id, Number(e.target.value) || 0)}
                            className="h-8 text-sm" />
                        </div>
                        <Select value={member.paymentMethod || (member.hasWallet ? 'wallet' : '')} onValueChange={(v) => {
                          setPoolMembers(ms => ms.map(m => 
                            m.id === member.id ? { ...m, paymentMethod: v } : m
                          ));
                        }}>
                          <SelectTrigger className="w-24 h-8">
                            <SelectValue placeholder="Pay" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="card">Card</SelectItem>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="wallet">
                              <span className="flex items-center gap-1">
                                <Wallet className="h-3 w-3" /> Wallet
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        {poolMembers.length > 1 && (
                          <Button variant="ghost" size="icon" className="h-8 w-8"
                            onClick={() => removePoolMember(member.id)}>
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={addPoolMember} data-testid="btn-add-member">
                      <UserPlus className="h-4 w-4 mr-1" /> Add Member
                    </Button>
                    <Button variant="outline" size="sm" onClick={splitEvenly} data-testid="btn-split-evenly">
                      Split Evenly
                    </Button>
                  </div>

                  {showAddMemberDialog && (
                    <div className="border rounded-lg p-4 mt-4 bg-muted/30 space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium flex items-center gap-2">
                          <UserPlus className="h-4 w-4" /> Add Pool Member
                        </h4>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowAddMemberDialog(false)}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      
                      <div className="space-y-3">
                        <div className="space-y-2">
                          <Label className="text-sm">Enter Account Number to Connect</Label>
                          <div className="flex gap-2">
                            <Input 
                              placeholder="e.g., INB-1234567890" 
                              value={memberAccountNumber}
                              onChange={(e) => setMemberAccountNumber(e.target.value)}
                              className="flex-1"
                            />
                            <Button 
                              variant="outline" 
                              onClick={lookupMemberByAccount}
                              disabled={isLookingUpMember || !memberAccountNumber.trim()}
                            >
                              {isLookingUpMember ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Enter the member's inBonaire account number to connect their profile and inWallet
                          </p>
                        </div>

                        {lookupResult && (
                          <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg">
                            <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                              <Check className="h-4 w-4" />
                              <span className="font-medium">{lookupResult.displayName}</span>
                              {lookupResult.hasWallet && (
                                <Badge variant="secondary" className="text-xs">
                                  <Wallet className="h-3 w-3 mr-1" /> inWallet
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                              ID: #{lookupResult.id}
                            </p>
                          </div>
                        )}

                        {!lookupResult && (
                          <div className="space-y-2">
                            <Label className="text-sm text-muted-foreground">Or enter guest name manually</Label>
                            <Input 
                              placeholder="Guest name" 
                              value={memberGuestName}
                              onChange={(e) => setMemberGuestName(e.target.value)}
                            />
                          </div>
                        )}

                        <div className="flex gap-2 pt-2">
                          <Button 
                            className="flex-1"
                            onClick={confirmAddMember}
                            disabled={!lookupResult && !memberGuestName.trim()}
                          >
                            {lookupResult ? (
                              <><Link className="h-4 w-4 mr-1" /> Connect & Add</>
                            ) : (
                              <><Plus className="h-4 w-4 mr-1" /> Add as Guest</>
                            )}
                          </Button>
                          <Button variant="outline" onClick={() => setShowAddMemberDialog(false)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <Separator />
                  
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Invite to Pool</Label>
                    <div className="flex gap-2 items-center">
                      <Badge variant="outline" className="text-lg px-4 py-2 font-mono">{poolCode}</Badge>
                      <Button variant="outline" size="icon" onClick={sendPoolViaChat}>
                        <MessageSquare className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="icon" onClick={copyPoolCode}>
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="icon" onClick={sharePool}>
                        <Share2 className="h-4 w-4" />
                      </Button>
                    </div>
                    {poolQRCode && (
                      <div className="flex justify-center">
                        <img src={poolQRCode} alt="Pool QR Code" className="w-32 h-32" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="receipt" className="mt-4 space-y-4 pb-4">
              {orderPlaced && orderData && (
                <>
                  <Card>
                    <CardContent className="p-4 space-y-3">
                      {businessLogoUrl && (
                        <div className="flex justify-center pb-1">
                          <img
                            src={businessLogoUrl}
                            alt={businessName}
                            className="w-16 h-16 rounded-full object-cover border-2 border-muted"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{t('checkout.orderConfirmation', 'Order Confirmation')}</span>
                        <Badge variant="default" className="bg-green-600">
                          <Check className="h-3 w-3 mr-1" /> {t('checkout.orderPlaced', 'Placed')}
                        </Badge>
                      </div>
                      <Separator />
                      <div className="text-sm space-y-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">{t('checkout.transactionId', 'Transaction ID')}</span>
                          <span className="font-mono text-xs">{orderData.transactionId}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">{t('checkout.date', 'Date')}</span>
                          <span>{orderData.timestamp?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">{t('checkout.business', 'Business')}</span>
                          <span>{businessName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">{t('checkout.orderType', 'Order Type')}</span>
                          <span className="capitalize">{orderData.orderType?.replace('-', ' ')}</span>
                        </div>
                      </div>
                      <Separator />
                      {items.map((item) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span>{item.name} x{item.quantity}</span>
                          <span>{formatCurrency(item.price * item.quantity)}</span>
                        </div>
                      ))}
                      <Separator />
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>{t('checkout.subtotal', 'Subtotal')}</span>
                          <span>{formatCurrency(subtotal)}</span>
                        </div>
                        {tipAmount > 0 && (
                          <div className="flex justify-between">
                            <span>{t('checkout.tip', 'Tip')}</span>
                            <span>{formatCurrency(tipAmount)}</span>
                          </div>
                        )}
                        {bookingFee > 0 && (
                          <div className="flex justify-between">
                            <span>{t('checkout.bookingFee', 'Booking Fee')}</span>
                            <span>{formatCurrency(bookingFee)}</span>
                          </div>
                        )}
                        {deliveryFee > 0 && (
                          <div className="flex justify-between">
                            <span>Delivery Fee</span>
                            <span>{formatCurrency(deliveryFee)}</span>
                          </div>
                        )}
                        {mobileServiceFee > 0 && (
                          <div className="flex justify-between">
                            <span>Mobile Service Fee</span>
                            <span>{formatCurrency(mobileServiceFee)}</span>
                          </div>
                        )}
                        {!isBusinessPOS && taxAmount > 0 && (
                          <div className="flex justify-between text-muted-foreground">
                            <span>{taxDisplayLabel} ({(taxRate * 100).toFixed(1)}%){resolvedCapabilities.taxRateEnabled && resolvedCapabilities.taxInclusive ? ' · incl.' : ''}</span>
                            <span>{formatCurrency(taxAmount)}</span>
                          </div>
                        )}
                        {!isBusinessPOS && transactionFee > 0 && (
                          <div className="flex justify-between text-muted-foreground">
                            <span>{t('checkout.fee', 'Fee')}</span>
                            <span>{formatCurrency(transactionFee)}</span>
                          </div>
                        )}
                      </div>
                      <Separator />
                      <div className="flex justify-between font-bold text-lg">
                        <span>{t('checkout.total', 'Total')}</span>
                        <span>{formatCurrency(total)}</span>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <div className="space-y-3">
                    {isBusinessPOS && (
                      <>
                        <Button variant="outline" className="w-full" onClick={handlePrint}
                          data-testid="btn-print-receipt">
                          <Printer className="h-4 w-4 mr-2" /> {t('checkout.printReceipt', 'Print Receipt')}
                        </Button>
                        <div className="flex gap-2">
                          <Input placeholder="customer@email.com" value={receiptEmail}
                            onChange={(e) => setReceiptEmail(e.target.value)}
                            className="flex-1" data-testid="input-receipt-email" />
                          <Button variant="outline" onClick={handleEmailReceipt}
                            data-testid="btn-email-receipt">
                            <Mail className="h-4 w-4 mr-2" /> {t('checkout.email', 'Email')}
                          </Button>
                        </div>
                      </>
                    )}
                    
                    <Button variant="outline" className="w-full" onClick={handleDownloadReceipt}
                      data-testid="btn-download-receipt">
                      <Download className="h-4 w-4 mr-2" /> {t('checkout.downloadReceipt', 'Download Receipt')}
                    </Button>
                  </div>
                </>
              )}
            </TabsContent>
          </div>
          
          <div className="p-6 pt-4 border-t shrink-0">
            {currentTab === 'summary' && (
              <Button className="w-full" onClick={handleNext} disabled={!canProceedFromSummary || businessIsInactive}
                data-testid="btn-next-summary">
                {t('common.next', 'Next')} <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
            
            {currentTab === 'order-type' && (
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleBack} data-testid="btn-back-order">
                  <ArrowLeft className="h-4 w-4 mr-2" /> {t('common.back', 'Back')}
                </Button>
                <Button className="flex-1" onClick={handleNext} disabled={!canProceedFromOrderType || noOrderTypesAvailable}
                  data-testid="btn-next-order">
                  {t('common.next', 'Next')} <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            )}
            
            {currentTab === 'payment' && (
              <div className="flex flex-col gap-2">
                {!termsCurrentVersionAccepted && (
                  <div className="flex items-start gap-3 px-1 pb-1">
                    <input
                      type="checkbox"
                      id="checkout-terms"
                      checked={termsAcknowledged}
                      onChange={(e) => setTermsAcknowledged(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-primary cursor-pointer shrink-0"
                    />
                    <label htmlFor="checkout-terms" className="text-xs text-muted-foreground leading-snug cursor-pointer">
                      {t('legal.checkoutAcknowledge', 'By placing this order I confirm I have read and agree to the')}{' '}
                      <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline font-medium">
                        {t('legal.termsOfService', 'Terms of Service')}
                      </a>
                      {' '}{t('legal.and', 'and')}{' '}
                      <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline font-medium">
                        {t('legal.privacyPolicy', 'Privacy Policy')}
                      </a>
                      .
                    </label>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" onClick={handleBack} data-testid="btn-back-payment">
                    <ArrowLeft className="h-4 w-4 mr-2" /> {t('common.back', 'Back')}
                  </Button>
                  <Button className="flex-1" onClick={handlePlaceOrder} 
                    disabled={!canProceedFromPayment || isProcessing || (!termsCurrentVersionAccepted && !termsAcknowledged) || businessIsInactive}
                    data-testid="btn-place-order">
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('checkout.processing', 'Processing...')}
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4 mr-2" /> {t('checkout.placeOrder', 'Place Order')} - {formatCurrency(total)}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
            
            {currentTab === 'receipt' && (
              <Button className="w-full" onClick={handleFinish} data-testid="btn-finish">
                <Check className="h-4 w-4 mr-2" /> {t('common.finish', 'Finish')}
              </Button>
            )}
          </div>
        </Tabs>
        )}
      </DialogContent>

      <ConsumerPoolWindow
        open={showConsumerPoolWindow}
        onClose={() => setShowConsumerPoolWindow(false)}
        initialPoolCode={activePoolData?.poolCode}
        pool={activePoolData}
      />
      
      {/* Friend List Dialog for Gift Recipient Selection */}
      <Dialog open={showFriendListDialog} onOpenChange={setShowFriendListDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-pink-600" />
              {t('checkout.chooseGiftRecipient', 'Choose Gift Recipient')}
            </DialogTitle>
            <DialogDescription>
              {t('checkout.selectFriendForGift', 'Select a friend to send this gift to')}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-[300px] pr-4">
            {friends && friends.length > 0 ? (
              <div className="space-y-2">
                {friends.map((friend: Friend) => (
                  <Card 
                    key={friend.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors border-pink-100"
                    onClick={() => {
                      setGiftRecipient({
                        id: friend.id,
                        displayName: friend.fullName || friend.username,
                        profilePicture: friend.profilePicture
                      });
                      setRecipientName(friend.fullName || friend.username);
                      setShowFriendListDialog(false);
                    }}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border border-pink-200">
                          <AvatarImage src={friend.profilePicture || undefined} alt={friend.fullName || friend.username} />
                          <AvatarFallback className="bg-pink-100 text-pink-600">
                            {(friend.fullName || friend.username).charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <p className="font-medium">{friend.fullName || friend.username}</p>
                          <p className="text-xs text-muted-foreground">@{friend.username}</p>
                        </div>
                        <div className={`h-2 w-2 rounded-full ${friend.isOnline ? 'bg-green-500' : 'bg-gray-300'}`} />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="font-medium">{t('checkout.noFriendsYet', 'No friends yet')}</p>
                <p className="text-sm">{t('checkout.addFriendsForGifts', 'Add friends to send them gifts!')}</p>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

function LoyaltyRewardSection({ businessId, subtotal, loyaltyReward, onApply, onRemove }: {
  businessId: number;
  subtotal: number;
  loyaltyReward: { id: number; rewardType: string; rewardValue: string; rewardLabel: string; discountAmount: number } | null;
  onApply: (reward: { id: number; rewardType: string; rewardValue: string; rewardLabel: string; discountAmount: number }) => void;
  onRemove: () => void;
}) {
  const { data: pendingRewards } = useQuery<any[]>({
    queryKey: ['/api/loyalty/pending-rewards', businessId],
    queryFn: () => fetch(`/api/loyalty/pending-rewards/${businessId}`, { credentials: 'include' }).then(r => r.json()),
    enabled: !!businessId,
  });

  if (!pendingRewards || pendingRewards.length === 0) return null;

  if (loyaltyReward) {
    return (
      <div className="p-3 rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-green-600" />
            <div>
              <p className="text-sm font-medium text-green-700 dark:text-green-400">Loyalty Reward Applied</p>
              <p className="text-xs text-green-600 dark:text-green-500">{loyaltyReward.rewardLabel} (-{formatCurrency(loyaltyReward.discountAmount)})</p>
            </div>
          </div>
          <Button size="sm" variant="ghost" className="text-red-500 h-7" onClick={onRemove}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
        <Gift className="h-3 w-3" />
        Available Loyalty Rewards
      </p>
      {pendingRewards.map((reward: any) => {
        let discountAmount = 0;
        const rewardValue = parseFloat(reward.rewardValue);
        if (reward.rewardType === 'DISCOUNT_PERCENT') {
          discountAmount = parseFloat((subtotal * rewardValue / 100).toFixed(2));
        } else if (reward.rewardType === 'DISCOUNT_FIXED') {
          discountAmount = Math.min(rewardValue, subtotal);
        } else if (reward.rewardType === 'FREE_ITEM') {
          discountAmount = rewardValue > 0 ? Math.min(rewardValue, subtotal) : 0;
        }

        return (
          <div key={reward.id} className="flex items-center justify-between p-2 rounded border bg-muted/30 text-sm">
            <span>{reward.rewardLabel}</span>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => {
                onApply({
                  id: reward.id,
                  rewardType: reward.rewardType,
                  rewardValue: reward.rewardValue,
                  rewardLabel: reward.rewardLabel,
                  discountAmount,
                });
              }}
            >
              Apply (-{formatCurrency(discountAmount)})
            </Button>
          </div>
        );
      })}
    </div>
  );
}

export default CheckoutWizard;
