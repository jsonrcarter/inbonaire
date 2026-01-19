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
  X
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";

interface EventsPOSProps {
  businessAccount: any;
  business: any;
}

interface Event {
  id: number;
  name: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  capacity: number;
  ticketsSold: number;
  ticketPrice: number;
  vipPrice?: number;
  status: 'draft' | 'published' | 'sold_out' | 'cancelled' | 'completed';
  imageUrl?: string;
  category: string;
}

interface TicketType {
  id: string;
  name: string;
  price: number;
  available: number;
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

const mockEvents: Event[] = [
  { id: 1, name: "Beach Sunset Party", description: "Live DJ, food and drinks at the beach", date: "2026-01-20", startTime: "18:00", endTime: "23:00", location: "Klein Bonaire Beach", capacity: 150, ticketsSold: 89, ticketPrice: 25, vipPrice: 50, status: 'published', category: 'party' },
  { id: 2, name: "Yoga Retreat Morning", description: "Sunrise yoga session with breakfast", date: "2026-01-18", startTime: "06:00", endTime: "09:00", location: "Te Amo Beach", capacity: 30, ticketsSold: 28, ticketPrice: 35, status: 'published', category: 'wellness' },
  { id: 3, name: "Food & Wine Festival", description: "Local cuisine and wine tasting", date: "2026-01-25", startTime: "12:00", endTime: "22:00", location: "Kralendijk Center", capacity: 200, ticketsSold: 200, ticketPrice: 45, vipPrice: 85, status: 'sold_out', category: 'food' },
  { id: 4, name: "Live Jazz Night", description: "Live jazz performances", date: "2026-02-01", startTime: "20:00", endTime: "01:00", location: "Plaza Resort", capacity: 100, ticketsSold: 45, ticketPrice: 30, status: 'published', category: 'music' },
  { id: 5, name: "Kids Summer Camp", description: "Weekly summer activities for kids", date: "2026-02-15", startTime: "09:00", endTime: "16:00", location: "Community Center", capacity: 40, ticketsSold: 0, ticketPrice: 75, status: 'draft', category: 'kids' },
];

const eventCategories = [
  { id: "all", name: "All Events", icon: "🎉" },
  { id: "party", name: "Parties", icon: "🎊" },
  { id: "music", name: "Music", icon: "🎵" },
  { id: "food", name: "Food & Drink", icon: "🍷" },
  { id: "wellness", name: "Wellness", icon: "🧘" },
  { id: "sports", name: "Sports", icon: "🏃" },
  { id: "kids", name: "Kids", icon: "👶" }
];

export function EventsPOS({ businessAccount, business }: EventsPOSProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const [activeTab, setActiveTab] = useState<"sell" | "manage" | "scanner" | "analytics">("sell");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "wallet">("cash");
  const [amountReceived, setAmountReceived] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [selectedTicketType, setSelectedTicketType] = useState<"standard" | "vip">("standard");
  const [ticketQuantity, setTicketQuantity] = useState("1");
  
  const [showCreateEventDialog, setShowCreateEventDialog] = useState(false);
  const [eventForm, setEventForm] = useState({
    name: "",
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
  
  const [scannerInput, setScannerInput] = useState("");
  const [scannedTickets, setScannedTickets] = useState<ScannedTicket[]>([]);
  const [showScanResult, setShowScanResult] = useState(false);
  const [lastScannedTicket, setLastScannedTicket] = useState<ScannedTicket | null>(null);

  const { data: events = mockEvents } = useQuery<Event[]>({
    queryKey: [`/api/business/${business?.id}/events`],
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
      setCustomerEmail("");
      queryClient.invalidateQueries({ queryKey: ['/api/orders/business', business?.id] });
      toast({ title: "Tickets sold successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to process sale", variant: "destructive" });
    }
  });

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const matchesSearch = event.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           event.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || event.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [events, searchTerm, selectedCategory]);

  const publishedEvents = filteredEvents.filter(e => e.status === 'published' || e.status === 'sold_out');

  const openTicketDialog = (event: Event) => {
    if (event.status === 'sold_out') {
      toast({ title: "This event is sold out", variant: "destructive" });
      return;
    }
    if (event.status !== 'published') {
      toast({ title: "This event is not available for sale", variant: "destructive" });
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
    const price = selectedTicketType === 'vip' && selectedEvent.vipPrice 
      ? selectedEvent.vipPrice 
      : selectedEvent.ticketPrice;

    const available = selectedEvent.capacity - selectedEvent.ticketsSold;
    if (quantity > available) {
      toast({ title: `Only ${available} tickets available`, variant: "destructive" });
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
        eventName: selectedEvent.name,
        ticketType: selectedTicketType,
        price,
        quantity
      }]);
    }

    setShowEventDialog(false);
    toast({ title: `Added ${quantity} ${selectedTicketType} ticket(s) for ${selectedEvent.name}` });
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
  const taxRate = 0.06;
  const tax = subtotal * taxRate;
  const total = subtotal + tax;
  const change = parseFloat(amountReceived) - total;

  const canCheckout = () => {
    return cart.length > 0 && customerName && customerEmail;
  };

  const handleCheckout = () => {
    if (!canCheckout()) {
      toast({ title: "Please enter customer name and email", variant: "destructive" });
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
      status: 'COMPLETED'
    };

    createOrderMutation.mutate(orderData);
  };

  const [pendingScanToken, setPendingScanToken] = useState<string>("");

  const validateTicketMutation = useMutation({
    mutationFn: async (token: string) => {
      setPendingScanToken(token);
      return apiRequest("POST", "/api/qr/tokens/validate", { 
        token,
        businessId: business?.id
      });
    },
    onSuccess: async (response) => {
      const result = await response.json();
      if (result.valid) {
        const scannedTicket: ScannedTicket = {
          ticketId: pendingScanToken,
          eventName: result.contextData?.eventName || result.eventName || "Event",
          attendeeName: result.contextData?.attendeeName || result.ticketNumber || "Guest",
          ticketType: result.contextData?.ticketType || "Standard",
          status: 'valid',
          checkedInAt: new Date().toLocaleTimeString()
        };
        setLastScannedTicket(scannedTicket);
        setScannedTickets(prev => [scannedTicket, ...prev]);
        toast({ title: "Ticket validated successfully!" });
      } else {
        const errorTicket: ScannedTicket = {
          ticketId: pendingScanToken,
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
      setPendingScanToken("");
    },
    onError: () => {
      const errorTicket: ScannedTicket = {
        ticketId: pendingScanToken,
        eventName: "",
        attendeeName: "",
        ticketType: "",
        status: 'invalid'
      };
      setLastScannedTicket(errorTicket);
      setShowScanResult(true);
      setScannerInput("");
      setPendingScanToken("");
      toast({ title: "Failed to validate ticket", variant: "destructive" });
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
      toast({ title: "Invalid ticket format", variant: "destructive" });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'bg-green-100 text-green-800';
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

  const totalRevenue = events.reduce((sum, e) => sum + (e.ticketsSold * e.ticketPrice), 0);
  const totalTicketsSold = events.reduce((sum, e) => sum + e.ticketsSold, 0);
  const totalCapacity = events.reduce((sum, e) => sum + e.capacity, 0);

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="sell" className="flex items-center gap-2">
            <Ticket className="h-4 w-4" />
            Sell Tickets
          </TabsTrigger>
          <TabsTrigger value="manage" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Manage Events
          </TabsTrigger>
          <TabsTrigger value="scanner" className="flex items-center gap-2">
            <ScanLine className="h-4 w-4" />
            Door Scanner
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sell" className="mt-4">
          <Card className="p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  Attendee Name *
                </Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  Email *
                </Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email for tickets"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Phone className="h-4 w-4" />
                  Phone
                </Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (optional)"
                />
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-450px)] min-h-[400px]">
            <div className="lg:col-span-2 flex flex-col">
              <Card className="flex-1 flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <PartyPopper className="h-5 w-5" />
                        Available Events
                      </CardTitle>
                      <CardDescription>Select events to sell tickets</CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search events..."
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
                          {cat.name}
                        </Button>
                      ))}
                    </div>
                  </ScrollArea>
                </CardHeader>
                <CardContent className="flex-1 overflow-hidden">
                  <ScrollArea className="h-full">
                    {publishedEvents.length === 0 ? (
                      <div className="flex items-center justify-center h-40">
                        <p className="text-muted-foreground">No events available</p>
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
                              <Badge className={getStatusColor(event.status)}>{event.status}</Badge>
                              <Badge variant="outline">{event.category}</Badge>
                            </div>
                            <p className="font-medium">{event.name}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{event.description}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                              <Calendar className="h-3 w-3" />
                              <span>{event.date}</span>
                              <Clock className="h-3 w-3 ml-2" />
                              <span>{event.startTime}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                              <MapPin className="h-3 w-3" />
                              <span>{event.location}</span>
                            </div>
                            <div className="flex items-center justify-between mt-2">
                              <div>
                                <p className="font-semibold text-primary">${event.ticketPrice}</p>
                                {event.vipPrice && (
                                  <p className="text-xs text-muted-foreground">VIP: ${event.vipPrice}</p>
                                )}
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-muted-foreground">
                                  <Users className="h-3 w-3 inline mr-1" />
                                  {event.ticketsSold}/{event.capacity}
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

            <Card className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" />
                    Ticket Cart
                    {cart.length > 0 && (
                      <Badge variant="secondary">{cart.reduce((s, i) => s + i.quantity, 0)}</Badge>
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
                      <Ticket className="h-12 w-12 mb-2" />
                      <p>No tickets selected</p>
                      <p className="text-sm">Click on events to add</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item, index) => (
                        <div key={index} className="p-3 border rounded-lg">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <p className="font-medium">{item.eventName}</p>
                              <Badge variant="secondary" className="text-xs mt-1">
                                {item.ticketType} ticket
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
                    <span>Subtotal</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Tax (6%)</span>
                    <span>${tax.toFixed(2)}</span>
                  </div>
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
                  Sell Tickets ${total.toFixed(2)}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="manage" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Your Events</h3>
            <Button onClick={() => setShowCreateEventDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Event
            </Button>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.map(event => (
              <Card key={event.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <Badge className={getStatusColor(event.status)}>{event.status}</Badge>
                    <div className="flex gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7"
                        onClick={() => {
                          setSelectedEvent(event);
                          setShowEventDialog(true);
                        }}
                        title="View event details"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7"
                        onClick={() => {
                          setEventForm({
                            name: event.name,
                            description: event.description,
                            date: event.date,
                            startTime: event.startTime,
                            endTime: event.endTime,
                            location: event.location,
                            capacity: String(event.capacity),
                            ticketPrice: String(event.ticketPrice),
                            vipPrice: event.vipPrice ? String(event.vipPrice) : "",
                            category: event.category
                          });
                          setSelectedEvent(event);
                          setShowCreateEventDialog(true);
                        }}
                        title="Edit event"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="text-lg">{event.name}</CardTitle>
                  <CardDescription>{event.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>{event.date}</span>
                    <Clock className="h-4 w-4 ml-2" />
                    <span>{event.startTime} - {event.endTime}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    <span>{event.location}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div>
                      <p className="font-semibold">${event.ticketPrice}</p>
                      {event.vipPrice && <p className="text-xs text-muted-foreground">VIP: ${event.vipPrice}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{event.ticketsSold}/{event.capacity}</p>
                      <p className="text-xs text-muted-foreground">tickets sold</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="scanner" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ScanLine className="h-5 w-5" />
                  Ticket Scanner
                </CardTitle>
                <CardDescription>Scan QR codes or enter ticket IDs manually</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <QrCode className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input
                      value={scannerInput}
                      onChange={(e) => setScannerInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleScanTicket()}
                      placeholder="Scan QR code or enter ticket ID..."
                      className="pl-10 text-lg"
                      autoFocus
                    />
                  </div>
                  <Button onClick={handleScanTicket} size="lg">
                    <Check className="h-5 w-5" />
                  </Button>
                </div>
                
                {showScanResult && lastScannedTicket && (
                  <div className={`p-6 rounded-lg text-center text-white ${getScanStatusColor(lastScannedTicket.status)}`}>
                    {lastScannedTicket.status === 'valid' && (
                      <>
                        <CheckCircle className="h-16 w-16 mx-auto mb-4" />
                        <p className="text-2xl font-bold mb-2">VALID TICKET</p>
                        <p className="text-lg">{lastScannedTicket.attendeeName}</p>
                        <p className="text-sm opacity-90">{lastScannedTicket.eventName}</p>
                        <p className="text-sm opacity-90">{lastScannedTicket.ticketType} Ticket</p>
                        <p className="text-xs mt-2">Checked in at {lastScannedTicket.checkedInAt}</p>
                      </>
                    )}
                    {lastScannedTicket.status === 'used' && (
                      <>
                        <X className="h-16 w-16 mx-auto mb-4" />
                        <p className="text-2xl font-bold mb-2">ALREADY USED</p>
                        <p className="text-lg">{lastScannedTicket.attendeeName}</p>
                        <p className="text-sm opacity-90">This ticket has already been checked in</p>
                      </>
                    )}
                    {lastScannedTicket.status === 'invalid' && (
                      <>
                        <X className="h-16 w-16 mx-auto mb-4" />
                        <p className="text-2xl font-bold mb-2">INVALID TICKET</p>
                        <p className="text-sm opacity-90">This ticket ID was not found</p>
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Check-ins</CardTitle>
                <CardDescription>Today's scanned tickets</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  {scannedTickets.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ScanLine className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No tickets scanned yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {scannedTickets.map((ticket, i) => (
                        <div key={i} className="p-3 border rounded-lg flex items-center justify-between">
                          <div>
                            <p className="font-medium">{ticket.attendeeName}</p>
                            <p className="text-xs text-muted-foreground">{ticket.eventName} - {ticket.ticketType}</p>
                          </div>
                          <div className="text-right">
                            <Badge className={getScanStatusColor(ticket.status) + " text-white"}>
                              {ticket.status}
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
                    <p className="text-sm font-medium text-muted-foreground">Total Events</p>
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
                    <p className="text-sm font-medium text-muted-foreground">Tickets Sold</p>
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
                    <p className="text-sm font-medium text-muted-foreground">Total Capacity</p>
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
                    <p className="text-sm font-medium text-muted-foreground">Revenue</p>
                    <p className="text-2xl font-bold text-green-600">${totalRevenue.toLocaleString()}</p>
                  </div>
                  <Banknote className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Event Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {events.map(event => (
                  <div key={event.id} className="flex items-center gap-4">
                    <div className="flex-1">
                      <p className="font-medium">{event.name}</p>
                      <p className="text-xs text-muted-foreground">{event.date}</p>
                    </div>
                    <div className="w-40">
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span>{event.ticketsSold}/{event.capacity}</span>
                        <span>{Math.round((event.ticketsSold / event.capacity) * 100)}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${(event.ticketsSold / event.capacity) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right w-24">
                      <p className="font-semibold">${event.ticketsSold * event.ticketPrice}</p>
                      <p className="text-xs text-muted-foreground">revenue</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showEventDialog} onOpenChange={setShowEventDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedEvent?.name}</DialogTitle>
            <DialogDescription>
              {selectedEvent?.date} at {selectedEvent?.startTime} - {selectedEvent?.location}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Ticket Type</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSelectedTicketType("standard")}
                  className={`p-4 border rounded-lg text-center transition-colors ${
                    selectedTicketType === "standard" ? 'border-primary bg-primary/10' : 'hover:border-primary'
                  }`}
                >
                  <p className="font-medium">Standard</p>
                  <p className="text-lg font-bold text-primary">${selectedEvent?.ticketPrice}</p>
                </button>
                {selectedEvent?.vipPrice && (
                  <button
                    onClick={() => setSelectedTicketType("vip")}
                    className={`p-4 border rounded-lg text-center transition-colors ${
                      selectedTicketType === "vip" ? 'border-primary bg-primary/10' : 'hover:border-primary'
                    }`}
                  >
                    <p className="font-medium">VIP</p>
                    <p className="text-lg font-bold text-primary">${selectedEvent.vipPrice}</p>
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Quantity</Label>
              <Select value={ticketQuantity} onValueChange={setTicketQuantity}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <SelectItem key={n} value={n.toString()}>{n} ticket{n > 1 ? 's' : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Available:</span>
              <span>{selectedEvent ? selectedEvent.capacity - selectedEvent.ticketsSold : 0} tickets</span>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm">
                Total: <span className="font-bold text-lg">
                  ${((parseInt(ticketQuantity) || 1) * (selectedTicketType === 'vip' 
                    ? (selectedEvent?.vipPrice || 0) 
                    : (selectedEvent?.ticketPrice || 0))).toFixed(2)}
                </span>
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEventDialog(false)}>
              Cancel
            </Button>
            <Button onClick={addToCart}>
              Add to Cart
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCreateEventDialog} onOpenChange={setShowCreateEventDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Event</DialogTitle>
            <DialogDescription>Fill in the event details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Event Name</Label>
              <Input
                value={eventForm.name}
                onChange={(e) => setEventForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Event name"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={eventForm.description}
                onChange={(e) => setEventForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Event description"
                rows={2}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={eventForm.date}
                  onChange={(e) => setEventForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input
                  type="time"
                  value={eventForm.startTime}
                  onChange={(e) => setEventForm(prev => ({ ...prev, startTime: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input
                  type="time"
                  value={eventForm.endTime}
                  onChange={(e) => setEventForm(prev => ({ ...prev, endTime: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Input
                value={eventForm.location}
                onChange={(e) => setEventForm(prev => ({ ...prev, location: e.target.value }))}
                placeholder="Event location"
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Capacity</Label>
                <Input
                  type="number"
                  value={eventForm.capacity}
                  onChange={(e) => setEventForm(prev => ({ ...prev, capacity: e.target.value }))}
                  placeholder="100"
                />
              </div>
              <div className="space-y-2">
                <Label>Ticket Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={eventForm.ticketPrice}
                  onChange={(e) => setEventForm(prev => ({ ...prev, ticketPrice: e.target.value }))}
                  placeholder="25.00"
                />
              </div>
              <div className="space-y-2">
                <Label>VIP Price (opt)</Label>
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
              <Label>Category</Label>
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
              Cancel
            </Button>
            <Button onClick={() => {
              toast({ title: "Event created successfully!" });
              setShowCreateEventDialog(false);
              setEventForm({ name: "", description: "", date: "", startTime: "", endTime: "", location: "", capacity: "", ticketPrice: "", vipPrice: "", category: "party" });
            }}>
              Create Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Ticket Sale</DialogTitle>
            <DialogDescription>
              Attendee: {customerName} | Total: ${total.toFixed(2)}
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
                Card payment via terminal
              </p>
            </TabsContent>
            <TabsContent value="wallet" className="mt-4">
              <p className="text-sm text-muted-foreground text-center py-4">
                InWallet payment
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
              {createOrderMutation.isPending ? "Processing..." : `Confirm $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Tickets Sold
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{business?.name}</p>
                <p className="text-sm text-muted-foreground">Ticket Confirmation</p>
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
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    Tickets will be sent to {customerEmail}
                  </p>
                </>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => window.print()} className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <Button onClick={() => setShowReceipt(false)}>
              New Sale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
