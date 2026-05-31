import * as React from "react";
import { useState, useMemo, useEffect } from "react";
import { usePosOffline } from "@/hooks/use-pos-offline";
import { useWebSocket } from "@/hooks/use-websocket";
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
  UtensilsCrossed, 
  ShoppingBag, 
  Users, 
  MapPin, 
  Phone, 
  User, 
  Calendar, 
  Clock, 
  QrCode, 
  Edit2, 
  Pause, 
  Play, 
  X, 
  XCircle, 
  Flame, 
  Check, 
  Settings2, 
  Loader2,
  WifiOff,
  Monitor
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useOpenTabsStore } from "@/lib/open-tabs-store";
import { printFormattedReceipt, openCashDrawer } from "@/lib/pos-hardware";
import { useCashDrawer } from "@/hooks/use-cash-drawer";
import { QuickSellGrid } from "./quick-sell-grid";
import { usePosCustomerDisplaySender } from "@/hooks/use-pos-customer-display";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";

interface RestaurantPOSProps {
  businessAccount: any;
  business: any;
}

interface SelectedModifier {
  id: number;
  name: string;
  price: number;
  groupId: number;
  groupName: string;
}

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  imageUrl?: string;
  size?: SizeOption;
  sizeLabel?: string;
  modifiers?: SelectedModifier[];
  cartItemKey?: string;
  tabItemId?: string;
  isInventoryItem?: boolean;
}

interface MenuItem {
  id: number;
  name: string;
  price: string;
  category?: string;
  description?: string;
  imageUrl?: string;
  inStock?: boolean;
  // Size options
  sizeKidsAvailable?: boolean;
  sizeSmallAvailable?: boolean;
  sizeLargeAvailable?: boolean;
  priceKids?: string;
  priceSmall?: string;
  priceLarge?: string;
  // Ingredients
  ingredients?: string;
  // Status badges
  isPopular?: boolean;
  popular?: boolean;
  isSeasonal?: boolean;
  isSpecial?: boolean;
  // Dietary info
  dietary?: string[];
  isVegan?: boolean;
  isGlutenFree?: boolean;
}

type SizeOption = 'regular' | 'kids' | 'small' | 'large';

interface Table {
  id: number;
  tableNumber: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved';
}

interface Reservation {
  id: string;
  name: string;
  phone: string;
  email?: string;
  date: string;
  time: string;
  partySize: number;
  tableId?: number;
  notes?: string;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled';
}

const menuCategories = [
  { id: "all", name: "All Items", icon: "🍽️" },
  { id: "starters", name: "Starters", icon: "🥗" },
  { id: "mains", name: "Main Course", icon: "🍖" },
  { id: "seafood", name: "Seafood", icon: "🦞" },
  { id: "desserts", name: "Desserts", icon: "🍰" },
  { id: "drinks", name: "Drinks", icon: "🍹" }
];

interface FloorPlanTable extends Table {
  x: number;
  y: number;
  shape: 'round' | 'square' | 'rectangle';
  width: number;
  height: number;
}


function generateInviteCodeFormatted(): string {
  const numbers = Math.floor(1000 + Math.random() * 9000).toString();
  const letters = String.fromCharCode(65 + Math.floor(Math.random() * 26)) + 
                  String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `${numbers}${letters}`;
}

function FloorPlanView({ 
  tables, 
  selectedTable, 
  onSelectTable 
}: { 
  tables: FloorPlanTable[]; 
  selectedTable: Table | null;
  onSelectTable: (table: Table) => void;
}) {
  const { t } = useLanguage();
  const getTableColor = (status: string, isSelected: boolean) => {
    if (isSelected) return 'fill-primary stroke-primary';
    switch (status) {
      case 'available': return 'fill-green-100 stroke-green-500 hover:fill-green-200';
      case 'occupied': return 'fill-red-100 stroke-red-500';
      case 'reserved': return 'fill-yellow-100 stroke-yellow-500';
      default: return 'fill-gray-100 stroke-gray-500';
    }
  };

  return (
    <div className="relative w-full h-[200px] bg-muted/30 rounded-lg border-2 border-dashed overflow-hidden">
      <div className="absolute top-2 left-2 text-xs text-muted-foreground font-medium">{t('pos.floorPlan', 'Floor Plan')}</div>
      <svg viewBox="0 0 300 180" className="w-full h-full">
        {/* Kitchen area indicator */}
        <rect x="250" y="0" width="50" height="180" fill="rgba(0,0,0,0.05)" />
        <text x="275" y="90" fontSize="8" textAnchor="middle" className="fill-muted-foreground">{t('pos.kitchen', 'Kitchen')}</text>
        
        {/* Entrance */}
        <rect x="0" y="80" width="10" height="40" fill="rgba(0,0,0,0.1)" />
        <text x="5" y="105" fontSize="6" textAnchor="middle" transform="rotate(-90, 5, 105)" className="fill-muted-foreground">{t('pos.entry', 'Entry')}</text>
        
        {tables.map((table) => {
          const isSelected = selectedTable?.id === table.id;
          const colorClass = getTableColor(table.status, isSelected);
          const isSelectable = table.status === 'available' || table.status === 'occupied';
          
          return (
            <g 
              key={table.id}
              className={`cursor-pointer transition-all ${table.status === 'reserved' ? 'opacity-60 cursor-not-allowed' : 'hover:opacity-80'}`}
              onClick={() => isSelectable && onSelectTable(table)}
            >
              {table.shape === 'round' ? (
                <circle
                  cx={table.x + table.width / 2}
                  cy={table.y + table.height / 2}
                  r={table.width / 2}
                  strokeWidth="2"
                  className={colorClass}
                />
              ) : (
                <rect
                  x={table.x}
                  y={table.y}
                  width={table.width}
                  height={table.height}
                  rx={table.shape === 'square' ? 4 : 8}
                  strokeWidth="2"
                  className={colorClass}
                />
              )}
              <text
                x={table.x + table.width / 2}
                y={table.y + table.height / 2 - 5}
                textAnchor="middle"
                fontSize="12"
                fontWeight="bold"
                className="fill-foreground pointer-events-none"
              >
                {table.tableNumber}
              </text>
              <text
                x={table.x + table.width / 2}
                y={table.y + table.height / 2 + 8}
                textAnchor="middle"
                fontSize="8"
                className="fill-muted-foreground pointer-events-none"
              >
                {table.capacity}p
              </text>
            </g>
          );
        })}
      </svg>
      
      {/* Legend */}
      <div className="absolute bottom-2 right-2 flex gap-2 text-[10px]">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-green-100 border border-green-500" />
          <span>{t('pos.available', 'Available')}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-red-100 border border-red-500" />
          <span>{t('pos.occupied', 'Occupied')}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-yellow-100 border border-yellow-500" />
          <span>{t('pos.reserved', 'Reserved')}</span>
        </div>
      </div>
    </div>
  );
}

export function RestaurantPOS({ businessAccount, business }: RestaurantPOSProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder } = usePosOffline(business?.id, 'restaurant');
  const cashDrawer = useCashDrawer();
  const { lastMessage } = useWebSocket();

  useEffect(() => {
    if (
      !lastMessage ||
      lastMessage.type !== 'POOL_UPDATE' ||
      lastMessage.eventType !== 'ORDERING' ||
      lastMessage.data?.businessId !== business?.id
    ) return;
    toast({
      title: '🍽️ Pool Order Ready!',
      description: `Pool ${lastMessage.poolCode} — guests have locked in their order. Check the pool window to settle.`,
      duration: 10000,
    });
  }, [lastMessage, business?.id]);

  const { data: menuCategories = [] } = useQuery<any[]>({
    queryKey: ['/api/business/menu-categories', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business?.id}/menu-categories`);
      if (!res.ok) throw new Error('Failed to fetch menu categories');
      return res.json();
    },
    enabled: !!business?.id
  });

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
  
  const [orderType, setOrderType] = useState<"dine-in" | "pickup">("dine-in");
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [partySize, setPartySize] = useState("2");
  
  const [showTableDialog, setShowTableDialog] = useState(false);
  const [showReservationDialog, setShowReservationDialog] = useState(false);
  const [reservationForm, setReservationForm] = useState({
    name: "",
    phone: "",
    email: "",
    date: "",
    time: "",
    partySize: "2",
    notes: "",
    specialOccasion: ""
  });
  const [waitlist, setWaitlist] = useState<Array<{id: number; name: string; phone: string; partySize: number; addedAt: Date; estimatedWait: number}>>([]);
  const [showWaitlistDialog, setShowWaitlistDialog] = useState(false);
  const [generatedInviteCode, setGeneratedInviteCode] = useState<string | null>(null);
  const [showInviteCodeDialog, setShowInviteCodeDialog] = useState(false);
  const [selectedMenuItem, setSelectedMenuItem] = useState<MenuItem | null>(null);
  const [showItemDetailDialog, setShowItemDetailDialog] = useState(false);
  const [selectedSize, setSelectedSize] = useState<SizeOption>('regular');
  const [itemQuantity, setItemQuantity] = useState(1);
  const [selectedModifiers, setSelectedModifiers] = useState<SelectedModifier[]>([]);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [showEditCartDialog, setShowEditCartDialog] = useState(false);
  const [showHeldOrdersDialog, setShowHeldOrdersDialog] = useState(false);
  const [itemNotes, setItemNotes] = useState("");
  const [isRushOrder, setIsRushOrder] = useState(false);
  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState("");

  const [tableViewMode, setTableViewMode] = useState<"floor" | "list">("floor");
  
  // Split bill tracking
  const [splitBillEnabled, setSplitBillEnabled] = useState(false);
  const [splitCount, setSplitCount] = useState(2);
  const [splitPayments, setSplitPayments] = useState<Array<{guestNumber: number; amount: number; paid: boolean; method: string}>>([]);
  
  // Pool share code lookup at POS
  const [poolShareCode, setPoolShareCode] = useState("");
  const [poolShareData, setPoolShareData] = useState<any>(null);
  const [isLookingUpPool, setIsLookingUpPool] = useState(false);

  // Partial/multi-payment tracking
  const [multiPaymentEnabled, setMultiPaymentEnabled] = useState(false);
  const [payments, setPayments] = useState<Array<{method: string; amount: number}>>([]);
  const [currentPaymentAmount, setCurrentPaymentAmount] = useState("");
  
  // Role-based POS permissions
  const staffRole = businessAccount?.role || 'STAFF'; // OWNER, MANAGER, STAFF, CASHIER
  const canVoidOrders = ['OWNER', 'MANAGER'].includes(staffRole);
  const canApplyDiscounts = ['OWNER', 'MANAGER'].includes(staffRole);
  const canModifyPrices = staffRole === 'OWNER';
  const canAccessReports = ['OWNER', 'MANAGER'].includes(staffRole);
  const canManageInventory = ['OWNER', 'MANAGER'].includes(staffRole);
  
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  
  // Pool payment tab integration
  const openTabsStore = useOpenTabsStore();
  
  // Get or create pool payment tab for a table
  const getOrCreateTableTab = (table: Table) => {
    if (!business?.id) return null;
    const existingTab = openTabsStore.getTabByTable(table.tableNumber, business.id);
    if (existingTab) return existingTab;
    
    // Create new pool payment tab
    const tabId = openTabsStore.addTab({
      businessId: business.id,
      businessName: business.name || 'Restaurant',
      items: [],
      total: 0,
      customerName: `Table ${table.tableNumber}`,
      tableNumber: table.tableNumber,
    });
    return openTabsStore.getTabById(tabId);
  };
  
  // Handle table selection for dine-in
  const handleTableSelect = (table: Table) => {
    setSelectedTable(table);
    setShowTableDialog(false);
    
    // Create or get pool payment tab for dine-in orders
    const tab = getOrCreateTableTab(table);
    if (tab) {
      // Load existing items from tab into cart if any
      if (tab.items.length > 0 && cart.length === 0) {
        setCart(tab.items.map((item, index) => ({
          id: Date.now() + index,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          cartItemKey: `loaded-${item.id}`,
          tabItemId: item.id // Store the tab item ID for sync
        })));
      }
      toast({ 
        title: t('pos.poolShareTabActive', 'Pool Share Tab Active'),
        description: `Table ${table.tableNumber} has an open Pool Share tab (Code: ${tab.poolCode})`
      });
    }
  };
  
  const generateInviteCode = () => {
    const code = generateInviteCodeFormatted();
    setGeneratedInviteCode(code);
    setShowInviteCodeDialog(true);
    toast({ title: t('pos.inviteCodeGenerated', 'Invite code generated!'), description: `Code: ${code}` });
    return code;
  };

  const { data: menuItems = [], isLoading } = useQuery<MenuItem[]>({
    queryKey: ['/api/business/menu-items', business?.id],
    queryFn: async () => {
      const res = await fetch('/api/business/menu-items', { credentials: 'include' });
      if (!res.ok) {
        return [];
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!business?.id
  });

  // Fetch real floor plan tables from API
  const { data: apiFloorPlanTables = [] } = useQuery<any[]>({
    queryKey: ['/api/business', business?.id, 'floorplan'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business?.id}/floorplan`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!business?.id,
    refetchInterval: 15000 // Refresh every 15 seconds
  });

  const tables: Table[] = useMemo(() => {
    if (apiFloorPlanTables.length > 0) {
      return apiFloorPlanTables.map((t: any) => ({
        id: t.id,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        status: t.status as 'available' | 'occupied' | 'reserved'
      }));
    }
    return [];
  }, [apiFloorPlanTables]);

  const floorPlanTablesData: FloorPlanTable[] = useMemo(() => {
    if (apiFloorPlanTables.length > 0) {
      return apiFloorPlanTables.map((t: any) => ({
        id: t.id,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        status: t.status as 'available' | 'occupied' | 'reserved',
        x: Math.floor(t.x / 5),
        y: Math.floor(t.y / 2),
        width: Math.floor(t.width / 1.2),
        height: Math.floor(t.height / 1.2),
        shape: t.shape === 'circle' ? 'round' as const : t.shape as 'square' | 'rectangle'
      }));
    }
    return [];
  }, [apiFloorPlanTables]);

  // Fetch held orders
  const { data: heldOrders = [] } = useQuery<any[]>({
    queryKey: ['/api/business', business?.id, 'held-orders'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business?.id}/held-orders`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!business?.id
  });

  // Fetch modifier groups for selected menu item
  const { data: menuItemModifierGroups = [] } = useQuery<any[]>({
    queryKey: ['/api/menu-items', selectedMenuItem?.id, 'modifier-groups'],
    queryFn: async () => {
      if (!selectedMenuItem?.id) return [];
      const res = await fetch(`/api/menu-items/${selectedMenuItem.id}/modifier-groups`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedMenuItem?.id && showItemDetailDialog
  });

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: async (response, variables) => {
      const order = await response.json();
      setLastOrder(order);
      setShowCheckout(false);
      setShowReceipt(true);
      const hadInventoryItems = cart.some((item) => item.isInventoryItem);
      if (hadInventoryItems) {
        queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory', 'sellable'] });
        queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory'] });
      }

      if (poolShareData?.id) {
        handleSettlePoolShare();
      }

      setCart([]);
      setAmountReceived("");
      setSelectedTable(null);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      setPoolShareCode("");
      setPoolShareData(null);
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      toast({ title: t('pos.orderCompletedSuccessfully', 'Order completed successfully!') });
    },
    onError: () => {
      toast({ title: t('pos.failedToProcessOrder', 'Failed to process order'), variant: "destructive" });
    }
  });

  // Park/hold order mutation
  const parkOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return apiRequest("POST", `/api/business/${business?.id}/held-orders`, orderData);
    },
    onSuccess: async () => {
      setCart([]);
      setSelectedTable(null);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      queryClient.invalidateQueries({ queryKey: ['/api/business', business?.id, 'held-orders'] });
      toast({ title: t('pos.orderParkedSuccessfully', 'Order parked successfully!') });
    },
    onError: () => {
      toast({ title: t('pos.failedToParkOrder', 'Failed to park order'), variant: "destructive" });
    }
  });

  // Resume held order mutation
  const resumeOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      return apiRequest("POST", `/api/held-orders/${orderId}/resume`, {});
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', business?.id, 'held-orders'] });
    }
  });

  // Void/Cancel order mutation
  const voidOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      return apiRequest("PATCH", `/api/orders/${orderId}/status`, { status: 'CANCELLED' });
    },
    onSuccess: async () => {
      setShowReceipt(false);
      setLastOrder(null);
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      toast({ title: t('pos.orderVoided', 'Order voided'), description: t('pos.orderCancelled', 'The order has been cancelled.') });
    },
    onError: () => {
      toast({ title: t('pos.failedToVoidOrder', 'Failed to void order'), variant: "destructive" });
    }
  });

  const createReservationMutation = useMutation({
    mutationFn: async (reservationData: any) => {
      const res = await fetch("/api/reservations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reservationData),
      });
      if (!res.ok) {
        let message = "Failed to create reservation";
        try {
          const body = await res.json();
          if (body.message) message = body.message;
        } catch {
          // non-JSON body
        }
        throw new Error(JSON.stringify({ status: res.status, message }));
      }
      return res.json();
    },
    onSuccess: (_data) => {
      setShowReservationDialog(false);
      setReservationForm({ name: "", phone: "", email: "", date: "", time: "", partySize: "2", notes: "", specialOccasion: "" });
      toast({ title: t('pos.reservationCreated', 'Reservation created successfully!') });
    },
    onError: (error: Error) => {
      let isConflict = false;
      let description = error.message;
      try {
        const parsed = JSON.parse(error.message);
        if (parsed.status === 409) isConflict = true;
        if (parsed.message) description = parsed.message;
      } catch {
        // plain string error
      }
      if (isConflict) {
        toast({
          title: t('pos.slotFilledTitle', 'Slot no longer available'),
          description: t('pos.slotFilledDesc', 'Sorry, that slot just filled up — please choose another time.'),
          variant: "destructive",
        });
      } else {
        toast({
          title: t('pos.reservationError', 'Reservation Error'),
          description,
          variant: "destructive",
        });
      }
    }
  });

  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const isAvailable = item.inStock !== false;
      return matchesSearch && matchesCategory && isAvailable;
    });
  }, [menuItems, searchTerm, selectedCategory]);

  const getItemPriceForSize = (item: MenuItem, size: SizeOption): number => {
    switch (size) {
      case 'kids':
        return parseFloat(item.priceKids || item.price) || 0;
      case 'small':
        return parseFloat(item.priceSmall || item.price) || 0;
      case 'large':
        return parseFloat(item.priceLarge || item.price) || 0;
      default:
        return parseFloat(item.price) || 0;
    }
  };

  const getSizeLabel = (size: SizeOption): string => {
    switch (size) {
      case 'kids': return t('pos.kids', 'Kids');
      case 'small': return t('pos.small', 'Small');
      case 'large': return t('pos.large', 'Large');
      default: return t('pos.regular', 'Regular');
    }
  };

  const handleItemClick = (item: MenuItem) => {
    setSelectedMenuItem(item);
    setSelectedSize('regular');
    setItemQuantity(1);
    setSelectedModifiers([]);
    setItemNotes("");
    setEditingCartItem(null);
    setShowItemDetailDialog(true);
  };

  // Generate unique cart item key that includes modifiers
  const generateCartItemKey = (itemId: number, size: SizeOption, modifiers: SelectedModifier[], notes?: string): string => {
    const modifierKey = modifiers.map(m => m.id).sort().join('-');
    const notesKey = notes ? `-${notes.trim().toLowerCase().replace(/\s+/g, '_')}` : '';
    return `${itemId}-${size}-${modifierKey}${notesKey}`;
  };

  const addToCartWithSize = (item: MenuItem, size: SizeOption, quantity: number, modifiers: SelectedModifier[] = [], notes?: string) => {
    const basePrice = getItemPriceForSize(item, size);
    const modifiersPrice = modifiers.reduce((sum, m) => sum + m.price, 0);
    const totalPrice = basePrice + modifiersPrice;
    const sizeLabel = getSizeLabel(size);
    const cartItemKey = generateCartItemKey(item.id, size, modifiers, notes);
    
    const itemName = size === 'regular' ? item.name : `${item.name} (${sizeLabel})`;
    
    // Add to pool payment tab first to get the tab item ID
    let tabItemId: string | undefined;
    if (orderType === 'dine-in' && selectedTable && business?.id) {
      const tab = openTabsStore.getTabByTable(selectedTable.tableNumber, business.id);
      if (tab) {
        // Check if existing item in tab
        const existingCartItem = cart.find(i => i.cartItemKey === cartItemKey);
        if (existingCartItem?.tabItemId) {
          // Update quantity in tab
          const tabItem = tab.items.find(i => i.id === existingCartItem.tabItemId);
          if (tabItem) {
            openTabsStore.updateItemQuantity(tab.id, tabItem.id, tabItem.quantity + quantity);
            tabItemId = existingCartItem.tabItemId;
          }
        } else {
          // Add new item to tab and capture the generated ID
          tabItemId = openTabsStore.addItemToTab(tab.id, {
            name: itemName,
            quantity: quantity,
            price: totalPrice,
            modifiers: modifiers.map(m => m.name),
            addedBy: 'POS'
          });
        }
      }
    }
    
    setCart(prev => {
      const existing = prev.find(i => i.cartItemKey === cartItemKey);
      if (existing) {
        return prev.map(i => 
          (i.cartItemKey === cartItemKey) ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [...prev, {
        id: item.id,
        name: itemName,
        price: totalPrice,
        quantity: quantity,
        imageUrl: item.imageUrl,
        size: size,
        sizeLabel: sizeLabel,
        modifiers: modifiers,
        notes: notes,
        cartItemKey: cartItemKey,
        tabItemId: tabItemId
      }];
    });
    
    setShowItemDetailDialog(false);
    setSelectedMenuItem(null);
    setSelectedModifiers([]);
    setItemNotes("");
  };

  const addToCart = (item: MenuItem) => {
    addToCartWithSize(item, 'regular', 1, []);
  };

  // Edit cart item - opens dialog with item details
  const handleEditCartItem = (cartItem: CartItem) => {
    const menuItem = menuItems.find(m => m.id === cartItem.id);
    if (!menuItem) return;
    
    setSelectedMenuItem(menuItem);
    setEditingCartItem(cartItem);
    setSelectedSize(cartItem.size || 'regular');
    setItemQuantity(cartItem.quantity);
    setSelectedModifiers(cartItem.modifiers || []);
    setItemNotes(cartItem.notes || "");
    setShowEditCartDialog(true);
  };

  // Update cart item after editing
  const updateCartItem = (item: MenuItem, size: SizeOption, quantity: number, modifiers: SelectedModifier[], notes: string) => {
    if (!editingCartItem) return;
    
    const basePrice = getItemPriceForSize(item, size);
    const modifiersPrice = modifiers.reduce((sum, m) => sum + m.price, 0);
    const totalPrice = basePrice + modifiersPrice;
    const sizeLabel = getSizeLabel(size);
    const newCartItemKey = generateCartItemKey(item.id, size, modifiers, notes);
    
    setCart(prev => prev.map(cartItem => {
      if (cartItem.cartItemKey === editingCartItem.cartItemKey) {
        return {
          ...cartItem,
          name: size === 'regular' ? item.name : `${item.name} (${sizeLabel})`,
          price: totalPrice,
          quantity: quantity,
          size: size,
          sizeLabel: sizeLabel,
          modifiers: modifiers,
          notes: notes,
          cartItemKey: newCartItemKey
        };
      }
      return cartItem;
    }));
    
    setShowEditCartDialog(false);
    setEditingCartItem(null);
    setSelectedMenuItem(null);
    setSelectedModifiers([]);
    setItemNotes("");
    toast({ title: t('pos.itemUpdated', 'Item updated') });
  };

  // Park/hold current order
  const handleParkOrder = () => {
    if (cart.length === 0) {
      toast({ title: t('pos.noItemsInCartToPark', 'No items in cart to park'), variant: "destructive" });
      return;
    }
    
    const orderData = {
      orderName: customerName || `Table ${selectedTable?.tableNumber || 'TBD'}`,
      customerName,
      customerPhone,
      tableNumber: selectedTable?.tableNumber,
      orderType,
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        size: item.size,
        modifiers: item.modifiers,
        notes: item.notes
      })),
      subtotal: subtotal.toFixed(2),
      notes: ""
    };
    
    parkOrderMutation.mutate(orderData);
  };

  // Resume a held order
  const handleResumeOrder = (heldOrder: any) => {
    // Load the held order items into the cart
    const resumedItems: CartItem[] = heldOrder.items.map((item: any) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      size: item.size,
      modifiers: item.modifiers,
      notes: item.notes,
      cartItemKey: generateCartItemKey(item.id, item.size || 'regular', item.modifiers || [])
    }));
    
    setCart(resumedItems);
    setCustomerName(heldOrder.customerName || "");
    setCustomerPhone(heldOrder.customerPhone || "");
    
    // Find and select the table if specified
    if (heldOrder.tableNumber) {
      const table = tables.find(t => t.tableNumber === heldOrder.tableNumber);
      if (table) setSelectedTable(table);
    }
    
    if (heldOrder.orderType) {
      setOrderType(heldOrder.orderType as "dine-in" | "pickup");
    }
    
    // Mark the held order as resumed
    resumeOrderMutation.mutate(heldOrder.id);
    setShowHeldOrdersDialog(false);
    toast({ title: t('pos.orderResumed', 'Order resumed!') });
  };

  const updateQuantity = (cartItemKey: string, delta: number) => {
    const cartItem = cart.find(i => i.cartItemKey === cartItemKey);
    const newQty = cartItem ? cartItem.quantity + delta : 0;
    
    // Sync with pool payment tab using stored tabItemId
    if (orderType === 'dine-in' && selectedTable && business?.id && cartItem?.tabItemId) {
      const tab = openTabsStore.getTabByTable(selectedTable.tableNumber, business.id);
      if (tab) {
        if (newQty <= 0) {
          openTabsStore.removeItemFromTab(tab.id, cartItem.tabItemId);
        } else {
          openTabsStore.updateItemQuantity(tab.id, cartItem.tabItemId, newQty);
        }
      }
    }
    
    setCart(prev => {
      return prev.map(item => {
        if (item.cartItemKey === cartItemKey) {
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0);
    });
  };

  const removeFromCart = (cartItemKey: string) => {
    const cartItem = cart.find(i => i.cartItemKey === cartItemKey);
    
    // Sync with pool payment tab using stored tabItemId
    if (orderType === 'dine-in' && selectedTable && business?.id && cartItem?.tabItemId) {
      const tab = openTabsStore.getTabByTable(selectedTable.tableNumber, business.id);
      if (tab) {
        openTabsStore.removeItemFromTab(tab.id, cartItem.tabItemId);
      }
    }
    setCart(prev => prev.filter(item => item.cartItemKey !== cartItemKey));
  };

  const clearCart = () => {
    // Clear all items from pool payment tab if dine-in
    if (orderType === 'dine-in' && selectedTable && business?.id) {
      const tab = openTabsStore.getTabByTable(selectedTable.tableNumber, business.id);
      if (tab) {
        cart.forEach(item => {
          if (item.tabItemId) {
            openTabsStore.removeItemFromTab(tab.id, item.tabItemId);
          }
        });
      }
    }
    setCart([]);
  };

  const { broadcast: broadcastCustomerDisplay, openCustomerDisplay } = usePosCustomerDisplaySender(business?.id);

  const taxRateValue = (business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0;
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const tax = subtotal * taxRateValue;
  const tipAmount = tipPercentage ? (subtotal * tipPercentage / 100) : (parseFloat(customTip) || 0);
  const total = subtotal - discountAmount + tax + tipAmount;
  const change = parseFloat(amountReceived) - total;

  useEffect(() => {
    if (splitBillEnabled && total > 0 && splitCount >= 2) {
      const perPerson = total / splitCount;
      setSplitPayments(prev => {
        if (prev.length !== splitCount) {
          return Array.from({length: splitCount}, (_, i) => ({
            guestNumber: i + 1,
            amount: perPerson,
            paid: prev[i]?.paid || false,
            method: prev[i]?.method || 'pending'
          }));
        }
        return prev.map(p => ({ ...p, amount: perPerson }));
      });
    }
  }, [total, splitCount, splitBillEnabled]);

  const handlePoolShareLookup = async () => {
    if (!poolShareCode.trim()) return;
    setIsLookingUpPool(true);
    try {
      const res = await apiRequest("GET", `/api/pool-shares/by-code/${poolShareCode.trim().toUpperCase()}`);
      if (res.ok) {
        const data = await res.json();
        setPoolShareData(data);
        toast({ title: t('pos.poolShareFound', 'Pool Share Found'), description: `${t('pos.poolTotal', 'Pool total')}: $${parseFloat(data.totalAmount || '0').toFixed(2)}` });
      } else {
        setPoolShareData(null);
        toast({ title: t('pos.poolShareNotFound', 'Pool Share Not Found'), description: t('pos.invalidPoolCode', 'No active pool share found with that code'), variant: "destructive" });
      }
    } catch {
      setPoolShareData(null);
      toast({ title: t('pos.error', 'Error'), description: t('pos.failedToLookupPool', 'Failed to look up pool share'), variant: "destructive" });
    } finally {
      setIsLookingUpPool(false);
    }
  };

  const handleSettlePoolShare = async () => {
    if (!poolShareData?.id) return;
    try {
      const res = await apiRequest("POST", `/api/pool-shares/${poolShareData.id}/settle`, {
        businessId: business?.id,
        settledBy: 'POS',
        amount: total.toFixed(2)
      });
      if (res.ok) {
        toast({ title: t('pos.poolShareSettled', 'Pool Share Settled'), description: t('pos.poolShareSettledDesc', 'The pool share tab has been settled successfully') });
        setPoolShareData(null);
        setPoolShareCode("");
      } else {
        const err = await res.json();
        toast({ title: t('pos.settleFailed', 'Settlement Failed'), description: err.message || t('pos.failedToSettlePool', 'Failed to settle pool share'), variant: "destructive" });
      }
    } catch {
      toast({ title: t('pos.error', 'Error'), description: t('pos.failedToSettlePool', 'Failed to settle pool share'), variant: "destructive" });
    }
  };

  useEffect(() => {
    if (!business?.id) return;
    broadcastCustomerDisplay({
      businessId: business.id,
      businessName: business.name || "",
      businessLogo: business.logoUrl,
      items: cart.map(item => ({ id: item.id, name: item.name, price: item.price, quantity: item.quantity })),
      subtotal, tax, taxRate: taxRateValue, discount: discountAmount, tip: tipAmount, total,
      status: showReceipt ? "completed" : cart.length > 0 ? "active" : "idle",
      lastUpdated: Date.now(),
    });
  }, [cart, subtotal, tax, total, showReceipt, business, broadcastCustomerDisplay, taxRateValue, discountAmount, tipAmount]);

  const canCheckout = () => {
    if (cart.length === 0) return false;
    if (orderType === "dine-in" && !selectedTable) return false;
    if (orderType === "pickup" && (!customerName || !customerPhone)) return false;
    return true;
  };

  const handleCheckout = () => {
    if (!canCheckout()) {
      if (orderType === "dine-in" && !selectedTable) {
        toast({ title: t('pos.pleaseSelectTable', 'Please select a table'), variant: "destructive" });
      } else if (!customerName || !customerPhone) {
        toast({ title: t('pos.pleaseEnterCustomerInfo', 'Please enter customer information'), variant: "destructive" });
      }
      return;
    }
    setShowCheckout(true);
  };

  const processPayment = () => {
    if (splitBillEnabled) {
      if (splitPayments.length === 0) {
        toast({ 
          title: t('pos.splitPaymentsNotInitialized', 'Split payments not initialized'), 
          description: t('pos.pleaseInitializeSplitPayments', 'Please initialize split payments before completing the order.'),
          variant: "destructive" 
        });
        return;
      }
      if (splitPayments.length !== splitCount) {
        toast({ 
          title: t('pos.splitPaymentsIncomplete', 'Split payments incomplete'), 
          description: t('pos.splitCountMismatch', 'The number of split payments does not match the expected split count.'),
          variant: "destructive" 
        });
        return;
      }
      const allPaid = splitPayments.every(p => p.paid);
      if (!allPaid) {
        toast({ 
          title: t('pos.notAllGuestsPaid', 'Not all guests have paid yet'), 
          description: t('pos.pleaseMarkAllGuestsPaid', 'Please mark all guests as paid before completing the order.'),
          variant: "destructive" 
        });
        return;
      }
      // Verify the sum of split amounts matches the order total
      const splitTotal = splitPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      if (Math.abs(splitTotal - total) > 0.02) {
        toast({
          title: t('pos.splitAmountMismatch', 'Split amount mismatch'),
          description: t('pos.splitAmountMismatchDesc', `Split payments total $${splitTotal.toFixed(2)} but order total is $${total.toFixed(2)}`),
          variant: "destructive"
        });
        return;
      }
    }

    if (!splitBillEnabled && paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      toast({ title: t('pos.insufficientPayment', 'Insufficient payment amount'), variant: "destructive" });
      return;
    }

    const isPoolPayment = !!poolShareData;
    const effectivePaymentMethod = isPoolPayment ? 'pool' : (splitBillEnabled ? 'split' : paymentMethod);

    const orderData: any = {
      businessId: business.id,
      customerId: selectedCustomer?.id || null,
      items: cart.map(item => ({
        itemId: item.id,
        name: item.name,
        price: item.price.toString(),
        quantity: item.quantity,
        notes: item.notes,
        size: item.size,
        sizeLabel: item.sizeLabel,
        inventoryItemId: item.isInventoryItem ? item.id : undefined,
        modifiers: item.modifiers?.map(m => ({
          id: m.id,
          name: m.name,
          price: m.price.toString(),
          groupId: m.groupId,
          groupName: m.groupName
        })) || []
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      tipAmount: tipAmount.toFixed(2),
      totalAmount: total.toFixed(2),
      paymentMethod: effectivePaymentMethod,
      orderType: orderType.toUpperCase(),
      tableNumber: selectedTable?.tableNumber,
      tableId: selectedTable?.id,
      customerName,
      customerPhone,
      partySize: orderType === "dine-in" ? parseInt(partySize) : null,
      status: 'COMPLETED',
      priority: isRushOrder ? 'RUSH' : 'NORMAL',
      locationId: business?.locationId || null
    };

    if (splitBillEnabled && splitPayments.length > 0) {
      orderData.splitPayments = splitPayments.map(p => ({
        guestNumber: p.guestNumber,
        amount: p.amount.toFixed(2),
        paid: p.paid,
        method: p.method
      }));
    }

    if (isPoolPayment && poolShareData) {
      orderData.poolShareId = poolShareData.id;
      orderData.poolShareCode = poolShareData.poolCode;
    }

    if (!isOnline) {
      const { offlineOrder } = queueOfflineOrder(orderData);
      setLastOrder(offlineOrder);
      setShowCheckout(false);
      setShowReceipt(true);
      setCart([]);
      setAmountReceived("");
      setCustomerName("");
      setCustomerPhone("");
      setIsRushOrder(false);
      setTipPercentage(null);
      setCustomTip("");
      setSplitBillEnabled(false);
      setSplitPayments([]);
      setPoolShareCode("");
      setPoolShareData(null);
      return;
    }

    createOrderMutation.mutate(orderData);
    setIsRushOrder(false);
    setTipPercentage(null);
    setCustomTip("");
    setSplitBillEnabled(false);
    setSplitPayments([]);
  };

  const getTableStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-800 border-green-200';
      case 'occupied': return 'bg-red-100 text-red-800 border-red-200';
      case 'reserved': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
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

        <Button 
          variant="outline" 
          size="sm"
          onClick={() => setShowTableDialog(true)}
          className="flex items-center gap-2"
        >
          <Users className="h-4 w-4" />
          {selectedTable ? `${t('pos.table', 'Table')} ${selectedTable.tableNumber}` : t('pos.selectTable', 'Select Table')}
        </Button>

        <Button 
          variant="outline" 
          size="sm"
          onClick={() => setShowHeldOrdersDialog(true)}
          className="relative"
        >
          <List className="h-4 w-4 mr-1" />
          {t('pos.heldOrders', 'Held Orders')}
          {heldOrders.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
              {heldOrders.length}
            </span>
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setShowReservationDialog(true)}>
              <Calendar className="h-4 w-4 mr-2" />
              {t('pos.newReservation', 'New Reservation')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowWaitlistDialog(true)}>
              <Clock className="h-4 w-4 mr-2" />
              {t('pos.waitlist', 'Waitlist')}
              {waitlist.length > 0 && (
                <Badge variant="destructive" className="ml-auto text-xs h-5 w-5 flex items-center justify-center p-0">
                  {waitlist.length}
                </Badge>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={generateInviteCode}>
              <QrCode className="h-4 w-4 mr-2" />
              {t('pos.generateInviteCode', 'Generate Invite Code')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleParkOrder} disabled={cart.length === 0 || parkOrderMutation.isPending}>
              <Pause className="h-4 w-4 mr-2" />
              {t('pos.parkOrder', 'Park Order')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={cart.length === 0}
              onClick={() => {
                if (cart.length === 0) {
                  toast({ title: t('pos.noItemsToVoid', 'No items to void'), variant: "destructive" });
                  return;
                }
                setCart([]);
                setSelectedTable(null);
                setCustomerName("");
                setCustomerPhone("");
                toast({ title: t('pos.orderVoided', 'Order Voided'), description: t('pos.allItemsRemovedFromCart', 'All items removed from cart') });
              }}
            >
              <X className="h-4 w-4 mr-2" />
              {t('pos.voidOrder', 'Void Order')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Customer info now collected in checkout popup */}
      {false && (
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <User className="h-4 w-4" />
                {t('pos.customerName', 'Customer Name')}
              </Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t('pos.enterCustomerName', 'Enter customer name')}
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Phone className="h-4 w-4" />
                {t('pos.phoneNumberLabel', 'Phone Number')}
              </Label>
              <Input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={t('pos.enterPhoneNumber', 'Enter phone number')}
              />
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:h-[calc(100vh-350px-var(--bottom-nav-height))] lg:min-h-[500px]">
        <div className="lg:col-span-2 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('pos.menuItems', 'Menu Items')}</CardTitle>
                  <CardDescription>{t('pos.selectItemsToAddToOrder', 'Select items to add to order')}</CardDescription>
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
                    placeholder={t('pos.searchMenu', 'Search menu...')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <ScrollArea className="w-full whitespace-nowrap mt-2">
                <div className="flex gap-2">
                  {menuCategories.map(cat => (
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
                  <Button
                    variant={selectedCategory === "shop-items" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory("shop-items")}
                  >
                    <span className="mr-1">🛍️</span>
                    Shop Items
                  </Button>
                </div>
              </ScrollArea>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              {selectedCategory === "shop-items" ? (
                <QuickSellGrid
                  businessId={business?.id}
                  onAddToCart={(item) => {
                    const cartItemKey = `shop-${item.inventoryItemId}`;
                    setCart(prev => {
                      const existing = prev.find(i => i.cartItemKey === cartItemKey);
                      if (existing) {
                        return prev.map(i =>
                          i.cartItemKey === cartItemKey ? { ...i, quantity: i.quantity + item.quantity } : i
                        );
                      }
                      return [...prev, {
                        id: item.inventoryItemId,
                        name: item.name,
                        price: item.price,
                        quantity: item.quantity,
                        imageUrl: item.imageUrl || undefined,
                        cartItemKey,
                        isInventoryItem: true,
                      }];
                    });
                    toast({ title: `Added ${item.name} to cart` });
                  }}
                />
              ) : (
              <ScrollArea className="h-full">
                {isLoading ? (
                  <div className="flex items-center justify-center h-40">
                    <p className="text-muted-foreground">{t('pos.loadingMenu', 'Loading menu...')}</p>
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
                        onClick={() => handleItemClick(item)}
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
                        onClick={() => handleItemClick(item)}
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
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="flex flex-col pb-nav-safe lg:pb-0">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                {t('pos.currentOrder', 'Current Order')}
                {orderType === "dine-in" && selectedTable && (
                  <>
                    <Badge variant="outline">{t('pos.table', 'Table')} {selectedTable.tableNumber}</Badge>
                    {(() => {
                      const tab = business?.id ? openTabsStore.getTabByTable(selectedTable.tableNumber, business.id) : null;
                      return tab?.poolCode ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-700 border-green-300">
                          {t('pos.poolLabel', 'Pool')}: {tab.poolCode}
                        </Badge>
                      ) : null;
                    })()}
                  </>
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
                  <p className="text-sm">{t('pos.addItemsFromMenu', 'Add items from the menu')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(item => (
                    <div key={item.cartItemKey || item.id} className="flex flex-col gap-1 p-2 border rounded-lg">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{item.name}</p>
                          <p className="text-sm text-muted-foreground">${item.price.toFixed(2)} {t('pos.each', 'each')}</p>
                          {item.modifiers && item.modifiers.length > 0 && (
                            <p className="text-xs text-primary">
                              + {item.modifiers.map(m => m.name).join(', ')}
                            </p>
                          )}
                          {item.notes && (
                            <p className="text-xs text-muted-foreground italic">{t('pos.note', 'Note')}: {item.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQuantity(item.cartItemKey || `${item.id}-${item.size || 'regular'}-`, -1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center font-medium">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQuantity(item.cartItemKey || `${item.id}-${item.size || 'regular'}-`, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => handleEditCartItem(item)}
                            title={t('pos.editItem', 'Edit item')}
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => removeFromCart(item.cartItemKey || `${item.id}-${item.size || 'regular'}-`)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="font-semibold w-16 text-right">
                          ${(item.price * item.quantity).toFixed(2)}
                        </p>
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
              {t('pos.checkout', 'Checkout')} ${total.toFixed(2)}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Dialog open={showTableDialog} onOpenChange={setShowTableDialog}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>{t('pos.selectTable', 'Select Table')}</DialogTitle>
                <DialogDescription>{t('pos.chooseAvailableTable', 'Choose an available table for this order')}</DialogDescription>
              </div>
              <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
                <Button
                  variant={tableViewMode === "floor" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setTableViewMode("floor")}
                  className="h-7 px-2"
                >
                  <Grid3X3 className="h-4 w-4 mr-1" />
                  {t('pos.floor', 'Floor')}
                </Button>
                <Button
                  variant={tableViewMode === "list" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setTableViewMode("list")}
                  className="h-7 px-2"
                >
                  <List className="h-4 w-4 mr-1" />
                  {t('pos.list', 'List')}
                </Button>
              </div>
            </div>
          </DialogHeader>
          
          {tableViewMode === "floor" ? (
            <div className="py-4">
              <FloorPlanView 
                tables={floorPlanTablesData} 
                selectedTable={selectedTable}
                onSelectTable={(table) => {
                  handleTableSelect(table);
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 py-4">
              {tables.map(table => (
                <button
                  key={table.id}
                  onClick={() => {
                    if (table.status === 'available' || table.status === 'occupied') {
                      handleTableSelect(table);
                    }
                  }}
                  disabled={table.status === 'reserved'}
                  className={`p-4 border-2 rounded-lg text-center transition-colors ${
                    selectedTable?.id === table.id 
                      ? 'border-primary bg-primary/10' 
                      : getTableStatusColor(table.status)
                  } ${table.status !== 'available' ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary cursor-pointer'}`}
                >
                  <p className="font-bold text-lg">{t('pos.table', 'Table')} {table.tableNumber}</p>
                  <p className="text-sm">{table.capacity} {t('pos.seats', 'seats')}</p>
                  <Badge variant="secondary" className="mt-1 capitalize text-xs">
                    {table.status === 'available' ? t('pos.available', 'Available') : table.status === 'reserved' ? t('pos.reserved', 'Reserved') : t('pos.occupied', 'Occupied')}
                  </Badge>
                </button>
              ))}
            </div>
          )}
          
          <div className="space-y-2">
            <Label>{t('pos.partySize', 'Party Size')}</Label>
            <Select value={partySize} onValueChange={setPartySize}>
              <SelectTrigger>
                <SelectValue placeholder={t('pos.selectPartySize', 'Select party size')} />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                  <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? t('pos.person', 'person') : t('pos.people', 'people')}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showReservationDialog} onOpenChange={setShowReservationDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.newReservation', 'New Reservation')}</DialogTitle>
            <DialogDescription>{t('pos.createTableReservation', 'Create a table reservation')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('pos.name', 'Name')}</Label>
                <Input
                  value={reservationForm.name}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={t('pos.customerNamePlaceholder', 'Customer name')}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.phone', 'Phone')}</Label>
                <Input
                  value={reservationForm.phone}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder={t('pos.phoneNumber', 'Phone number')}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.emailOptional', 'Email (optional)')}</Label>
              <Input
                type="email"
                value={reservationForm.email}
                onChange={(e) => setReservationForm(prev => ({ ...prev, email: e.target.value }))}
                placeholder={t('pos.emailAddress', 'Email address')}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('pos.date', 'Date')}</Label>
                <Input
                  type="date"
                  value={reservationForm.date}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('pos.time', 'Time')}</Label>
                <Input
                  type="time"
                  value={reservationForm.time}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, time: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.partySize', 'Party Size')}</Label>
              <Select 
                value={reservationForm.partySize} 
                onValueChange={(v) => setReservationForm(prev => ({ ...prev, partySize: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map(n => (
                    <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? t('pos.person', 'person') : t('pos.people', 'people')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.specialOccasion', 'Special Occasion')}</Label>
              <Select 
                value={reservationForm.specialOccasion} 
                onValueChange={(v) => setReservationForm(prev => ({ ...prev, specialOccasion: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('pos.selectOccasion', 'Select occasion (optional)')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('pos.none', 'None')}</SelectItem>
                  <SelectItem value="birthday">🎂 {t('pos.birthday', 'Birthday')}</SelectItem>
                  <SelectItem value="anniversary">💍 {t('pos.anniversary', 'Anniversary')}</SelectItem>
                  <SelectItem value="date-night">❤️ {t('pos.dateNight', 'Date Night')}</SelectItem>
                  <SelectItem value="business">💼 {t('pos.businessDinner', 'Business Dinner')}</SelectItem>
                  <SelectItem value="celebration">🎉 {t('pos.celebration', 'Celebration')}</SelectItem>
                  <SelectItem value="other">{t('pos.other', 'Other')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('pos.notesOptional', 'Notes (optional)')}</Label>
              <Input
                value={reservationForm.notes}
                onChange={(e) => setReservationForm(prev => ({ ...prev, notes: e.target.value }))}
                placeholder={t('pos.specialRequestsPlaceholder', 'Special requests, dietary restrictions, etc.')}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReservationDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button
              disabled={createReservationMutation.isPending}
              onClick={() => {
                if (!reservationForm.name || !reservationForm.phone || !reservationForm.date || !reservationForm.time) {
                  toast({
                    title: t('pos.missingInformation', 'Missing Information'),
                    description: t('pos.fillRequiredFields', 'Please fill in all required fields for the reservation.'),
                    variant: "destructive",
                  });
                  return;
                }
                const notes = [
                  reservationForm.notes,
                  reservationForm.specialOccasion && reservationForm.specialOccasion !== 'none'
                    ? `${t('pos.specialOccasionLabel', 'Special occasion')}: ${reservationForm.specialOccasion}`
                    : null,
                ].filter(Boolean).join('. ');
                createReservationMutation.mutate({
                  businessId: business?.id,
                  customerName: reservationForm.name,
                  customerPhone: reservationForm.phone,
                  customerEmail: reservationForm.email,
                  reservationDate: reservationForm.date,
                  reservationTime: reservationForm.time,
                  partySize: parseInt(reservationForm.partySize),
                  notes: notes || undefined,
                  status: 'CONFIRMED',
                });
              }}
            >
              {t('pos.createReservation', 'Create Reservation')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Waitlist Dialog */}
      <Dialog open={showWaitlistDialog} onOpenChange={setShowWaitlistDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.dineInWaitlist', 'Dine-in Waitlist')}</DialogTitle>
            <DialogDescription>{t('pos.manageGuestsWaiting', 'Manage guests waiting for a table')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {waitlist.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>{t('pos.noGuestsOnWaitlist', 'No guests on waitlist')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {waitlist.map((entry, idx) => (
                  <div key={entry.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{entry.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {entry.partySize} {t('pos.guests', 'guests')} • {entry.phone}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t('pos.estWait', 'Est. wait')}: ~{entry.estimatedWait} {t('pos.min', 'min')}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => {
                          const availableTable = tables.find(t => t.status === 'available' && t.capacity >= entry.partySize);
                          if (availableTable) {
                            setWaitlist(prev => prev.filter(w => w.id !== entry.id));
                            toast({ title: t('pos.guestSeated', 'Guest seated'), description: `${entry.name} ${t('pos.seatedAtTable', 'seated at Table')} ${availableTable.tableNumber}` });
                          } else {
                            toast({ title: t('pos.noTableAvailable', 'No table available'), variant: "destructive" });
                          }
                        }}
                      >
                        {t('pos.seat', 'Seat')}
                      </Button>
                      <Button 
                        size="sm" 
                        variant="ghost"
                        onClick={() => setWaitlist(prev => prev.filter(w => w.id !== entry.id))}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Separator />
            <div className="space-y-2">
              <Label>{t('pos.addToWaitlist', 'Add to Waitlist')}</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder={t('pos.guestName', 'Guest name')} id="waitlist-name" />
                <Input placeholder={t('pos.phonePlaceholder', 'Phone')} id="waitlist-phone" />
              </div>
              <Select defaultValue="2">
                <SelectTrigger id="waitlist-party">
                  <SelectValue placeholder={t('pos.partySizePlaceholder', 'Party size')} />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                    <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? t('pos.guest', 'guest') : t('pos.guests', 'guests')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                className="w-full"
                onClick={() => {
                  const nameInput = document.getElementById('waitlist-name') as HTMLInputElement;
                  const phoneInput = document.getElementById('waitlist-phone') as HTMLInputElement;
                  const partySelect = document.getElementById('waitlist-party');
                  
                  if (nameInput?.value) {
                    setWaitlist(prev => [...prev, {
                      id: Date.now(),
                      name: nameInput.value,
                      phone: phoneInput?.value || '',
                      partySize: 2,
                      addedAt: new Date(),
                      estimatedWait: (waitlist.length + 1) * 15
                    }]);
                    nameInput.value = '';
                    if (phoneInput) phoneInput.value = '';
                    toast({ title: t('pos.addedToWaitlist', 'Added to waitlist') });
                  }
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t('pos.addGuest', 'Add Guest')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Menu Item Detail Dialog - Enhanced with full item details */}
      <Dialog open={showItemDetailDialog} onOpenChange={setShowItemDetailDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader className="pb-2">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <DialogTitle className="text-xl">{selectedMenuItem?.name}</DialogTitle>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedMenuItem?.category && (
                    <Badge variant="outline" className="text-xs">
                      {selectedMenuItem.category}
                    </Badge>
                  )}
                  {(selectedMenuItem?.isPopular || selectedMenuItem?.popular) && (
                    <Badge className="text-xs bg-blue-500 hover:bg-blue-600">
                      {t('pos.popular', 'Popular')}
                    </Badge>
                  )}
                  {selectedMenuItem?.isSeasonal && (
                    <Badge className="text-xs bg-orange-500 hover:bg-orange-600">
                      {t('pos.seasonal', 'Seasonal')}
                    </Badge>
                  )}
                  {selectedMenuItem?.isSpecial && (
                    <Badge className="text-xs bg-gradient-to-r from-amber-500 to-yellow-400">
                      {t('pos.chefsSpecial', "Chef's Special")}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold text-primary">
                  ${selectedMenuItem ? parseFloat(selectedMenuItem.price).toFixed(2) : '0.00'}
                </span>
                <p className="text-xs text-muted-foreground">{t('pos.regularPrice', 'Regular price')}</p>
              </div>
            </div>
            {selectedMenuItem?.description && (
              <DialogDescription className="mt-2 text-sm">
                {selectedMenuItem.description}
              </DialogDescription>
            )}
          </DialogHeader>
          
          {selectedMenuItem && (
            <div className="space-y-5">
              {/* Item Image */}
              {selectedMenuItem.imageUrl && (
                <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                  <img 
                    src={selectedMenuItem.imageUrl} 
                    alt={selectedMenuItem.name} 
                    className="w-full h-full object-cover" 
                  />
                </div>
              )}

              {/* Dietary Info */}
              {(() => {
                const dietaryInfo: string[] = [];
                if (selectedMenuItem.dietary && selectedMenuItem.dietary.length > 0) {
                  dietaryInfo.push(...selectedMenuItem.dietary);
                } else {
                  if (selectedMenuItem.isVegan) dietaryInfo.push('Vegan');
                  if (selectedMenuItem.isGlutenFree) dietaryInfo.push('Gluten Free');
                }
                if (dietaryInfo.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-1">
                    {dietaryInfo.map(diet => (
                      <Badge key={diet} variant="outline" className="text-xs capitalize bg-green-50 text-green-700 border-green-200">
                        {diet}
                      </Badge>
                    ))}
                  </div>
                );
              })()}

              {/* Ingredients Section */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm font-semibold">{t('pos.ingredients', 'Ingredients')}</Label>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg border">
                  {selectedMenuItem.ingredients ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedMenuItem.ingredients.split(',').map((ingredient: string, index: number) => (
                        <Badge key={index} variant="secondary" className="text-xs py-1 px-2">
                          {ingredient.trim()}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">{t('pos.noIngredients', 'No ingredients listed')}</p>
                  )}
                </div>
              </div>

              {/* Size Options with Price Comparison Table */}
              <div className="space-y-3">
                <Label className="text-sm font-semibold flex items-center gap-2">
                  <Grid3X3 className="h-4 w-4 text-muted-foreground" />
                  {t('pos.sizeOptionsAndPricing', 'Size Options & Pricing')}
                </Label>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-2 font-medium">{t('pos.size', 'Size')}</th>
                        <th className="text-right p-2 font-medium">{t('pos.price', 'Price')}</th>
                        <th className="text-center p-2 font-medium w-16">{t('pos.select', 'Select')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Regular Size - Always available */}
                      <tr className={`border-t ${selectedSize === 'regular' ? 'bg-primary/10' : 'hover:bg-muted/30'}`}>
                        <td className="p-2">
                          <span className="font-medium">{t('pos.regular', 'Regular')}</span>
                          <span className="text-muted-foreground ml-1 text-xs">({t('pos.standard', 'Standard')})</span>
                        </td>
                        <td className="p-2 text-right font-semibold text-primary">
                          ${parseFloat(selectedMenuItem.price).toFixed(2)}
                        </td>
                        <td className="p-2 text-center">
                          <RadioGroup value={selectedSize} onValueChange={(v) => setSelectedSize(v as SizeOption)}>
                            <RadioGroupItem value="regular" id="size-regular-tbl" className="mx-auto" />
                          </RadioGroup>
                        </td>
                      </tr>
                      
                      {/* Kids Size */}
                      {(selectedMenuItem.sizeKidsAvailable !== false) && (
                        <tr className={`border-t ${selectedSize === 'kids' ? 'bg-primary/10' : 'hover:bg-muted/30'}`}>
                          <td className="p-2">
                            <span className="font-medium">{t('pos.kids', 'Kids')}</span>
                            <span className="text-muted-foreground ml-1 text-xs">({t('pos.smallerPortion', 'Smaller portion')})</span>
                          </td>
                          <td className="p-2 text-right font-semibold text-primary">
                            ${(selectedMenuItem.priceKids ? parseFloat(selectedMenuItem.priceKids) : parseFloat(selectedMenuItem.price) * 0.65).toFixed(2)}
                          </td>
                          <td className="p-2 text-center">
                            <RadioGroup value={selectedSize} onValueChange={(v) => setSelectedSize(v as SizeOption)}>
                              <RadioGroupItem value="kids" id="size-kids-tbl" className="mx-auto" />
                            </RadioGroup>
                          </td>
                        </tr>
                      )}
                      
                      {/* Small Size */}
                      {(selectedMenuItem.sizeSmallAvailable !== false) && (
                        <tr className={`border-t ${selectedSize === 'small' ? 'bg-primary/10' : 'hover:bg-muted/30'}`}>
                          <td className="p-2">
                            <span className="font-medium">{t('pos.small', 'Small')}</span>
                            <span className="text-muted-foreground ml-1 text-xs">({t('pos.appetizerSize', 'Appetizer size')})</span>
                          </td>
                          <td className="p-2 text-right font-semibold text-primary">
                            ${(selectedMenuItem.priceSmall ? parseFloat(selectedMenuItem.priceSmall) : parseFloat(selectedMenuItem.price) * 0.75).toFixed(2)}
                          </td>
                          <td className="p-2 text-center">
                            <RadioGroup value={selectedSize} onValueChange={(v) => setSelectedSize(v as SizeOption)}>
                              <RadioGroupItem value="small" id="size-small-tbl" className="mx-auto" />
                            </RadioGroup>
                          </td>
                        </tr>
                      )}
                      
                      {/* Large Size */}
                      {(selectedMenuItem.sizeLargeAvailable !== false) && (
                        <tr className={`border-t ${selectedSize === 'large' ? 'bg-primary/10' : 'hover:bg-muted/30'}`}>
                          <td className="p-2">
                            <span className="font-medium">{t('pos.large', 'Large')}</span>
                            <span className="text-muted-foreground ml-1 text-xs">({t('pos.familySharing', 'Family/Sharing')})</span>
                          </td>
                          <td className="p-2 text-right font-semibold text-primary">
                            ${(selectedMenuItem.priceLarge ? parseFloat(selectedMenuItem.priceLarge) : parseFloat(selectedMenuItem.price) * 1.5).toFixed(2)}
                          </td>
                          <td className="p-2 text-center">
                            <RadioGroup value={selectedSize} onValueChange={(v) => setSelectedSize(v as SizeOption)}>
                              <RadioGroupItem value="large" id="size-large-tbl" className="mx-auto" />
                            </RadioGroup>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('pos.selected', 'Selected')}: <span className="font-medium capitalize">{selectedSize}</span> - 
                  <span className="font-semibold text-primary ml-1">
                    ${getItemPriceForSize(selectedMenuItem, selectedSize).toFixed(2)}
                  </span>
                </p>
              </div>

              {/* Modifier Groups Selection */}
              {menuItemModifierGroups.length > 0 && (
                <div className="space-y-3">
                  <Label className="text-sm font-semibold flex items-center gap-2">
                    <Settings2 className="h-4 w-4 text-muted-foreground" />
                    {t('pos.customizeYourOrder', 'Customize Your Order')}
                  </Label>
                  <div className="space-y-4">
                    {menuItemModifierGroups.map((group: any) => (
                      <div key={group.id} className="border rounded-lg p-3 bg-muted/20">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm">{group.name}</span>
                          {group.isRequired && (
                            <Badge variant="destructive" className="text-xs">{t('pos.required', 'Required')}</Badge>
                          )}
                          {!group.isRequired && (
                            <Badge variant="secondary" className="text-xs">{t('pos.optional', 'Optional')}</Badge>
                          )}
                        </div>
                        {group.description && (
                          <p className="text-xs text-muted-foreground mb-2">{group.description}</p>
                        )}
                        <div className="space-y-2">
                          {(group.modifiers || []).filter((m: any) => m.isActive !== false).map((modifier: any) => {
                            const isSelected = selectedModifiers.some(m => m.id === modifier.id);
                            const priceAdjustment = parseFloat(modifier.price || modifier.priceAdjustment || '0');
                            
                            const handleModifierToggle = () => {
                              if (group.selectionType === 'single') {
                                // Single selection - replace any modifier from this group
                                setSelectedModifiers(prev => {
                                  const withoutGroup = prev.filter(m => m.groupId !== group.id);
                                  if (isSelected) {
                                    return withoutGroup;
                                  }
                                  return [...withoutGroup, {
                                    id: modifier.id,
                                    name: modifier.name,
                                    price: priceAdjustment,
                                    groupId: group.id,
                                    groupName: group.name
                                  }];
                                });
                              } else {
                                // Multiple selection - toggle
                                setSelectedModifiers(prev => {
                                  if (isSelected) {
                                    return prev.filter(m => m.id !== modifier.id);
                                  }
                                  // Check max selections
                                  const groupSelections = prev.filter(m => m.groupId === group.id).length;
                                  if (group.maxSelections && groupSelections >= group.maxSelections) {
                                    toast({ 
                                      title: t('pos.maximumSelectionsReached', 'Maximum selections reached'), 
                                      description: `You can only select ${group.maxSelections} options from ${group.name}`,
                                      variant: "destructive"
                                    });
                                    return prev;
                                  }
                                  return [...prev, {
                                    id: modifier.id,
                                    name: modifier.name,
                                    price: priceAdjustment,
                                    groupId: group.id,
                                    groupName: group.name
                                  }];
                                });
                              }
                            };

                            return (
                              <div 
                                key={modifier.id}
                                onClick={handleModifierToggle}
                                className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${
                                  isSelected 
                                    ? 'bg-primary/20 border border-primary' 
                                    : 'bg-background hover:bg-muted/50 border border-transparent'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <div className={`w-4 h-4 rounded ${group.selectionType === 'single' ? 'rounded-full' : ''} border-2 flex items-center justify-center ${
                                    isSelected ? 'border-primary bg-primary' : 'border-muted-foreground'
                                  }`}>
                                    {isSelected && (
                                      <Check className="h-3 w-3 text-white" />
                                    )}
                                  </div>
                                  <span className="text-sm">{modifier.name}</span>
                                </div>
                                {priceAdjustment > 0 && (
                                  <span className="text-sm text-primary font-medium">
                                    +${priceAdjustment.toFixed(2)}
                                  </span>
                                )}
                                {priceAdjustment < 0 && (
                                  <span className="text-sm text-green-600 font-medium">
                                    -${Math.abs(priceAdjustment).toFixed(2)}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Selector */}
              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <Label className="text-sm font-semibold">{t('pos.quantity', 'Quantity')}</Label>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9"
                    onClick={() => setItemQuantity(prev => Math.max(1, prev - 1))}
                    disabled={itemQuantity <= 1}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-10 text-center font-bold text-lg">{itemQuantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9"
                    onClick={() => setItemQuantity(prev => prev + 1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Order Summary */}
              <div className="p-3 bg-primary/5 rounded-lg border border-primary/20">
                {(() => {
                  const basePrice = getItemPriceForSize(selectedMenuItem, selectedSize);
                  const modifiersTotal = selectedModifiers.reduce((sum, m) => sum + m.price, 0);
                  const itemTotal = basePrice + modifiersTotal;
                  const grandTotal = itemTotal * itemQuantity;
                  return (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">{t('pos.orderTotal', 'Order Total:')}</span>
                        <span className="text-xl font-bold text-primary">
                          ${grandTotal.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {itemQuantity} × {selectedMenuItem.name} ({selectedSize}) @ ${basePrice.toFixed(2)}
                        {modifiersTotal > 0 && ` + $${modifiersTotal.toFixed(2)} ${t('pos.modifiers', 'modifiers')}`}
                      </p>
                      {selectedModifiers.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {selectedModifiers.map(m => (
                            <Badge key={m.id} variant="outline" className="text-xs">
                              {m.name} {m.price > 0 && `+$${m.price.toFixed(2)}`}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowItemDetailDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={() => {
                if (!selectedMenuItem) return;
                // Validate required modifier groups
                const requiredGroups = menuItemModifierGroups.filter((g: any) => g.isRequired);
                for (const group of requiredGroups) {
                  const hasSelection = selectedModifiers.some(m => m.groupId === group.id);
                  if (!hasSelection) {
                    toast({
                      title: t('pos.selectionRequired', 'Selection Required'),
                      description: t('pos.pleaseSelectOptionFrom', 'Please select an option from "{{name}}"').replace('{{name}}', group.name),
                      variant: "destructive"
                    });
                    return;
                  }
                }
                addToCartWithSize(selectedMenuItem, selectedSize, itemQuantity, selectedModifiers, itemNotes);
              }}
              className="flex items-center gap-2"
              size="lg"
            >
              <ShoppingCart className="h-4 w-4" />
              {t('pos.addToOrder', 'Add to Order')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('pos.payment', 'Payment')}</DialogTitle>
            <DialogDescription>
              {orderType === "dine-in" && selectedTable && `${t('pos.table', 'Table')} ${selectedTable.tableNumber} - `}
              {t('pos.total', 'Total')}: ${total.toFixed(2)}
            </DialogDescription>
          </DialogHeader>
          
          {/* Customer Profile - shown from top bar selection */}
          {selectedCustomer && (
            <div className="pb-3 border-b">
              <Label className="text-sm font-medium mb-2 block">{t('pos.linkedCustomer', 'Linked Customer')}</Label>
              <div className="flex items-center gap-3 p-2 bg-green-50/50 border border-green-200 rounded-lg">
                <Avatar className="h-10 w-10 border-2 border-green-300">
                  <AvatarImage src={selectedCustomer.profilePicture || undefined} alt={selectedCustomer.fullName} />
                  <AvatarFallback className="bg-green-100 text-green-700 font-semibold">
                    {selectedCustomer.fullName?.charAt(0)?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold truncate">{selectedCustomer.fullName}</p>
                    <Badge variant="secondary" className="text-xs">#{selectedCustomer.id}</Badge>
                  </div>
                  {selectedCustomer.email && (
                    <p className="text-xs text-muted-foreground truncate">{selectedCustomer.email}</p>
                  )}
                </div>
              </div>
            </div>
          )}
          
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

          {/* Pool Share Code Lookup */}
          <div className="space-y-3 py-3 border-b">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <Label className="text-sm font-medium">{t('pos.settlePoolShare', 'Settle Pool Share')}</Label>
            </div>
            <div className="flex gap-2">
              <Input
                placeholder={t('pos.enterPoolCode', 'Enter pool share code')}
                value={poolShareCode}
                onChange={(e) => setPoolShareCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handlePoolShareLookup()}
                className="flex-1 font-mono uppercase"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handlePoolShareLookup}
                disabled={isLookingUpPool || !poolShareCode.trim()}
              >
                {isLookingUpPool ? <Loader2 className="h-4 w-4 animate-spin" /> : t('pos.lookup', 'Lookup')}
              </Button>
            </div>
            {poolShareData && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-green-700 dark:text-green-300">
                    {t('pos.poolFound', 'Pool Share Found')}
                  </span>
                  <Badge variant="outline" className="text-green-600 border-green-300">
                    {poolShareData.status}
                  </Badge>
                </div>
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('pos.poolCode', 'Code')}:</span>
                    <span className="font-mono font-medium">{poolShareData.poolCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('pos.poolTotal', 'Pool Total')}:</span>
                    <span className="font-medium">${parseFloat(poolShareData.totalAmount || '0').toFixed(2)}</span>
                  </div>
                  {poolShareData.participants?.length > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('pos.participants', 'Participants')}:</span>
                      <span>{poolShareData.participants.length}</span>
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  className="w-full mt-2"
                  onClick={() => { setPoolShareData(null); setPoolShareCode(""); }}
                >
                  {t('pos.removePoolShare', 'Remove')}
                </Button>
              </div>
            )}
          </div>

          <Tabs value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as "cash" | "card" | "wallet" | "bank")}>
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
              {/* Quick Cash Buttons */}
              <div className="grid grid-cols-4 gap-2">
                {[10, 20, 50, 100].map((amount) => (
                  <Button
                    key={amount}
                    variant="outline"
                    size="sm"
                    onClick={() => setAmountReceived(amount.toFixed(2))}
                    className="font-medium"
                  >
                    ${amount}
                  </Button>
                ))}
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setAmountReceived(Math.ceil(total).toFixed(2))}
                className="w-full"
              >
                {t('pos.exact', 'Exact')}: ${Math.ceil(total).toFixed(2)}
              </Button>
              {parseFloat(amountReceived) >= total && (
                <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <p className="text-sm text-green-600 dark:text-green-400">
                    {t('pos.change', 'Change')}: ${change.toFixed(2)}
                  </p>
                </div>
              )}
              {/* Cash Drawer Trigger */}
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={async () => {
                  const result = await openCashDrawer();
                  if (result.success) toast({ title: t('pos.cashDrawerOpened', 'Cash drawer opened') });
                  else toast({ title: t('pos.cashDrawerError', 'Drawer error'), description: result.error || 'Could not open drawer', variant: 'destructive' });
                }}
                className="w-full text-muted-foreground"
              >
                {t('pos.openCashDrawer', 'Open Cash Drawer')}
              </Button>
            </TabsContent>
            <TabsContent value="card" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('pos.cardPaymentViaCardTerminal', 'Card payment via card terminal')}
              </p>
            </TabsContent>
            <TabsContent value="wallet" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('pos.customerWalletPayment', 'Customer wallet payment')}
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

          {/* Tip Selection */}
          <div className="space-y-3 pt-2">
            <Label className="text-sm font-medium">{t('pos.addTip', 'Add Tip')}</Label>
            <div className="grid grid-cols-4 gap-2">
              {[15, 18, 20, 25].map((percent) => (
                <Button
                  key={percent}
                  variant={tipPercentage === percent ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setTipPercentage(tipPercentage === percent ? null : percent);
                    setCustomTip("");
                  }}
                  className="font-medium"
                >
                  {percent}%
                </Button>
              ))}
            </div>
            <div className="flex gap-2 items-center">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={customTip}
                onChange={(e) => {
                  setCustomTip(e.target.value);
                  setTipPercentage(null);
                }}
                placeholder={t('pos.customTipAmount', 'Custom tip amount')}
                className="flex-1"
              />
              <span className="text-sm text-muted-foreground whitespace-nowrap">
                {t('pos.tip', 'Tip')}: ${tipAmount.toFixed(2)}
              </span>
            </div>
          </div>
          
          {/* Split Bill Section */}
          <div className="space-y-3 pt-2 border-t">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-medium">{t('pos.splitBill', 'Split Bill')}</Label>
              </div>
              <Switch 
                checked={splitBillEnabled} 
                onCheckedChange={(checked) => {
                  setSplitBillEnabled(checked);
                  if (checked) {
                    const perPerson = total / splitCount;
                    setSplitPayments(Array.from({length: splitCount}, (_, i) => ({
                      guestNumber: i + 1,
                      amount: perPerson,
                      paid: false,
                      method: 'pending'
                    })));
                  } else {
                    setSplitPayments([]);
                  }
                }}
              />
            </div>
            {splitBillEnabled && (
              <div className="space-y-3 p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <Label className="text-sm">{t('pos.guests', 'Guests')}:</Label>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="h-7 w-7"
                      onClick={() => {
                        const newCount = Math.max(2, splitCount - 1);
                        setSplitCount(newCount);
                        const perPerson = total / newCount;
                        setSplitPayments(Array.from({length: newCount}, (_, i) => ({
                          guestNumber: i + 1,
                          amount: perPerson,
                          paid: splitPayments[i]?.paid || false,
                          method: splitPayments[i]?.method || 'pending'
                        })));
                      }}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center font-medium">{splitCount}</span>
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="h-7 w-7"
                      onClick={() => {
                        const newCount = Math.min(10, splitCount + 1);
                        setSplitCount(newCount);
                        const perPerson = total / newCount;
                        setSplitPayments(Array.from({length: newCount}, (_, i) => ({
                          guestNumber: i + 1,
                          amount: perPerson,
                          paid: splitPayments[i]?.paid || false,
                          method: splitPayments[i]?.method || 'pending'
                        })));
                      }}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                  <span className="text-sm text-muted-foreground ml-auto">
                    ${(total / splitCount).toFixed(2)} {t('pos.each', 'each')}
                  </span>
                </div>
                <div className="space-y-2">
                  {splitPayments.map((payment, idx) => {
                    const splitAllocated = splitPayments.reduce((s, p) => s + (p.amount || 0), 0);
                    const splitUnbalanced = Math.abs(splitAllocated - total) > 0.01;
                    return (
                    <div key={idx} className={`flex flex-col gap-1 p-2 rounded border ${payment.paid ? 'bg-green-50 dark:bg-green-900/20 border-green-200' : 'bg-background border-border'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium min-w-[60px]">{t('pos.guest', 'Guest')} {payment.guestNumber}</span>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-muted-foreground">$</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={payment.amount}
                            disabled={payment.paid}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              setSplitPayments(prev => prev.map((p, i) => i === idx ? {...p, amount: val} : p));
                            }}
                            className="w-20 h-7 text-sm text-right border rounded px-1 bg-background disabled:opacity-60"
                          />
                        </div>
                        <Select 
                          value={payment.method} 
                          onValueChange={(v) => {
                            setSplitPayments(prev => prev.map((p, i) => 
                              i === idx ? {...p, method: v} : p
                            ));
                          }}
                          disabled={payment.paid}
                        >
                          <SelectTrigger className="w-20 h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">--</SelectItem>
                            <SelectItem value="cash">{t('pos.cash', 'Cash')}</SelectItem>
                            <SelectItem value="card">{t('pos.card', 'Card')}</SelectItem>
                            <SelectItem value="wallet">{t('pos.wallet', 'Wallet')}</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button 
                          variant={payment.paid ? "default" : "outline"} 
                          size="sm"
                          className="h-7 text-xs"
                          disabled={!payment.paid && payment.method === 'pending'}
                          title={!payment.paid && payment.method === 'pending' ? 'Select payment method first' : undefined}
                          onClick={() => {
                            setSplitPayments(prev => prev.map((p, i) => 
                              i === idx ? {...p, paid: !p.paid} : p
                            ));
                          }}
                        >
                          {payment.paid ? `✓ ${t('pos.paid', 'Paid')}` : t('pos.markPaid', 'Mark Paid')}
                        </Button>
                      </div>
                    </div>
                    );
                  })}
                </div>
                {(() => {
                  const splitAllocated = splitPayments.reduce((s, p) => s + (p.amount || 0), 0);
                  const splitDiff = total - splitAllocated;
                  return Math.abs(splitDiff) > 0.01 ? (
                    <p className="text-xs text-amber-600 font-medium">
                      {splitDiff > 0 ? `Under by $${splitDiff.toFixed(2)}` : `Over by $${Math.abs(splitDiff).toFixed(2)}`} — adjust guest amounts to equal total
                    </p>
                  ) : null;
                })()}
                <div className="flex justify-between text-sm pt-2 border-t">
                  <span>{t('pos.paid', 'Paid')}: {splitPayments.filter(p => p.paid).length}/{splitCount}</span>
                  <span className={splitPayments.every(p => p.paid) ? 'text-green-600 font-medium' : ''}>
                    {splitPayments.every(p => p.paid) ? `✓ ${t('pos.allPaid', 'All Paid')}` : `${t('pos.remaining', 'Remaining')}: $${splitPayments.filter(p => !p.paid).reduce((s, p) => s + p.amount, 0).toFixed(2)}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Multi-Payment Section */}
          {!splitBillEnabled && (
            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm font-medium">{t('pos.splitPaymentMethods', 'Split Payment Methods')}</Label>
                </div>
                <Switch 
                  checked={multiPaymentEnabled} 
                  onCheckedChange={(checked) => {
                    setMultiPaymentEnabled(checked);
                    if (!checked) setPayments([]);
                  }}
                />
              </div>
              {multiPaymentEnabled && (
                <div className="space-y-2 p-3 bg-muted/50 rounded-lg">
                  {payments.map((p, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-sm">
                      <Badge variant="outline">{p.method}</Badge>
                      <span>${p.amount.toFixed(2)}</span>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 ml-auto"
                        onClick={() => setPayments(prev => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Input 
                      type="number" 
                      placeholder={t('pos.amount', 'Amount')} 
                      value={currentPaymentAmount}
                      onChange={(e) => setCurrentPaymentAmount(e.target.value)}
                      className="flex-1 h-8"
                    />
                    <Button 
                      size="sm"
                      onClick={() => {
                        const amt = parseFloat(currentPaymentAmount);
                        if (amt > 0) {
                          setPayments(prev => [...prev, {method: paymentMethod, amount: amt}]);
                          setCurrentPaymentAmount("");
                        }
                      }}
                    >
                      {t('pos.add', 'Add')} {paymentMethod}
                    </Button>
                  </div>
                  <div className="flex justify-between text-sm pt-2 border-t">
                    <span>{t('pos.totalApplied', 'Total Applied')}: ${payments.reduce((s, p) => s + p.amount, 0).toFixed(2)}</span>
                    <span className={payments.reduce((s, p) => s + p.amount, 0) >= total ? 'text-green-600' : 'text-orange-600'}>
                      {payments.reduce((s, p) => s + p.amount, 0) >= total 
                        ? `✓ ${t('pos.covered', 'Covered')}` 
                        : `${t('pos.remaining', 'Remaining')}: $${(total - payments.reduce((s, p) => s + p.amount, 0)).toFixed(2)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Rush Order Toggle */}
          <div className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-2">
              <Flame className={`h-5 w-5 ${isRushOrder ? 'text-orange-500' : 'text-muted-foreground'}`} />
              <div>
                <p className="font-medium text-sm">{t('pos.rushOrder', 'Rush Order')}</p>
                <p className="text-xs text-muted-foreground">{t('pos.priorityKitchenPrep', 'Priority kitchen preparation')}</p>
              </div>
            </div>
            <Switch 
              checked={isRushOrder} 
              onCheckedChange={setIsRushOrder}
              className={isRushOrder ? 'bg-orange-500' : ''}
            />
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCheckout(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={processPayment}
              disabled={createOrderMutation.isPending || (splitBillEnabled && !splitPayments.every(p => p.paid))}
              className={isRushOrder ? 'bg-orange-500 hover:bg-orange-600' : ''}
              title={splitBillEnabled && !splitPayments.every(p => p.paid) ? 'All guests must be marked as paid' : undefined}
            >
              {createOrderMutation.isPending 
                ? t('pos.processing', 'Processing...') 
                : splitBillEnabled && !splitPayments.every(p => p.paid)
                  ? `${t('pos.waitingForGuests', 'Waiting')} (${splitPayments.filter(p => p.paid).length}/${splitCount})`
                  : `${isRushOrder ? '🔥 ' : ''}${t('pos.pay', 'Pay')} $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              {t('pos.orderComplete', 'Order Complete')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-3">
              {/* Business Branding Header */}
              <div className="text-center border-b pb-3">
                <div className="flex justify-center mb-2">
                  <Avatar className="h-14 w-14 border-2">
                    <AvatarImage src={business?.logoUrl || business?.imageUrl || undefined} alt={business?.name} />
                    <AvatarFallback className="bg-primary/10 text-primary text-lg font-bold">
                      {(business?.name || 'B').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </div>
                <p className="font-bold text-lg">{business?.name}</p>
                <p className="text-sm text-muted-foreground">{t('pos.receipt', 'Receipt')}</p>
              </div>
              {lastOrder && (
                <>
                  <p className="text-sm">Order #{lastOrder.id}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  {selectedCustomer && (
                    <div className="flex items-center gap-2 p-2 bg-muted/50 rounded text-sm">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={selectedCustomer.profilePicture || undefined} />
                        <AvatarFallback className="text-xs">{selectedCustomer.fullName?.charAt(0) || '?'}</AvatarFallback>
                      </Avatar>
                      <span className="truncate">{selectedCustomer.fullName}</span>
                      <Badge variant="outline" className="text-xs ml-auto">#{selectedCustomer.id}</Badge>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>{t('pos.total', 'Total')}</span>
                    <span>${lastOrder.totalAmount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('pos.paidVia', 'Paid via')} {lastOrder.paymentMethod || paymentMethod}
                  </p>

                  {lastOrder.paymentMethod === 'split' && lastOrder.specialInstructions && (() => {
                    try {
                      const parsed = JSON.parse(lastOrder.specialInstructions);
                      if (parsed.splitPayments && Array.isArray(parsed.splitPayments)) {
                        return (
                          <div className="border-t pt-2 mt-2 space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">{t('pos.splitBreakdown', 'Split Payment Breakdown')}:</p>
                            {parsed.splitPayments.map((sp: any, idx: number) => (
                              <div key={idx} className="flex justify-between text-xs">
                                <span>{t('pos.guest', 'Guest')} {sp.guestNumber} ({sp.method})</span>
                                <span className="font-medium">${parseFloat(sp.amount).toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        );
                      }
                    } catch {}
                    return null;
                  })()}
                  
                  {/* Pool Share QR Code (only for pool share orders) */}
                  {lastOrder.poolCode && (
                    <div className="border-t pt-3 mt-3">
                      <p className="text-xs text-center text-muted-foreground mb-2">{t('pos.poolShareCode', 'Pool Share Code')}</p>
                      <div className="flex justify-center">
                        <div className="p-3 bg-white rounded-lg shadow-sm">
                          <svg viewBox="0 0 100 100" className="w-24 h-24">
                            <rect x="0" y="0" width="100" height="100" fill="white"/>
                            <rect x="5" y="5" width="20" height="20" fill="black"/>
                            <rect x="8" y="8" width="14" height="14" fill="white"/>
                            <rect x="11" y="11" width="8" height="8" fill="black"/>
                            <rect x="75" y="5" width="20" height="20" fill="black"/>
                            <rect x="78" y="8" width="14" height="14" fill="white"/>
                            <rect x="81" y="11" width="8" height="8" fill="black"/>
                            <rect x="5" y="75" width="20" height="20" fill="black"/>
                            <rect x="8" y="78" width="14" height="14" fill="white"/>
                            <rect x="11" y="81" width="8" height="8" fill="black"/>
                            {lastOrder.poolCode.split('').map((char: string, i: number) => {
                              const charCode = char.charCodeAt(0);
                              const x = 30 + (i % 4) * 10;
                              const y = 30 + Math.floor(i / 4) * 10;
                              return charCode % 2 === 0 ? (
                                <rect key={i} x={x} y={y} width="8" height="8" fill="black"/>
                              ) : null;
                            })}
                          </svg>
                        </div>
                      </div>
                      <p className="text-center mt-2 font-mono text-lg font-bold tracking-widest">{lastOrder.poolCode}</p>
                      <p className="text-xs text-center text-muted-foreground">{t('pos.scanOrSharePoolCode', 'Scan or share to join Pool Share')}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            {canVoidOrders && (
              <Button 
                variant="destructive" 
                onClick={() => lastOrder && voidOrderMutation.mutate(lastOrder.id)}
                disabled={voidOrderMutation.isPending}
                className="flex items-center gap-2"
              >
                <XCircle className="h-4 w-4" />
                {voidOrderMutation.isPending ? t('pos.voiding', 'Voiding...') : t('pos.voidOrder', 'Void Order')}
              </Button>
            )}
            <Button variant="outline" onClick={async () => {
              const result = await openCashDrawer();
              if (result.success) toast({ title: t('pos.drawerOpened', 'Cash drawer opened') });
              else toast({ title: t('pos.drawerError', 'Drawer error'), description: result.error, variant: 'destructive' });
            }} className="flex items-center gap-2">
              <Monitor className="h-4 w-4" />
              {t('pos.openDrawer', 'Open Drawer')}
            </Button>
            <Button variant="outline" onClick={() => {
              if (lastOrder) {
                printFormattedReceipt({
                  businessName: business?.name || 'Restaurant',
                  logoUrl: business?.logoUrl || business?.imageUrl || undefined,
                  orderId: lastOrder.id,
                  items: (lastOrder.items || cart).map((item: any) => ({
                    name: item.name,
                    quantity: item.quantity || 1,
                    price: parseFloat(item.price) || 0,
                  })),
                  subtotal: parseFloat(lastOrder.subtotal || '0') || subtotal,
                  tax: parseFloat(lastOrder.tax || '0') || tax,
                  taxRate: taxRateValue,
                  taxLabel: business?.taxLabel || undefined,
                  total: parseFloat(lastOrder.totalAmount || '0') || total,
                  paymentMethod: lastOrder.paymentMethod || paymentMethod,
                  customerName: selectedCustomer?.fullName || undefined,
                });
              }
            }} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              {t('pos.printReceipt', 'Print Receipt')}
            </Button>
            <Button onClick={() => setShowReceipt(false)}>
              {t('pos.newOrder', 'New Order')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showInviteCodeDialog} onOpenChange={setShowInviteCodeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              {t('pos.inviteCodeGenerated', 'Invite Code Generated')}
            </DialogTitle>
            <DialogDescription>
              {t('pos.shareCodeWithCustomers', 'Share this code with customers for group orders or reservations')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex flex-col items-center gap-4">
              {/* QR Code Display */}
              <div className="p-4 bg-white rounded-lg shadow-sm">
                <svg viewBox="0 0 100 100" className="w-32 h-32">
                  <rect x="0" y="0" width="100" height="100" fill="white"/>
                  {/* Position detection patterns */}
                  <rect x="5" y="5" width="20" height="20" fill="black"/>
                  <rect x="8" y="8" width="14" height="14" fill="white"/>
                  <rect x="11" y="11" width="8" height="8" fill="black"/>
                  <rect x="75" y="5" width="20" height="20" fill="black"/>
                  <rect x="78" y="8" width="14" height="14" fill="white"/>
                  <rect x="81" y="11" width="8" height="8" fill="black"/>
                  <rect x="5" y="75" width="20" height="20" fill="black"/>
                  <rect x="8" y="78" width="14" height="14" fill="white"/>
                  <rect x="11" y="81" width="8" height="8" fill="black"/>
                  {/* Data pattern using invite code hash */}
                  {generatedInviteCode && generatedInviteCode.split('').map((char, i) => {
                    const charCode = char.charCodeAt(0);
                    const x = 30 + (i % 4) * 10;
                    const y = 30 + Math.floor(i / 4) * 10;
                    return charCode % 2 === 0 ? (
                      <rect key={i} x={x} y={y} width="8" height="8" fill="black"/>
                    ) : null;
                  })}
                  {/* Additional pattern */}
                  <rect x="50" y="30" width="5" height="5" fill="black"/>
                  <rect x="60" y="40" width="5" height="5" fill="black"/>
                  <rect x="35" y="55" width="5" height="5" fill="black"/>
                  <rect x="55" y="60" width="5" height="5" fill="black"/>
                  <rect x="45" y="50" width="5" height="5" fill="black"/>
                </svg>
              </div>
              
              {/* Code Display */}
              <div className="p-4 bg-muted rounded-lg text-center w-full">
                <p className="text-xs text-muted-foreground mb-1">{t('pos.inviteCode', 'Invite Code')}</p>
                <p className="text-3xl font-mono font-bold tracking-[0.3em]">{generatedInviteCode}</p>
              </div>
            </div>
            
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                {t('pos.partySize', 'Party Size')}: {partySize} {t('pos.guests', 'guests')}
              </p>
              {selectedTable && (
                <p className="flex items-center gap-2">
                  <UtensilsCrossed className="h-4 w-4" />
                  {t('pos.table', 'Table')}: {selectedTable.tableNumber}
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                navigator.clipboard.writeText(generatedInviteCode || "");
                toast({ title: t('pos.codeCopiedToClipboard', 'Code copied to clipboard') });
              }}
            >
              {t('pos.copyCode', 'Copy Code')}
            </Button>
            <Button onClick={() => setShowInviteCodeDialog(false)}>
              {t('pos.done', 'Done')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Held Orders Dialog */}
      <Dialog open={showHeldOrdersDialog} onOpenChange={setShowHeldOrdersDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pause className="h-5 w-5" />
              {t('pos.heldOrders', 'Held Orders')}
            </DialogTitle>
            <DialogDescription>
              {t('pos.resumeOrCancelParkedOrders', 'Resume or cancel parked orders')}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-96">
            {heldOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                <Pause className="h-8 w-8 mb-2" />
                <p>{t('pos.noHeldOrders', 'No held orders')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {heldOrders.map((order: any) => (
                  <div key={order.id} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium">{order.orderName || `Order #${order.id}`}</p>
                        <p className="text-sm text-muted-foreground">
                          {order.customerName && `${order.customerName} • `}
                          {order.tableNumber && `Table ${order.tableNumber} • `}
                          ${parseFloat(order.subtotal || 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          size="sm"
                          onClick={() => handleResumeOrder(order)}
                        >
                          <Play className="h-4 w-4 mr-1" />
                          {t('pos.resume', 'Resume')}
                        </Button>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {order.items?.slice(0, 3).map((item: any, i: number) => (
                        <span key={i}>{item.quantity}x {item.name}{i < Math.min(order.items.length, 3) - 1 ? ', ' : ''}</span>
                      ))}
                      {order.items?.length > 3 && ` +${order.items.length - 3} ${t('pos.more', 'more')}`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Edit Cart Item Dialog */}
      <Dialog open={showEditCartDialog} onOpenChange={setShowEditCartDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pos.editItem', 'Edit Item')}</DialogTitle>
            <DialogDescription>
              {t('pos.updateQuantitySizeNotes', 'Update quantity, size, or add notes')}
            </DialogDescription>
          </DialogHeader>
          {selectedMenuItem && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {selectedMenuItem.imageUrl && (
                  <img 
                    src={selectedMenuItem.imageUrl} 
                    alt={selectedMenuItem.name}
                    className="w-16 h-16 object-cover rounded-lg"
                  />
                )}
                <div>
                  <p className="font-semibold">{selectedMenuItem.name}</p>
                  <p className="text-sm text-muted-foreground">
                    ${getItemPriceForSize(selectedMenuItem, selectedSize).toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Quantity */}
              <div className="flex items-center justify-between">
                <Label>{t('pos.quantity', 'Quantity')}</Label>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setItemQuantity(prev => Math.max(1, prev - 1))}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center font-bold">{itemQuantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setItemQuantity(prev => prev + 1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Size Selection */}
              <div className="space-y-2">
                <Label>{t('pos.size', 'Size')}</Label>
                <RadioGroup 
                  value={selectedSize} 
                  onValueChange={(v) => setSelectedSize(v as SizeOption)}
                  className="flex gap-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="regular" id="edit-regular" />
                    <Label htmlFor="edit-regular">{t('pos.regular', 'Regular')}</Label>
                  </div>
                  {selectedMenuItem.sizeSmallAvailable !== false && (
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="small" id="edit-small" />
                      <Label htmlFor="edit-small">{t('pos.small', 'Small')}</Label>
                    </div>
                  )}
                  {selectedMenuItem.sizeLargeAvailable !== false && (
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="large" id="edit-large" />
                      <Label htmlFor="edit-large">{t('pos.large', 'Large')}</Label>
                    </div>
                  )}
                </RadioGroup>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label>{t('pos.specialInstructions', 'Special Instructions')}</Label>
                <Input
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  placeholder={t('pos.specialInstructionsPlaceholder', 'e.g., no onions, extra sauce')}
                />
              </div>

              {/* Total */}
              <div className="p-3 bg-muted rounded-lg">
                <div className="flex justify-between font-semibold">
                  <span>{t('pos.total', 'Total')}</span>
                  <span>${(getItemPriceForSize(selectedMenuItem, selectedSize) * itemQuantity).toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => {
              setShowEditCartDialog(false);
              setEditingCartItem(null);
              setSelectedMenuItem(null);
            }}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button onClick={() => {
              if (selectedMenuItem) {
                updateCartItem(selectedMenuItem, selectedSize, itemQuantity, selectedModifiers, itemNotes);
              }
            }}>
              {t('pos.updateItem', 'Update Item')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
