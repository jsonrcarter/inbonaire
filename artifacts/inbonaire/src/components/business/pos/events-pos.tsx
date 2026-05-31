import * as React from "react";
import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { usePosOffline } from "@/hooks/use-pos-offline";
import { useQuery, useMutation } from "@tanstack/react-query";
import jsQR from "jsqr";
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
import { Textarea } from "@/components/ui/textarea";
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
  Printer,
  CheckCircle,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  MapPin,
  Ticket,
  QrCode,
  ScanLine,
  Users,
  Edit,
  Eye,
  BarChart3,
  PartyPopper,
  Check,
  X,
  Loader2,
  WifiOff,
  Camera,
  CameraOff,
  RefreshCw,
  Keyboard
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { TRANSACTION_FEES, formatCurrency } from "@shared/pricing";
import { EVENT_CATEGORIES, getEventCategoryLabel, normalizeEventCategory } from "@shared/constants";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";

interface EventsPOSProps {
  businessAccount: any;
  business: any;
}

interface Event {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  location: string | null;
  startDate: string;
  endDate: string | null;
  category: string | null;
  organizer: string | null;
  ticketLink: string | null;
  price: string | null;
  ticketsAvailable: boolean | null;
  businessId: number | null;
  createdBy: number | null;
  status: string | null;
  refundsEnabled: boolean | null;
  createdAt: string;
  updatedAt: string;
}

interface EventTicketTypeData {
  id: number;
  eventId: number;
  ticketType: string;
  price: string;
  totalAvailable: number;
  soldCount: number | null;
  maxPerUser: number | null;
  description: string | null;
  availableTickets: number;
  isSoldOut: boolean;
}

interface CartItem {
  eventId: number;
  eventName: string;
  ticketType: string;
  price: number;
  quantity: number;
}

interface ScannedTicket {
  ticketId: string;
  eventName: string;
  attendeeName: string;
  ticketType: string;
  status: 'valid' | 'used' | 'invalid';
  checkedInAt?: string;
}


export function EventsPOS({ businessAccount, business }: EventsPOSProps) {
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder } = usePosOffline(business?.id, 'events');
  const { toast } = useToast();
  const { t } = useLanguage();

  const { data: eventCategories = [] } = useQuery({
    queryKey: ['/api/events/categories'],
    initialData: [
      { id: "all", name: "All Events", icon: "🎉" },
      ...EVENT_CATEGORIES,
    ]
  });
  
  const [activeTab, setActiveTab] = useState<"sell" | "manage" | "scanner" | "analytics">("sell");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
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
  const createEventMutation = useMutation({
    mutationFn: async (eventData: any) => {
      const res = await apiRequest("POST", "/api/events", eventData);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create event");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t('pos.eventCreatedSuccessfully', 'Event created successfully!') });
      setShowCreateEventDialog(false);
      setEventForm({
        title: "",
        description: "",
        date: "",
        startTime: "",
        endTime: "",
        location: "",
        capacity: "",
        ticketPrice: "",
        vipPrice: "",
        category: "party"
      });
      queryClient.invalidateQueries({ queryKey: ['/api/events/business', business?.id] });
    },
    onError: (error: Error) => {
      toast({ title: t('pos.createEventError', 'Failed to create event'), description: error.message, variant: "destructive" });
    }
  });

  const handleCreateEvent = () => {
    if (!eventForm.title || !eventForm.date || !eventForm.startTime || !eventForm.ticketPrice) {
      toast({ title: t('pos.missingInformation', 'Missing Information'), description: t('pos.fillRequiredFieldsEvent', 'Please fill in all required fields (Name, Date, Start Time, Price)'), variant: "destructive" });
      return;
    }

    const startDate = new Date(`${eventForm.date}T${eventForm.startTime}`);
    const endDate = eventForm.endTime ? new Date(`${eventForm.date}T${eventForm.endTime}`) : null;

    if (endDate && endDate <= startDate) {
      toast({ title: t('pos.invalidDates', 'Invalid Dates'), description: t('pos.endDateMustBeAfterStart', 'End date must be after start date'), variant: "destructive" });
      return;
    }

    createEventMutation.mutate({
      title: eventForm.title,
      description: eventForm.description || null,
      location: eventForm.location || null,
      startDate: startDate.toISOString(),
      endDate: endDate?.toISOString() || null,
      category: eventForm.category,
      price: eventForm.ticketPrice || "0",
      businessId: business.id,
      createdBy: business.ownerId,
      status: 'published'
    });
  };

  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [selectedTicketType, setSelectedTicketType] = useState<"standard" | "vip">("standard");
  const [ticketQuantity, setTicketQuantity] = useState("1");
  
  const [showCreateEventDialog, setShowCreateEventDialog] = useState(false);
  const [eventForm, setEventForm] = useState({
    title: "",
    description: "",
    date: "",
    startTime: "",
    endTime: "",
    location: "",
    capacity: "",
    ticketPrice: "",
    vipPrice: "",
    category: "party"
  });
  
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  
  const [scannerInput, setScannerInput] = useState("");
  const [scannedTickets, setScannedTickets] = useState<ScannedTicket[]>([]);
  const [showScanResult, setShowScanResult] = useState(false);
  const [lastScannedTicket, setLastScannedTicket] = useState<ScannedTicket | null>(null);
  const [scannerMode, setScannerMode] = useState<"camera" | "manual">("camera");
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string | null>(null);
  const scanCooldownRef = useRef(false);

  const { data: events = [] } = useQuery<Event[]>({
    queryKey: ['/api/events/business', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/events/business/${business?.id}`);
      if (!res.ok) throw new Error('Failed to fetch events');
      return res.json();
    },
    enabled: !!business?.id
  });

  const [ticketTypesMap, setTicketTypesMap] = useState<Record<number, EventTicketTypeData[]>>({});

  const { data: allTicketTypes } = useQuery<EventTicketTypeData[]>({
    queryKey: ['/api/events/ticket-types-batch', events.map(e => e.id).join(',')],
    queryFn: async () => {
      if (events.length === 0) return [];
      const results: EventTicketTypeData[] = [];
      for (const event of events) {
        try {
          const res = await fetch(`/api/events/${event.id}/ticket-types`);
          if (res.ok) {
            const types = await res.json();
            results.push(...types);
          }
        } catch {}
      }
      return results;
    },
    enabled: events.length > 0
  });

  React.useEffect(() => {
    if (allTicketTypes) {
      const map: Record<number, EventTicketTypeData[]> = {};
      for (const tt of allTicketTypes) {
        if (!map[tt.eventId]) map[tt.eventId] = [];
        map[tt.eventId].push(tt);
      }
      setTicketTypesMap(map);
    }
  }, [allTicketTypes]);

  const getEventTicketPrice = (event: Event): number => {
    const types = ticketTypesMap[event.id];
    if (types && types.length > 0) {
      const general = types.find(t => t.ticketType === 'GENERAL') || types[0];
      return parseFloat(general.price) || 0;
    }
    return parseFloat(event.price || '0');
  };

  const getEventVipPrice = (event: Event): number | null => {
    const types = ticketTypesMap[event.id];
    if (types) {
      const vip = types.find(t => t.ticketType === 'VIP');
      if (vip) return parseFloat(vip.price) || 0;
    }
    return null;
  };

  const getEventCapacity = (event: Event): number => {
    const types = ticketTypesMap[event.id];
    if (types && types.length > 0) {
      return types.reduce((sum, t) => sum + t.totalAvailable, 0);
    }
    return 0;
  };

  const getEventTicketsSold = (event: Event): number => {
    const types = ticketTypesMap[event.id];
    if (types && types.length > 0) {
      return types.reduce((sum, t) => sum + (t.soldCount || 0), 0);
    }
    return 0;
  };

  const getEventAvailable = (event: Event): number => {
    return getEventCapacity(event) - getEventTicketsSold(event);
  };

  const formatEventDate = (dateStr: string): string => {
    try {
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return dateStr;
    }
  };

  const formatEventTime = (dateStr: string): string => {
    try {
      return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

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
      setCustomerEmail("");
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      toast({ title: t('pos.ticketsSoldSuccessfully', 'Tickets sold successfully!') });
    },
    onError: () => {
      toast({ title: t('pos.failedToProcessSale', 'Failed to process sale'), variant: "destructive" });
    }
  });

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const matchesSearch = (event.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (event.description || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || normalizeEventCategory(event.category) === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [events, searchTerm, selectedCategory]);

  const publishedEvents = filteredEvents.filter(e => e.status === 'published' || e.status === 'active' || e.status === 'sold_out');

  const openTicketDialog = (event: Event) => {
    if (event.status === 'sold_out') {
      toast({ title: t('pos.eventSoldOut', 'This event is sold out'), variant: "destructive" });
      return;
    }
    if (event.status !== 'published' && event.status !== 'active') {
      toast({ title: t('pos.eventNotAvailable', 'This event is not available for sale'), variant: "destructive" });
      return;
    }
    setSelectedEvent(event);
    setSelectedTicketType("standard");
    setTicketQuantity("1");
    setShowEventDialog(true);
  };

  const addToCart = () => {
    if (!selectedEvent) return;

    const quantity = parseInt(ticketQuantity) || 1;
    const vipPrice = getEventVipPrice(selectedEvent);
    const price = selectedTicketType === 'vip' && vipPrice !== null
      ? vipPrice
      : getEventTicketPrice(selectedEvent);

    const capacity = getEventCapacity(selectedEvent);
    const available = getEventAvailable(selectedEvent);
    if (capacity > 0 && available <= 0) {
      toast({ title: t('pos.eventSoldOut', 'This event is sold out'), variant: "destructive" });
      return;
    }
    if (capacity > 0 && quantity > available) {
      toast({ title: `${t('pos.only', 'Only')} ${available} ${t('pos.ticketsAvailable', 'tickets available')}`, variant: "destructive" });
      return;
    }

    const existingIndex = cart.findIndex(
      item => item.eventId === selectedEvent.id && item.ticketType === selectedTicketType
    );

    if (existingIndex >= 0) {
      setCart(prev => prev.map((item, i) => 
        i === existingIndex ? { ...item, quantity: item.quantity + quantity } : item
      ));
    } else {
      setCart(prev => [...prev, {
        eventId: selectedEvent.id,
        eventName: selectedEvent.title,
        ticketType: selectedTicketType,
        price,
        quantity
      }]);
    }

    setShowEventDialog(false);
    toast({ title: `${t('pos.added', 'Added')} ${quantity} ${selectedTicketType} ${t('pos.ticketsFor', 'ticket(s) for')} ${selectedEvent.title}` });
  };

  const updateQuantity = (index: number, delta: number) => {
    setCart(prev => {
      return prev.map((item, i) => {
        if (i === index) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0);
    });
  };

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const clearCart = () => setCart([]);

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

  const canCheckout = () => {
    return cart.length > 0 && customerName && customerEmail;
  };

  const handleCheckout = () => {
    if (!canCheckout()) {
      toast({ title: t('pos.enterNameAndEmail', 'Please enter customer name and email'), variant: "destructive" });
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
        eventId: item.eventId,
        name: `${item.eventName} - ${item.ticketType} ticket`,
        price: item.price.toString(),
        quantity: item.quantity,
        ticketType: item.ticketType
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      totalAmount: total.toFixed(2),
      paymentMethod,
      orderType: 'EVENT_TICKET',
      customerName,
      customerPhone: customerPhone || null,
      customerEmail,
      status: 'COMPLETED',
      locationId: business?.locationId || null
    };

    if (!isOnline) {
      const { offlineOrder } = queueOfflineOrder(orderData);
      setLastOrder(offlineOrder);
      setShowCheckout(false);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      setCustomerPhone("");
      return;
    }
    createOrderMutation.mutate(orderData);
  };

  const pendingScanTokenRef = useRef<string>("");

  const validateTicketMutation = useMutation({
    mutationFn: async (token: string) => {
      pendingScanTokenRef.current = token;
      return apiRequest("POST", "/api/qr/tokens/validate", { 
        token,
        businessId: business?.id
      });
    },
    onSuccess: async (response) => {
      const currentToken = pendingScanTokenRef.current;
      const result = await response.json();
      if (result.valid) {
        const scannedTicket: ScannedTicket = {
          ticketId: currentToken,
          eventName: result.contextData?.eventName || result.eventName || "Event",
          attendeeName: result.contextData?.attendeeName || result.ticketNumber || "Guest",
          ticketType: result.contextData?.ticketType || "Standard",
          status: 'valid',
          checkedInAt: new Date().toLocaleTimeString()
        };
        setLastScannedTicket(scannedTicket);
        setScannedTickets(prev => [scannedTicket, ...prev]);
        toast({ title: t('pos.ticketValidated', 'Ticket validated successfully!') });
      } else {
        const errorTicket: ScannedTicket = {
          ticketId: currentToken,
          eventName: "",
          attendeeName: "",
          ticketType: "",
          status: result.error?.includes("used") || result.error?.includes("already") ? 'used' : 'invalid'
        };
        setLastScannedTicket(errorTicket);
        toast({ title: result.error || "Invalid ticket", variant: "destructive" });
      }
      setShowScanResult(true);
      setScannerInput("");
      pendingScanTokenRef.current = "";
    },
    onError: () => {
      const errorTicket: ScannedTicket = {
        ticketId: pendingScanTokenRef.current,
        eventName: "",
        attendeeName: "",
        ticketType: "",
        status: 'invalid'
      };
      setLastScannedTicket(errorTicket);
      setShowScanResult(true);
      setScannerInput("");
      pendingScanTokenRef.current = "";
      toast({ title: t('pos.failedToValidateTicket', 'Failed to validate ticket'), variant: "destructive" });
    }
  });

  const handleScanTicket = () => {
    if (!scannerInput.trim()) return;
    
    const token = scannerInput.trim();
    if (token.startsWith("eve_") || token.length >= 32) {
      validateTicketMutation.mutate(token);
    } else {
      const errorTicket: ScannedTicket = {
        ticketId: token,
        eventName: "",
        attendeeName: "",
        ticketType: "",
        status: 'invalid'
      };
      setLastScannedTicket(errorTicket);
      setShowScanResult(true);
      setScannerInput("");
      toast({ title: t('pos.invalidTicketFormat', 'Invalid ticket format'), description: t('pos.invalidTicketFormatDesc', 'Expected a valid ticket code starting with "eve_" or a 32-character QR code. Please scan again.'), variant: "destructive" });
    }
  };

  const cameraStartingRef = useRef(false);

  const startCamera = useCallback(async () => {
    if (cameraStartingRef.current || streamRef.current) return;
    cameraStartingRef.current = true;
    try {
      setCameraError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        streamRef.current = mediaStream;
        setIsCameraActive(true);
        lastScannedRef.current = null;
        scanCooldownRef.current = false;
      } else {
        mediaStream.getTracks().forEach(track => track.stop());
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setCameraError('Camera permission denied. Please allow camera access in your browser settings.');
      } else if (err instanceof DOMException && err.name === 'NotFoundError') {
        setCameraError('No camera found on this device.');
      } else {
        setCameraError('Unable to access camera. Please check permissions.');
      }
    } finally {
      cameraStartingRef.current = false;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setIsCameraActive(false);
  }, []);

  const handleCameraScan = useCallback((token: string) => {
    if (scanCooldownRef.current || validateTicketMutation.isPending || showScanResult) return;
    scanCooldownRef.current = true;

    if (token.startsWith("eve_") || token.startsWith("qr_") || token.length >= 32) {
      validateTicketMutation.mutate(token);
    } else {
      const errorTicket: ScannedTicket = {
        ticketId: token,
        eventName: "",
        attendeeName: "",
        ticketType: "",
        status: 'invalid'
      };
      setLastScannedTicket(errorTicket);
      setShowScanResult(true);
      toast({ title: 'Invalid ticket format', variant: "destructive" });
    }
  }, [validateTicketMutation, toast, showScanResult]);

  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isCameraActive) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
      animationRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert'
    });

    if (code && code.data && code.data !== lastScannedRef.current) {
      lastScannedRef.current = code.data;
      handleCameraScan(code.data);
    }

    animationRef.current = requestAnimationFrame(scanFrame);
  }, [isCameraActive, handleCameraScan]);

  useEffect(() => {
    if (isCameraActive) {
      animationRef.current = requestAnimationFrame(scanFrame);
    }
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isCameraActive, scanFrame]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'scanner') {
      stopCamera();
    }
  }, [activeTab, stopCamera]);

  const resetDoorScan = useCallback(() => {
    setShowScanResult(false);
    setLastScannedTicket(null);
    lastScannedRef.current = null;
    scanCooldownRef.current = false;
    pendingScanTokenRef.current = "";
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published':
      case 'active': return 'bg-green-100 text-green-800';
      case 'sold_out': return 'bg-red-100 text-red-800';
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getScanStatusColor = (status: string) => {
    switch (status) {
      case 'valid': return 'bg-green-500';
      case 'used': return 'bg-yellow-500';
      case 'invalid': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const totalRevenue = events.reduce((sum, e) => sum + (getEventTicketsSold(e) * getEventTicketPrice(e)), 0);
  const totalTicketsSold = events.reduce((sum, e) => sum + getEventTicketsSold(e), 0);
  const totalCapacity = events.reduce((sum, e) => sum + getEventCapacity(e), 0);

  return (
    <div className="flex flex-col gap-4">
      <CustomerProfileLookup
        onCustomerSelect={(customer) => {
          setSelectedCustomer(customer);
          if (customer.fullName) setCustomerName(customer.fullName);
          if (customer.email) setCustomerEmail(customer.email);
          if (customer.phone) setCustomerPhone(customer.phone);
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
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="sell" className="flex items-center gap-2">
            <Ticket className="h-4 w-4" />
            {t('pos.sellTickets', 'Sell Tickets')}
          </TabsTrigger>
          <TabsTrigger value="manage" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {t('pos.manageEvents', 'Manage Events')}
          </TabsTrigger>
          <TabsTrigger value="scanner" className="flex items-center gap-2">
            <ScanLine className="h-4 w-4" />
            {t('pos.doorScanner', 'Door Scanner')}
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            {t('pos.analytics', 'Analytics')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sell" className="mt-4">
          <Card className="p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  {t('pos.attendeeName', 'Attendee Name')} *
                </Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t('pos.fullName', 'Full name')}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  {t('pos.email', 'Email')} *
                </Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder={t('pos.emailForTickets', 'Email for tickets')}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Phone className="h-4 w-4" />
                  {t('pos.phone', 'Phone')}
                </Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t('pos.phoneOptionalPlaceholder', 'Phone (optional)')}
                />
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:h-[calc(100vh-450px-var(--bottom-nav-height))] lg:min-h-[400px]">
            <div className="lg:col-span-2 flex flex-col">
              <Card className="flex-1 flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <PartyPopper className="h-5 w-5" />
                        {t('pos.availableEvents', 'Available Events')}
                      </CardTitle>
                      <CardDescription>{t('pos.selectEventsToSell', 'Select events to sell tickets')}</CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder={t('pos.searchEvents', 'Search events...')}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <ScrollArea className="w-full whitespace-nowrap mt-2">
                    <div className="flex gap-2">
                      {eventCategories.map(cat => (
                        <Button
                          key={cat.id}
                          variant={selectedCategory === cat.id ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(cat.id)}
                        >
                          <span className="mr-1">{cat.icon}</span>
                          {t(`pos.eventCat_${cat.id}`, cat.name)}
                        </Button>
                      ))}
                    </div>
                  </ScrollArea>
                </CardHeader>
                <CardContent className="flex-1 overflow-hidden">
                  <ScrollArea className="h-full">
                    {publishedEvents.length === 0 ? (
                      <div className="flex items-center justify-center h-40">
                        <p className="text-muted-foreground">{t('pos.noEventsAvailable', 'No events available')}</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {publishedEvents.map(event => (
                          <button
                            key={event.id}
                            onClick={() => openTicketDialog(event)}
                            disabled={event.status === 'sold_out'}
                            className={`p-4 border rounded-lg text-left transition-colors ${
                              event.status === 'sold_out' 
                                ? 'opacity-50 cursor-not-allowed' 
                                : 'hover:border-primary hover:bg-accent'
                            }`}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <Badge className={getStatusColor(event.status || 'draft')}>{event.status || 'draft'}</Badge>
                              {event.category && <Badge variant="outline">{getEventCategoryLabel(event.category)}</Badge>}
                            </div>
                            <p className="font-medium">{event.title}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{event.description || ''}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                              <Calendar className="h-3 w-3" />
                              <span>{formatEventDate(event.startDate)}</span>
                              <Clock className="h-3 w-3 ml-2" />
                              <span>{formatEventTime(event.startDate)}</span>
                            </div>
                            {event.location && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                                <MapPin className="h-3 w-3" />
                                <span>{event.location}</span>
                              </div>
                            )}
                            <div className="flex items-center justify-between mt-2">
                              <div>
                                <p className="font-semibold text-primary">${getEventTicketPrice(event).toFixed(2)}</p>
                                {getEventVipPrice(event) !== null && (
                                  <p className="text-xs text-muted-foreground">VIP: ${getEventVipPrice(event)!.toFixed(2)}</p>
                                )}
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-muted-foreground">
                                  <Users className="h-3 w-3 inline mr-1" />
                                  {getEventTicketsSold(event)}/{getEventCapacity(event)}
                                </p>
                              </div>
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
                    {t('pos.ticketCart', 'Ticket Cart')}
                    {cart.length > 0 && (
                      <Badge variant="secondary">{cart.reduce((s, i) => s + i.quantity, 0)}</Badge>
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
                      <Ticket className="h-12 w-12 mb-2" />
                      <p>{t('pos.noTicketsSelected', 'No tickets selected')}</p>
                      <p className="text-sm">{t('pos.clickEventsToAdd', 'Click on events to add')}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item, index) => (
                        <div key={index} className="p-3 border rounded-lg">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <p className="font-medium">{item.eventName}</p>
                              <Badge variant="secondary" className="text-xs mt-1">
                                {item.ticketType} {t('pos.ticket', 'ticket')}
                              </Badge>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive"
                              onClick={() => removeFromCart(index)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => updateQuantity(index, -1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-8 text-center font-medium">{item.quantity}</span>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => updateQuantity(index, 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                            <p className="font-semibold">${(item.price * item.quantity).toFixed(2)}</p>
                          </div>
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
                  {t('pos.sellTickets', 'Sell Tickets')} ${total.toFixed(2)}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="manage" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">{t('pos.yourEvents', 'Your Events')}</h3>
            <Button onClick={() => setShowCreateEventDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              {t('pos.createEvent', 'Create Event')}
            </Button>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.map(event => (
              <Card key={event.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <Badge className={getStatusColor(event.status || 'draft')}>{event.status || 'draft'}</Badge>
                    <div className="flex gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7"
                        onClick={() => {
                          setSelectedEvent(event);
                          setShowEventDialog(true);
                        }}
                        title={t('pos.viewEventDetails', 'View event details')}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7"
                        onClick={() => {
                          const dateObj = new Date(event.startDate);
                          const dateStr = dateObj.toISOString().split('T')[0];
                          const startTimeStr = dateObj.toTimeString().slice(0, 5);
                          const endTimeStr = event.endDate ? new Date(event.endDate).toTimeString().slice(0, 5) : '';
                          const vipPrice = getEventVipPrice(event);
                          setEventForm({
                            title: event.title,
                            description: event.description || '',
                            date: dateStr,
                            startTime: startTimeStr,
                            endTime: endTimeStr,
                            location: event.location || '',
                            capacity: String(getEventCapacity(event)),
                            ticketPrice: String(getEventTicketPrice(event)),
                            vipPrice: vipPrice !== null ? String(vipPrice) : "",
                            category: event.category || 'party'
                          });
                          setSelectedEvent(event);
                          setShowCreateEventDialog(true);
                        }}
                        title={t('pos.editEvent', 'Edit event')}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="text-lg">{event.title}</CardTitle>
                  <CardDescription>{event.description || ''}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>{formatEventDate(event.startDate)}</span>
                    <Clock className="h-4 w-4 ml-2" />
                    <span>{formatEventTime(event.startDate)}{event.endDate ? ` - ${formatEventTime(event.endDate)}` : ''}</span>
                  </div>
                  {event.location && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      <span>{event.location}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div>
                      <p className="font-semibold">${getEventTicketPrice(event).toFixed(2)}</p>
                      {getEventVipPrice(event) !== null && <p className="text-xs text-muted-foreground">{t('pos.vip', 'VIP')}: ${getEventVipPrice(event)!.toFixed(2)}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{getEventTicketsSold(event)}/{getEventCapacity(event)}</p>
                      <p className="text-xs text-muted-foreground">{t('pos.ticketsSold', 'tickets sold')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="scanner" className="mt-4">
          <div className="grid gap-4 md:grid-cols-3 mb-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.checkedIn', 'Checked In')}</p>
                    <p className="text-2xl font-bold text-green-600">{scannedTickets.filter(t => t.status === 'valid').length}</p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.rejected', 'Rejected')}</p>
                    <p className="text-2xl font-bold text-red-600">{scannedTickets.filter(t => t.status === 'invalid' || t.status === 'used').length}</p>
                  </div>
                  <X className="h-8 w-8 text-red-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.totalScanned', 'Total Scanned')}</p>
                    <p className="text-2xl font-bold">{scannedTickets.length}</p>
                  </div>
                  <ScanLine className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ScanLine className="h-5 w-5" />
                      {t('pos.doorScanner', 'Door Scanner')}
                    </CardTitle>
                    <CardDescription>{t('pos.pointCameraAtTicketQr', 'Point camera at ticket QR code to check in')}</CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant={scannerMode === 'camera' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => { setScannerMode('camera'); resetDoorScan(); }}
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={scannerMode === 'manual' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => { setScannerMode('manual'); stopCamera(); resetDoorScan(); }}
                    >
                      <Keyboard className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {scannerMode === 'camera' ? (
                  <div className="space-y-3">
                    <div className="relative aspect-[4/3] bg-black rounded-lg overflow-hidden">
                      <video
                        ref={videoRef}
                        className="w-full h-full object-cover"
                        playsInline
                        muted
                      />
                      <canvas ref={canvasRef} className="hidden" />

                      {!isCameraActive && !cameraError && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3">
                          <Camera className="h-12 w-12 text-white/60" />
                          <Button onClick={startCamera} variant="secondary" size="lg">
                            <Camera className="h-5 w-5 mr-2" />
                            {t('pos.startScanning', 'Start Scanning')}
                          </Button>
                          <p className="text-white/50 text-xs text-center px-4">
                            {t('pos.cameraPermNote', 'Camera permission is required to scan tickets')}
                          </p>
                        </div>
                      )}

                      {cameraError && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-4 text-center">
                          <CameraOff className="h-12 w-12 text-red-400 mb-3" />
                          <p className="text-white text-sm mb-3">{cameraError}</p>
                          <Button onClick={startCamera} variant="secondary" size="sm">
                            <RefreshCw className="h-4 w-4 mr-2" />
                            {t('pos.tryAgain', 'Try Again')}
                          </Button>
                        </div>
                      )}

                      {isCameraActive && !showScanResult && (
                        <div className="absolute inset-0 pointer-events-none">
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-white/30 rounded-lg">
                            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-green-400 rounded-tl-lg" />
                            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-green-400 rounded-tr-lg" />
                            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-green-400 rounded-bl-lg" />
                            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-green-400 rounded-br-lg" />
                          </div>
                          <div className="absolute bottom-4 left-0 right-0 text-center">
                            <span className="bg-black/60 text-white text-sm px-3 py-1 rounded-full">
                              {t('pos.pointAtQr', 'Point at ticket QR code')}
                            </span>
                          </div>
                        </div>
                      )}

                      {validateTicketMutation.isPending && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                          <div className="flex flex-col items-center gap-2 text-white">
                            <Loader2 className="h-8 w-8 animate-spin" />
                            <span>{t('pos.validating', 'Validating...')}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {isCameraActive && (
                      <Button variant="outline" size="sm" className="w-full" onClick={stopCamera}>
                        <CameraOff className="h-4 w-4 mr-2" />
                        {t('pos.stopCamera', 'Stop Camera')}
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <QrCode className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                        value={scannerInput}
                        onChange={(e) => setScannerInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleScanTicket()}
                        placeholder={t('pos.scanQrPlaceholder', 'Scan QR code or enter ticket ID...')}
                        className="pl-10 text-lg"
                        autoFocus
                      />
                    </div>
                    <Button onClick={handleScanTicket} size="lg" disabled={validateTicketMutation.isPending}>
                      {validateTicketMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
                    </Button>
                  </div>
                )}

                {showScanResult && lastScannedTicket && (
                  <div className={`p-6 rounded-lg text-center text-white ${getScanStatusColor(lastScannedTicket.status)}`}>
                    {lastScannedTicket.status === 'valid' && (
                      <>
                        <CheckCircle className="h-16 w-16 mx-auto mb-3" />
                        <p className="text-2xl font-bold mb-1">{t('pos.validTicket', 'VALID TICKET')}</p>
                        <p className="text-xl font-semibold">{lastScannedTicket.attendeeName}</p>
                        <p className="text-sm opacity-90 mt-1">{lastScannedTicket.eventName}</p>
                        <p className="text-sm opacity-90">{lastScannedTicket.ticketType} {t('pos.ticket', 'Ticket')}</p>
                        <p className="text-xs mt-2 opacity-75">{t('pos.checkedInAt', 'Checked in at')} {lastScannedTicket.checkedInAt}</p>
                      </>
                    )}
                    {lastScannedTicket.status === 'used' && (
                      <>
                        <X className="h-16 w-16 mx-auto mb-3" />
                        <p className="text-2xl font-bold mb-1">{t('pos.alreadyUsed', 'ALREADY USED')}</p>
                        <p className="text-lg">{lastScannedTicket.attendeeName || t('pos.unknownAttendee', 'Unknown')}</p>
                        <p className="text-sm opacity-90">{t('pos.ticketAlreadyCheckedIn', 'This ticket has already been checked in')}</p>
                      </>
                    )}
                    {lastScannedTicket.status === 'invalid' && (
                      <>
                        <X className="h-16 w-16 mx-auto mb-3" />
                        <p className="text-2xl font-bold mb-1">{t('pos.invalidTicket', 'INVALID TICKET')}</p>
                        <p className="text-sm opacity-90">{t('pos.ticketIdNotFound', 'This ticket ID was not found')}</p>
                      </>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-4"
                      onClick={resetDoorScan}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      {t('pos.scanNext', 'Scan Next')}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{t('pos.recentCheckIns', 'Recent Check-ins')}</span>
                  {scannedTickets.length > 0 && (
                    <Badge variant="secondary">{scannedTickets.length}</Badge>
                  )}
                </CardTitle>
                <CardDescription>{t('pos.todaysScannedTickets', "Today's scanned tickets")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  {scannedTickets.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ScanLine className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>{t('pos.noTicketsScannedYet', 'No tickets scanned yet')}</p>
                      <p className="text-xs mt-1">{t('pos.scanToStart', 'Start scanning to check in attendees')}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {scannedTickets.map((ticket, i) => (
                        <div key={i} className={`p-3 border rounded-lg flex items-center justify-between ${
                          i === 0 ? 'ring-2 ring-primary/20 bg-primary/5' : ''
                        }`}>
                          <div>
                            <p className="font-medium">{ticket.attendeeName || t('pos.unknownAttendee', 'Unknown')}</p>
                            <p className="text-xs text-muted-foreground">{ticket.eventName}{ticket.ticketType ? ` - ${ticket.ticketType}` : ''}</p>
                          </div>
                          <div className="text-right">
                            <Badge className={getScanStatusColor(ticket.status) + " text-white"}>
                              {ticket.status === 'valid' ? t('pos.checkedInBadge', 'Checked In') : ticket.status === 'used' ? t('pos.alreadyUsedBadge', 'Already Used') : t('pos.invalidBadge', 'Invalid')}
                            </Badge>
                            {ticket.checkedInAt && (
                              <p className="text-xs text-muted-foreground mt-1">{ticket.checkedInAt}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="mt-4">
          <div className="grid gap-4 md:grid-cols-4 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.totalEvents', 'Total Events')}</p>
                    <p className="text-2xl font-bold">{events.length}</p>
                  </div>
                  <Calendar className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.ticketsSoldLabel', 'Tickets Sold')}</p>
                    <p className="text-2xl font-bold">{totalTicketsSold}</p>
                  </div>
                  <Ticket className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.totalCapacity', 'Total Capacity')}</p>
                    <p className="text-2xl font-bold">{totalCapacity}</p>
                  </div>
                  <Users className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('pos.revenue', 'Revenue')}</p>
                    <p className="text-2xl font-bold text-green-600">${totalRevenue.toLocaleString()}</p>
                  </div>
                  <Banknote className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t('pos.eventPerformance', 'Event Performance')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {events.map(event => {
                  const sold = getEventTicketsSold(event);
                  const cap = getEventCapacity(event);
                  const pct = cap > 0 ? Math.round((sold / cap) * 100) : 0;
                  return (
                    <div key={event.id} className="flex items-center gap-4">
                      <div className="flex-1">
                        <p className="font-medium">{event.title}</p>
                        <p className="text-xs text-muted-foreground">{formatEventDate(event.startDate)}</p>
                      </div>
                      <div className="w-40">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span>{sold}/{cap}</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-right w-24">
                        <p className="font-semibold">${(sold * getEventTicketPrice(event)).toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground">{t('pos.revenueLabel', 'revenue')}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showEventDialog} onOpenChange={setShowEventDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedEvent?.title}</DialogTitle>
            <DialogDescription>
              {selectedEvent ? formatEventDate(selectedEvent.startDate) : ''} at {selectedEvent ? formatEventTime(selectedEvent.startDate) : ''} - {selectedEvent?.location || ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('pos.ticketType', 'Ticket Type')}</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSelectedTicketType("standard")}
                  className={`p-4 border rounded-lg text-center transition-colors ${
                    selectedTicketType === "standard" ? 'border-primary bg-primary/10' : 'hover:border-primary'
                  }`}
                >
                  <p className="font-medium">{t('pos.standard', 'Standard')}</p>
                  <p className="text-lg font-bold text-primary">${selectedEvent ? getEventTicketPrice(selectedEvent).toFixed(2) : '0.00'}</p>
                </button>
                {selectedEvent && getEventVipPrice(selectedEvent) !== null && (
                  <button
                    onClick={() => setSelectedTicketType("vip")}
                    className={`p-4 border rounded-lg text-center transition-colors ${
                      selectedTicketType === "vip" ? 'border-primary bg-primary/10' : 'hover:border-primary'
                    }`}
                  >
                    <p className="font-medium">{t('pos.vip', 'VIP')}</p>
                    <p className="text-lg font-bold text-primary">${getEventVipPrice(selectedEvent)!.toFixed(2)}</p>
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.quantity', 'Quantity')}</Label>
              <Select value={ticketQuantity} onValueChange={setTicketQuantity}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <SelectItem key={n} value={n.toString()}>{n} {n > 1 ? t('pos.tickets', 'tickets') : t('pos.ticket', 'ticket')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{t('pos.availableLabel', 'Available:')}</span>
              <span>{selectedEvent ? getEventAvailable(selectedEvent) : 0} {t('pos.tickets', 'tickets')}</span>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm">
                {t('pos.total', 'Total')}: <span className="font-bold text-lg">
                  ${((parseInt(ticketQuantity) || 1) * (selectedTicketType === 'vip' 
                    ? (selectedEvent ? getEventVipPrice(selectedEvent) || 0 : 0)
                    : (selectedEvent ? getEventTicketPrice(selectedEvent) : 0))).toFixed(2)}
                </span>
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEventDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button onClick={addToCart}>
              {t('pos.addToCart', 'Add to Cart')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCreateEventDialog} onOpenChange={setShowCreateEventDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('pos.createNewEvent', 'Create New Event')}</DialogTitle>
            <DialogDescription>{t('pos.fillEventDetails', 'Fill in the event details')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('pos.eventName', 'Event Name')}</Label>
              <Input
                value={eventForm.title}
                onChange={(e) => setEventForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder={t('pos.eventNamePlaceholder', 'Event name')}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('pos.description', 'Description')}</Label>
              <Textarea
                value={eventForm.description}
                onChange={(e) => setEventForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder={t('pos.eventDescriptionPlaceholder', 'Event description')}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>{t('pos.date', 'Date')}</Label>
                <Input
                  type="date"
                  value={eventForm.date}
                  onChange={(e) => setEventForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.startTime', 'Start Time')}</Label>
                <Input
                  type="time"
                  value={eventForm.startTime}
                  onChange={(e) => setEventForm(prev => ({ ...prev, startTime: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.endTime', 'End Time')}</Label>
                <Input
                  type="time"
                  value={eventForm.endTime}
                  onChange={(e) => setEventForm(prev => ({ ...prev, endTime: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.location', 'Location')}</Label>
              <Input
                value={eventForm.location}
                onChange={(e) => setEventForm(prev => ({ ...prev, location: e.target.value }))}
                placeholder={t('pos.eventLocationPlaceholder', 'Event location')}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>{t('pos.capacityLabel', 'Capacity')}</Label>
                <Input
                  type="number"
                  value={eventForm.capacity}
                  onChange={(e) => setEventForm(prev => ({ ...prev, capacity: e.target.value }))}
                  placeholder="100"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.ticketPrice', 'Ticket Price')}</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={eventForm.ticketPrice}
                  onChange={(e) => setEventForm(prev => ({ ...prev, ticketPrice: e.target.value }))}
                  placeholder="25.00"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.vipPriceOpt', 'VIP Price (opt)')}</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={eventForm.vipPrice}
                  onChange={(e) => setEventForm(prev => ({ ...prev, vipPrice: e.target.value }))}
                  placeholder="50.00"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.category', 'Category')}</Label>
              <Select value={eventForm.category} onValueChange={(v) => setEventForm(prev => ({ ...prev, category: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {eventCategories.filter(c => c.id !== 'all').map(cat => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.icon} {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateEventDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={handleCreateEvent}
              disabled={createEventMutation.isPending}
            >
              {createEventMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {t('pos.createEvent', 'Create Event')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.completeTicketSale', 'Complete Ticket Sale')}</DialogTitle>
            <DialogDescription>
              {t('pos.attendee', 'Attendee')}: {customerName} | {t('pos.total', 'Total')}: ${total.toFixed(2)}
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
                  placeholder={t('pos.amountPlaceholder', '0.00')}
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
                <div className="bg-white p-3 rounded-xl shadow-sm">
                  <QRCodeSVG 
                    value={`sentoo://pay?amount=${total.toFixed(2)}&to=${businessAccount?.bankAccount || ''}&ref=${Date.now()}`}
                    size={160}
                    level="H"
                    includeMargin={true}
                  />
                </div>
                <p className="mt-4 text-sm font-medium text-center">
                  {t('pos.scanForLocalBankPayment', 'Scan to pay by Local Bank')}
                </p>
                <div className="mt-2 flex flex-col items-center text-xs text-muted-foreground">
                  <p>{t('pos.amount', 'Amount')}: ${total.toFixed(2)}</p>
                  {businessAccount?.bankAccount && <p>{t('pos.account', 'Account')}: {businessAccount.bankAccount}</p>}
                </div>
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
              {createOrderMutation.isPending ? t('pos.processing', 'Processing...') : `${t('pos.confirm', 'Confirm')} $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              {t('pos.ticketsSoldTitle', 'Tickets Sold')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">{t('pos.ticketConfirmation', 'Ticket Confirmation')}</p>
              </div>
              {lastOrder && (
                <>
                  <p className="text-sm">{t('pos.orderNumber', 'Order')} #{lastOrder.id}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>{t('pos.total', 'Total')}</span>
                    <span>${lastOrder.totalAmount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('pos.paidVia', 'Paid via')} {paymentMethod}
                  </p>
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    {t('pos.ticketsWillBeSentTo', 'Tickets will be sent to')} {customerEmail}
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
