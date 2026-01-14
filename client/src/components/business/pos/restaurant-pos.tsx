import * as React from "react";
import { useState, useMemo } from "react";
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
  Truck,
  ShoppingBag,
  Users,
  MapPin,
  Phone,
  User,
  Calendar,
  Clock,
  QrCode
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";

interface RestaurantPOSProps {
  businessAccount: any;
  business: any;
}

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  imageUrl?: string;
}

interface MenuItem {
  id: number;
  name: string;
  price: string;
  category?: string;
  description?: string;
  imageUrl?: string;
  inStock?: boolean;
}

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

const mockTables: Table[] = [
  { id: 1, tableNumber: "1", capacity: 2, status: "available" },
  { id: 2, tableNumber: "2", capacity: 4, status: "occupied" },
  { id: 3, tableNumber: "3", capacity: 6, status: "reserved" },
  { id: 4, tableNumber: "4", capacity: 4, status: "available" },
  { id: 5, tableNumber: "5", capacity: 2, status: "available" },
  { id: 6, tableNumber: "6", capacity: 8, status: "available" },
];

export function RestaurantPOS({ businessAccount, business }: RestaurantPOSProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "wallet">("cash");
  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  
  const [orderType, setOrderType] = useState<"dine-in" | "delivery" | "pickup">("dine-in");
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
    notes: ""
  });
  const [generatedInviteCode, setGeneratedInviteCode] = useState<string | null>(null);
  const [showInviteCodeDialog, setShowInviteCodeDialog] = useState(false);

  const generateInviteCode = () => {
    const code = `INV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    setGeneratedInviteCode(code);
    setShowInviteCodeDialog(true);
    toast({ title: "Invite code generated!", description: `Code: ${code}` });
    return code;
  };

  const { data: menuItems = [], isLoading } = useQuery<MenuItem[]>({
    queryKey: ['/api/menu-items', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/menu-items/${business?.id}`, { credentials: 'include' });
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
      setSelectedTable(null);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      queryClient.invalidateQueries({ queryKey: ['/api/orders/business', business?.id] });
      toast({ title: "Order completed successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to process order", variant: "destructive" });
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

  const addToCart = (item: MenuItem) => {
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
      return prev.map(item => {
        if (item.id === itemId) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0);
    });
  };

  const removeFromCart = (itemId: number) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  const clearCart = () => setCart([]);

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const taxRate = 0.06;
  const tax = subtotal * taxRate;
  const deliveryFee = orderType === "delivery" ? 5.00 : 0;
  const total = subtotal + tax + deliveryFee;
  const change = parseFloat(amountReceived) - total;

  const canCheckout = () => {
    if (cart.length === 0) return false;
    if (orderType === "dine-in" && !selectedTable) return false;
    if (orderType === "delivery" && (!customerName || !customerPhone || !customerAddress)) return false;
    if (orderType === "pickup" && (!customerName || !customerPhone)) return false;
    return true;
  };

  const handleCheckout = () => {
    if (!canCheckout()) {
      if (orderType === "dine-in" && !selectedTable) {
        toast({ title: "Please select a table", variant: "destructive" });
      } else if (orderType === "delivery" && !customerAddress) {
        toast({ title: "Please enter delivery address", variant: "destructive" });
      } else if (!customerName || !customerPhone) {
        toast({ title: "Please enter customer information", variant: "destructive" });
      }
      return;
    }
    setShowCheckout(true);
  };

  const processPayment = () => {
    if (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      toast({ title: "Insufficient payment amount", variant: "destructive" });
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
        notes: item.notes
      })),
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      deliveryFee: deliveryFee.toFixed(2),
      totalAmount: total.toFixed(2),
      paymentMethod,
      orderType: orderType.toUpperCase(),
      tableNumber: selectedTable?.tableNumber,
      customerName,
      customerPhone,
      customerAddress: orderType === "delivery" ? customerAddress : null,
      partySize: orderType === "dine-in" ? parseInt(partySize) : null,
      status: 'COMPLETED'
    };

    createOrderMutation.mutate(orderData);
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
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Label className="text-sm font-medium">Order Type:</Label>
          <RadioGroup 
            value={orderType} 
            onValueChange={(v) => setOrderType(v as any)}
            className="flex gap-2"
          >
            <div className="flex items-center gap-1">
              <RadioGroupItem value="dine-in" id="dine-in" />
              <Label htmlFor="dine-in" className="flex items-center gap-1 cursor-pointer">
                <UtensilsCrossed className="h-4 w-4" />
                Dine-In
              </Label>
            </div>
            <div className="flex items-center gap-1">
              <RadioGroupItem value="delivery" id="delivery" />
              <Label htmlFor="delivery" className="flex items-center gap-1 cursor-pointer">
                <Truck className="h-4 w-4" />
                Delivery
              </Label>
            </div>
            <div className="flex items-center gap-1">
              <RadioGroupItem value="pickup" id="pickup" />
              <Label htmlFor="pickup" className="flex items-center gap-1 cursor-pointer">
                <ShoppingBag className="h-4 w-4" />
                Pickup
              </Label>
            </div>
          </RadioGroup>
        </div>
        
        {orderType === "dine-in" && (
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setShowTableDialog(true)}
            className="flex items-center gap-2"
          >
            <Users className="h-4 w-4" />
            {selectedTable ? `Table ${selectedTable.tableNumber}` : "Select Table"}
          </Button>
        )}
        
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => setShowReservationDialog(true)}
        >
          <Calendar className="h-4 w-4 mr-2" />
          New Reservation
        </Button>

        <Button 
          variant="outline" 
          size="sm"
          onClick={generateInviteCode}
        >
          <QrCode className="h-4 w-4 mr-2" />
          Generate Invite Code
        </Button>
      </div>

      {(orderType === "delivery" || orderType === "pickup") && (
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <User className="h-4 w-4" />
                Customer Name
              </Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter customer name"
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Phone className="h-4 w-4" />
                Phone Number
              </Label>
              <Input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Enter phone number"
              />
            </div>
            {orderType === "delivery" && (
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  Delivery Address
                </Label>
                <Input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Enter delivery address"
                />
              </div>
            )}
          </div>
        </Card>
      )}

      <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-350px)] min-h-[500px]">
        <div className="flex-1 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Menu Items</CardTitle>
                  <CardDescription>Select items to add to order</CardDescription>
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
                    placeholder="Search menu..."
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
                </div>
              </ScrollArea>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                {isLoading ? (
                  <div className="flex items-center justify-center h-40">
                    <p className="text-muted-foreground">Loading menu...</p>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="flex items-center justify-center h-40">
                    <p className="text-muted-foreground">No items found</p>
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
                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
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
                            <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded object-cover" />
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
                Current Order
                {orderType === "dine-in" && selectedTable && (
                  <Badge variant="outline">Table {selectedTable.tableNumber}</Badge>
                )}
              </CardTitle>
              {cart.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearCart}>
                  Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                  <ShoppingCart className="h-12 w-12 mb-2" />
                  <p>Cart is empty</p>
                  <p className="text-sm">Add items from the menu</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(item => (
                    <div key={item.id} className="flex items-center gap-2 p-2 border rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{item.name}</p>
                        <p className="text-sm text-muted-foreground">${item.price.toFixed(2)} each</p>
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
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Tax (6%)</span>
                <span>${tax.toFixed(2)}</span>
              </div>
              {orderType === "delivery" && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Delivery Fee</span>
                  <span>${deliveryFee.toFixed(2)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
            <Button 
              className="w-full mt-4" 
              size="lg"
              disabled={!canCheckout()}
              onClick={handleCheckout}
            >
              Checkout ${total.toFixed(2)}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Dialog open={showTableDialog} onOpenChange={setShowTableDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Select Table</DialogTitle>
            <DialogDescription>Choose an available table for this order</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3 py-4">
            {mockTables.map(table => (
              <button
                key={table.id}
                onClick={() => {
                  if (table.status === 'available') {
                    setSelectedTable(table);
                    setShowTableDialog(false);
                  }
                }}
                disabled={table.status !== 'available'}
                className={`p-4 border-2 rounded-lg text-center transition-colors ${
                  selectedTable?.id === table.id 
                    ? 'border-primary bg-primary/10' 
                    : getTableStatusColor(table.status)
                } ${table.status !== 'available' ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary cursor-pointer'}`}
              >
                <p className="font-bold text-lg">Table {table.tableNumber}</p>
                <p className="text-sm">{table.capacity} seats</p>
                <Badge variant="secondary" className="mt-1 capitalize text-xs">
                  {table.status}
                </Badge>
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Label>Party Size</Label>
            <Select value={partySize} onValueChange={setPartySize}>
              <SelectTrigger>
                <SelectValue placeholder="Select party size" />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                  <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? 'person' : 'people'}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showReservationDialog} onOpenChange={setShowReservationDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Reservation</DialogTitle>
            <DialogDescription>Create a table reservation</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={reservationForm.name}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Customer name"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={reservationForm.phone}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="Phone number"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email (optional)</Label>
              <Input
                type="email"
                value={reservationForm.email}
                onChange={(e) => setReservationForm(prev => ({ ...prev, email: e.target.value }))}
                placeholder="Email address"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={reservationForm.date}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Time</Label>
                <Input
                  type="time"
                  value={reservationForm.time}
                  onChange={(e) => setReservationForm(prev => ({ ...prev, time: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Party Size</Label>
              <Select 
                value={reservationForm.partySize} 
                onValueChange={(v) => setReservationForm(prev => ({ ...prev, partySize: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map(n => (
                    <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? 'person' : 'people'}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Input
                value={reservationForm.notes}
                onChange={(e) => setReservationForm(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Special requests or notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReservationDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => {
              toast({ title: "Reservation created successfully!" });
              setShowReservationDialog(false);
              setReservationForm({ name: "", phone: "", email: "", date: "", time: "", partySize: "2", notes: "" });
            }}>
              Create Reservation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Payment</DialogTitle>
            <DialogDescription>
              {orderType === "dine-in" && selectedTable && `Table ${selectedTable.tableNumber} - `}
              Total: ${total.toFixed(2)}
            </DialogDescription>
          </DialogHeader>
          <Tabs value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="cash" className="flex items-center gap-2">
                <Banknote className="h-4 w-4" />
                Cash
              </TabsTrigger>
              <TabsTrigger value="card" className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                Card
              </TabsTrigger>
              <TabsTrigger value="wallet" className="flex items-center gap-2">
                <Wallet className="h-4 w-4" />
                Wallet
              </TabsTrigger>
            </TabsList>
            <TabsContent value="cash" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Amount Received</Label>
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
                    Change: ${change.toFixed(2)}
                  </p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="card" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                Card payment will be processed through terminal
              </p>
            </TabsContent>
            <TabsContent value="wallet" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                Customer wallet payment
              </p>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCheckout(false)}>
              Cancel
            </Button>
            <Button 
              onClick={processPayment}
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending ? "Processing..." : `Pay $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Order Complete
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">Receipt</p>
              </div>
              {lastOrder && (
                <>
                  <p className="text-sm">Order #{lastOrder.id}</p>
                  <p className="text-sm">{new Date().toLocaleString()}</p>
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>Total</span>
                    <span>${lastOrder.totalAmount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Paid via {paymentMethod}
                  </p>
                </>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => window.print()} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              Print Receipt
            </Button>
            <Button onClick={() => setShowReceipt(false)}>
              New Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showInviteCodeDialog} onOpenChange={setShowInviteCodeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              Invite Code Generated
            </DialogTitle>
            <DialogDescription>
              Share this code with customers for group orders or reservations
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-6 bg-muted rounded-lg text-center">
              <p className="text-2xl font-mono font-bold tracking-wider">{generatedInviteCode}</p>
            </div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Party Size: {partySize} guests
              </p>
              {selectedTable && (
                <p className="flex items-center gap-2">
                  <UtensilsCrossed className="h-4 w-4" />
                  Table: {selectedTable.tableNumber}
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                navigator.clipboard.writeText(generatedInviteCode || "");
                toast({ title: "Code copied to clipboard" });
              }}
            >
              Copy Code
            </Button>
            <Button onClick={() => setShowInviteCodeDialog(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
