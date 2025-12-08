import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Users, 
  Share2, 
  CreditCard,
  MapPin,
  Clock,
  Phone,
  Mail,
  Trash2,
  Copy,
  UserPlus,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
  Lock,
  User,
  Home,
  Wallet,
  QrCode
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { calculateInPersonFee, calculateOnlineFee, PRICING } from "@shared/pricing";

interface OrderItem {
  id: number;
  name: string;
  price: string;
  quantity: number;
  specialInstructions?: string;
}

interface ClientInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  specialInstructions: string;
}

interface EnhancedOrderPopupProps {
  isOpen: boolean;
  onClose: () => void;
  cart: { [key: number]: number };
  menuItems: any[];
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessId: number;
  onOrderComplete?: (order: any) => void;
}

export function EnhancedOrderPopup({ 
  isOpen, 
  onClose, 
  cart, 
  menuItems, 
  businessName, 
  businessAddress, 
  businessPhone,
  businessId,
  onOrderComplete 
}: EnhancedOrderPopupProps) {
  const [orderType, setOrderType] = useState<"pickup" | "delivery">("pickup");
  const [paymentMethod, setPaymentMethod] = useState<"inwallet" | "pool" | "card" | "cash" | "qr">("card");
  const [poolCode, setPoolCode] = useState("");
  const [poolQRCode, setPoolQRCode] = useState("");
  const [clientInfo, setClientInfo] = useState<ClientInfo>({
    name: "",
    phone: "",
    email: "",
    address: "",
    specialInstructions: ""
  });
  const [isClientInfoLocked, setIsClientInfoLocked] = useState(false);
  const [isAutoFillLoading, setIsAutoFillLoading] = useState(false);
  const [clientInfoSource, setClientInfoSource] = useState<"manual" | "auto" | "missing">("missing");
  const [currentStep, setCurrentStep] = useState(0);
  const [deliveryLocationType, setDeliveryLocationType] = useState<"manual" | "gps" | "home">("manual");
  const [manualDeliveryAddress, setManualDeliveryAddress] = useState("");
  const [gpsLocation, setGpsLocation] = useState<{lat: number, lng: number} | null>(null);
  const [isLoadingGPS, setIsLoadingGPS] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Steps configuration - hide Client Info tab when user is logged in
  const steps = user ? [
    { id: "order", label: "Order Details", required: true },
    { id: "payment", label: "Payment", required: true }
  ] : [
    { id: "order", label: "Order Details", required: true },
    { id: "info", label: "Client Info", required: true },
    { id: "payment", label: "Payment", required: true }
  ];

  // Fetch user addresses for auto-fill
  const { data: userAddresses } = useQuery<any[]>({
    queryKey: ["/api/user/addresses"],
    enabled: !!user && isOpen
  });

  // Auto-fill client information when popup opens
  useEffect(() => {
    if (isOpen && user) {
      autoFillClientInfo();
    }
  }, [isOpen, user]);

  // Determine if current user can edit client info (only MANAGER/OWNER roles)
  useEffect(() => {
    const canEditClientInfo = user?.role === "MANAGER" || user?.role === "ADMIN" || user?.role === "SUPERADMIN";
    setIsClientInfoLocked(!canEditClientInfo && clientInfoSource === "auto");
  }, [user?.role, clientInfoSource]);

  const autoFillClientInfo = async () => {
    if (!user) {
      setClientInfoSource("missing");
      toast({
        title: "⚠️ Client information missing",
        description: "Please enter client details manually.",
        variant: "destructive"
      });
      return;
    }

    setIsAutoFillLoading(true);

    try {
      // Auto-fill from user account
      const updatedClientInfo: ClientInfo = {
        name: user.fullName || "",
        email: user.email || "",
        phone: "", // We'll try to get this from a separate API
        address: "",
        specialInstructions: clientInfo.specialInstructions
      };

      // Try to get phone number from user profile/contact info
      try {
        const response = await fetch("/api/user/contact-info");
        if (response.ok) {
          const contactInfo = await response.json();
          if (contactInfo.phone) {
            updatedClientInfo.phone = contactInfo.phone;
          }
        }
      } catch (error) {
        // Phone number not available, continue without it
      }

      // Try to get default address
      if (userAddresses && userAddresses.length > 0) {
        const defaultAddress = userAddresses.find((addr: any) => addr.isDefault) || userAddresses[0];
        if (defaultAddress) {
          updatedClientInfo.address = `${defaultAddress.addressLine1}${defaultAddress.addressLine2 ? ', ' + defaultAddress.addressLine2 : ''}, ${defaultAddress.city}`;
        }
      }

      setClientInfo(updatedClientInfo);
      setClientInfoSource("auto");

      toast({
        title: "✅ Client information loaded",
        description: "Customer details have been auto-filled from their account.",
      });
    } catch (error) {
      console.error("Error auto-filling client info:", error);
      setClientInfoSource("missing");
      toast({
        title: "⚠️ Client information missing",
        description: "Please enter client details manually.",
        variant: "destructive"
      });
    } finally {
      setIsAutoFillLoading(false);
    }
  };

  const orderItems: OrderItem[] = Object.entries(cart).map(([itemId, quantity]) => {
    const item = menuItems.find(m => m.id === parseInt(itemId));
    return {
      id: parseInt(itemId),
      name: item?.name || "",
      price: item?.price || "0",
      quantity: quantity
    };
  });

  const subtotal = orderItems.reduce((sum, item) => {
    return sum + (parseFloat(item.price) * item.quantity);
  }, 0);

  const deliveryFee = orderType === 'delivery' ? 3.50 : 0;

  // Calculate transaction fee based on payment method using shared helpers
  // Fee is applied to subtotal + deliveryFee (matches backend calculation)
  const isInPersonPayment = paymentMethod === 'cash';
  const feeBase = subtotal + deliveryFee;
  const transactionFee = isInPersonPayment
    ? calculateInPersonFee(feeBase)
    : calculateOnlineFee(feeBase);

  // Tax removed from order summaries per business requirement
  const total = subtotal + deliveryFee + transactionFee;

  // Validation function
  const validateCurrentStep = () => {
    const currentStepData = steps[currentStep];

    switch (currentStepData.id) {
      case "order":
        if (orderItems.length === 0) {
          toast({
            title: "Invalid Order",
            description: "Please add items to your cart before proceeding.",
            variant: "destructive"
          });
          return false;
        }
        return true;

      case "info":
        if (!clientInfo.name.trim()) {
          toast({
            title: "Missing Information",
            description: "Customer name is required.",
            variant: "destructive"
          });
          return false;
        }
        if (!clientInfo.phone.trim()) {
          toast({
            title: "Missing Information", 
            description: "Phone number is required.",
            variant: "destructive"
          });
          return false;
        }
        if (orderType === "delivery" && !clientInfo.address.trim()) {
          toast({
            title: "Missing Information",
            description: "Delivery address is required for delivery orders.",
            variant: "destructive"
          });
          return false;
        }
        return true;

      case "payment":
        if (!paymentMethod) {
          toast({
            title: "Missing Information",
            description: "Please select a payment method.",
            variant: "destructive"
          });
          return false;
        }
        return true;

      default:
        return true;
    }
  };

  // Handle Next button click
  const handleNext = () => {
    if (!validateCurrentStep()) {
      return;
    }

    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      // Final step - process order
      processOrder();
    }
  };

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key === "Enter" && isOpen) {
        event.preventDefault();
        handleNext();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleKeyPress);
      return () => {
        document.removeEventListener("keydown", handleKeyPress);
      };
    }
  }, [isOpen, currentStep, clientInfo, orderType, paymentMethod]);

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(orderData)
      });
      if (!response.ok) {
        throw new Error("Failed to create order");
      }
      return response.json();
    },
    onSuccess: (order) => {
      toast({
        title: "Order Placed Successfully!",
        description: `Order #${order.orderNumber || order.id} has been submitted.`,
      });
      onOrderComplete?.(order);
      onClose();
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
    },
    onError: (error: any) => {
      toast({
        title: "Order Failed",
        description: error.message || "Failed to place order. Please try again.",
        variant: "destructive"
      });
    }
  });

  const processOrder = async () => {
    const orderData = {
      businessId,
      userId: user?.id,
      serviceType: orderType.toUpperCase(),
      orderItems: orderItems.map(item => ({
        menuItemId: item.id,
        quantity: item.quantity,
        price: parseFloat(item.price)
      })),
      subtotal,
      taxAmount: 0, // Tax removed from orders
      deliveryFee: deliveryFee,
      transactionFee: transactionFee,
      totalAmount: total,
      paymentMethod: paymentMethod, // Pass actual payment method
      paymentMethodId: paymentMethod === "card" ? 1 : null, // Mock payment method
      specialInstructions: clientInfo.specialInstructions,
      deliveryAddress: orderType === "delivery" ? {
        name: clientInfo.name,
        phone: clientInfo.phone,
        address: clientInfo.address
      } : null,
      clientInfo: {
        name: clientInfo.name,
        phone: clientInfo.phone,
        email: clientInfo.email
      }
    };

    createOrderMutation.mutate(orderData);
  };

  const handleClientInfoChange = (field: keyof ClientInfo, value: string) => {
    if (isClientInfoLocked) {
      toast({
        title: "Information Locked",
        description: "Only managers can edit auto-filled client information.",
        variant: "destructive"
      });
      return;
    }

    setClientInfo(prev => ({
      ...prev,
      [field]: value
    }));

    if (clientInfoSource === "auto") {
      setClientInfoSource("manual");
    }
  };

  // Get current GPS location
  const getCurrentLocation = () => {
    setIsLoadingGPS(true);

    if (!navigator.geolocation) {
      toast({
        title: "Geolocation Not Supported",
        description: "Your browser doesn't support geolocation.",
        variant: "destructive"
      });
      setIsLoadingGPS(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setGpsLocation({ lat: latitude, lng: longitude });
        setDeliveryLocationType("gps");

        // Reverse geocode to get address
        fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}`)
          .then(res => res.json())
          .then(data => {
            if (data.results && data.results[0]) {
              setManualDeliveryAddress(data.results[0].formatted_address);
              setClientInfo(prev => ({ ...prev, address: data.results[0].formatted_address }));
            }
          })
          .catch(error => console.error("Reverse geocoding error:", error))
          .finally(() => setIsLoadingGPS(false));

        toast({
          title: "Location Found",
          description: "Your current location has been set as the delivery address.",
        });
      },
      (error) => {
        console.error("Geolocation error:", error);
        toast({
          title: "Location Error",
          description: "Could not retrieve your location. Please enter manually.",
          variant: "destructive"
        });
        setIsLoadingGPS(false);
      }
    );
  };

  // Use home address from user account
  const useHomeAddress = () => {
    if (userAddresses && userAddresses.length > 0) {
      const defaultAddress = userAddresses.find((addr: any) => addr.isDefault) || userAddresses[0];
      if (defaultAddress) {
        const fullAddress = `${defaultAddress.addressLine1}${defaultAddress.addressLine2 ? ', ' + defaultAddress.addressLine2 : ''}, ${defaultAddress.city}`;
        setManualDeliveryAddress(fullAddress);
        setClientInfo(prev => ({ ...prev, address: fullAddress }));
        setDeliveryLocationType("home");
        toast({
          title: "Home Address Selected",
          description: "Your registered home address has been set.",
        });
      }
    } else {
      toast({
        title: "No Home Address",
        description: "No home address found in your account. Please add one in your profile.",
        variant: "destructive"
      });
    }
  };

  // Generate pool code for Pool Payment
  const generatePoolCode = async () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setPoolCode(code);

    // Generate QR code
    try {
      const QRCode = (await import('qrcode')).default;
      const poolLink = `${window.location.origin}/pool/${code}`;
      const qrDataUrl = await QRCode.toDataURL(poolLink, {
        width: 200,
        margin: 1
      });
      setPoolQRCode(qrDataUrl);

      toast({
        title: "Pool Payment Created",
        description: `Pool code: ${code}`,
      });
    } catch (error) {
      console.error("Error generating QR code:", error);
      toast({
        title: "QR Code Error",
        description: "Failed to generate QR code, but pool code is ready.",
        variant: "destructive"
      });
    }
  };

  // Copy pool code to clipboard
  const copyPoolCode = () => {
    navigator.clipboard.writeText(poolCode);
    toast({
      title: "Copied!",
      description: "Pool code copied to clipboard.",
    });
  };

  // Share pool payment link
  const sharePoolLink = async () => {
    const poolLink = `${window.location.origin}/pool/${poolCode}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Pool Payment',
          text: `Join my pool payment with code: ${poolCode}`,
          url: poolLink
        });
      } catch (error) {
        console.error('Error sharing:', error);
      }
    } else {
      // Fallback: copy link
      navigator.clipboard.writeText(poolLink);
      toast({
        title: "Link Copied!",
        description: "Pool payment link copied to clipboard.",
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Order Processing - {businessName}
            <Badge variant="outline" className="ml-auto">
              Step {currentStep + 1} of {steps.length}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Progress Steps */}
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                  index <= currentStep 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-muted text-muted-foreground"
                }`}>
                  {index < currentStep ? <CheckCircle className="h-4 w-4" /> : index + 1}
                </div>
                <span className={`ml-2 text-sm ${
                  index <= currentStep ? "text-foreground" : "text-muted-foreground"
                }`}>
                  {step.label}
                </span>
                {index < steps.length - 1 && (
                  <ChevronRight className="h-4 w-4 mx-4 text-muted-foreground" />
                )}
              </div>
            ))}
          </div>

          <Separator />

          {/* Step Content */}
          {currentStep === 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Order Items</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {orderItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <h4 className="font-medium">{item.name}</h4>
                      <p className="text-sm text-muted-foreground">
                        ${item.price} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Qty: {item.quantity}</span>
                      <span className="font-medium">
                        ${(parseFloat(item.price) * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  {deliveryFee > 0 && (
                    <div className="flex justify-between">
                      <span>Delivery Fee:</span>
                      <span>${deliveryFee.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="flex items-center gap-1">
                      Transaction Fee 
                      <span className="text-xs text-muted-foreground">
                        ({paymentMethod === 'cash' ? 'In-person' : 'Online'})
                      </span>
                    </span>
                    <span>${transactionFee.toFixed(2)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total:</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-4">
                  <Button
                    variant={orderType === "pickup" ? "default" : "outline"}
                    onClick={() => setOrderType("pickup")}
                    className="h-20 flex flex-col items-center gap-2"
                    data-testid="button-order-type-pickup"
                  >
                    <Clock className="h-5 w-5" />
                    Pickup
                  </Button>
                  <Button
                    variant={orderType === "delivery" ? "default" : "outline"}
                    onClick={() => setOrderType("delivery")}
                    className="h-20 flex flex-col items-center gap-2"
                    data-testid="button-order-type-delivery"
                  >
                    <MapPin className="h-5 w-5" />
                    Delivery
                  </Button>
                </div>

                {/* Delivery Location Options */}
                {orderType === "delivery" && (
                  <Card className="mt-4 border-2 border-primary/20">
                    <CardHeader>
                      <CardTitle className="text-base">Delivery Location</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="manual-address">Manual Address Entry</Label>
                        <Textarea
                          id="manual-address"
                          value={manualDeliveryAddress}
                          onChange={(e) => {
                            setManualDeliveryAddress(e.target.value);
                            setDeliveryLocationType("manual");
                            setClientInfo(prev => ({ ...prev, address: e.target.value }));
                          }}
                          placeholder="Enter your delivery address..."
                          rows={2}
                          data-testid="input-manual-delivery-address"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          variant={deliveryLocationType === "gps" ? "default" : "outline"}
                          onClick={getCurrentLocation}
                          disabled={isLoadingGPS}
                          className="h-16 flex flex-col items-center gap-1"
                          data-testid="button-gps-location"
                        >
                          <MapPin className="h-4 w-4" />
                          <span className="text-xs">
                            {isLoadingGPS ? "Getting..." : "Use GPS"}
                          </span>
                        </Button>

                        <Button
                          variant={deliveryLocationType === "home" ? "default" : "outline"}
                          onClick={useHomeAddress}
                          className="h-16 flex flex-col items-center gap-1"
                          data-testid="button-home-address"
                        >
                          <Home className="h-4 w-4" />
                          <span className="text-xs">Home Address</span>
                        </Button>
                      </div>

                      {gpsLocation && deliveryLocationType === "gps" && (
                        <div className="p-2 bg-primary/10 rounded text-xs">
                          <p className="font-medium">GPS Coordinates:</p>
                          <p>Lat: {gpsLocation.lat.toFixed(6)}, Lng: {gpsLocation.lng.toFixed(6)}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>
          )}

          {currentStep === 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Client Information
                  {clientInfoSource === "auto" && (
                    <Badge variant="secondary" className="ml-2">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Auto-filled
                    </Badge>
                  )}
                  {isClientInfoLocked && (
                    <Badge variant="outline" className="ml-2">
                      <Lock className="h-3 w-3 mr-1" />
                      Locked
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isAutoFillLoading && (
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name *</Label>
                    <Input
                      id="name"
                      value={clientInfo.name}
                      onChange={(e) => handleClientInfoChange("name", e.target.value)}
                      placeholder="Customer full name"
                      disabled={isClientInfoLocked}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number *</Label>
                    <Input
                      id="phone"
                      value={clientInfo.phone}
                      onChange={(e) => handleClientInfoChange("phone", e.target.value)}
                      placeholder="Customer phone number"
                      disabled={isClientInfoLocked}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={clientInfo.email}
                    onChange={(e) => handleClientInfoChange("email", e.target.value)}
                    placeholder="customer@example.com"
                    disabled={isClientInfoLocked}
                  />
                </div>

                {orderType === "delivery" && (
                  <div className="space-y-2">
                    <Label htmlFor="address">Delivery Address *</Label>
                    <Textarea
                      id="address"
                      value={clientInfo.address}
                      onChange={(e) => handleClientInfoChange("address", e.target.value)}
                      placeholder="Full delivery address"
                      rows={3}
                      disabled={isClientInfoLocked}
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="instructions">Special Instructions</Label>
                  <Textarea
                    id="instructions"
                    value={clientInfo.specialInstructions}
                    onChange={(e) => handleClientInfoChange("specialInstructions", e.target.value)}
                    placeholder="Any special requests or instructions..."
                    rows={2}
                  />
                </div>

                {clientInfoSource === "missing" && (
                  <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <span className="text-sm text-yellow-800">
                      Client information could not be auto-filled. Please enter manually.
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {currentStep === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Payment Method</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Payment Method Tiles */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {/* InWallet */}
                  <Card
                    className={`cursor-pointer transition-all hover:shadow-lg ${
                      paymentMethod === "inwallet" ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => setPaymentMethod("inwallet")}
                    data-testid="payment-tile-inwallet"
                  >
                    <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                      <Wallet className="h-8 w-8 text-purple-600" />
                      <p className="font-medium text-sm">InWallet</p>
                      <Badge variant="secondary" className="text-xs">Pay Now</Badge>
                    </CardContent>
                  </Card>

                  {/* Pool Payment */}
                  <Card
                    className={`cursor-pointer transition-all hover:shadow-lg ${
                      paymentMethod === "pool" ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => {
                      setPaymentMethod("pool");
                      if (!poolCode) {
                        generatePoolCode();
                      }
                    }}
                    data-testid="payment-tile-pool"
                  >
                    <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                      <Users className="h-8 w-8 text-blue-600" />
                      <p className="font-medium text-sm">Pool Payment</p>
                      <Badge variant="secondary" className="text-xs">Place Order</Badge>
                    </CardContent>
                  </Card>

                  {/* Credit/Debit Card */}
                  <Card
                    className={`cursor-pointer transition-all hover:shadow-lg ${
                      paymentMethod === "card" ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => setPaymentMethod("card")}
                    data-testid="payment-tile-card"
                  >
                    <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                      <CreditCard className="h-8 w-8 text-green-600" />
                      <p className="font-medium text-sm">Card</p>
                      <Badge variant="secondary" className="text-xs">Pay Now</Badge>
                    </CardContent>
                  </Card>

                  {/* Cash/Tap */}
                  <Card
                    className={`cursor-pointer transition-all hover:shadow-lg ${
                      paymentMethod === "cash" ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => setPaymentMethod("cash")}
                    data-testid="payment-tile-cash"
                  >
                    <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                      <span className="text-3xl">💵</span>
                      <p className="font-medium text-sm">Cash/Tap</p>
                      <Badge variant="secondary" className="text-xs">Place Order</Badge>
                    </CardContent>
                  </Card>

                  {/* QR Code */}
                  <Card
                    className={`cursor-pointer transition-all hover:shadow-lg ${
                      paymentMethod === "qr" ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => setPaymentMethod("qr")}
                    data-testid="payment-tile-qr"
                  >
                    <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                      <QrCode className="h-8 w-8 text-indigo-600" />
                      <p className="font-medium text-sm">QR Code</p>
                      <Badge variant="secondary" className="text-xs">Scan to Pay</Badge>
                    </CardContent>
                  </Card>
                </div>

                {/* Payment Method Details */}
                {paymentMethod === "inwallet" && (
                  <Card className="border-purple-200 bg-purple-50/50">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Wallet className="h-5 w-5 text-purple-600" />
                        InWallet Payment
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Pay securely using your InWallet balance. Instant confirmation.
                      </p>
                      <div className="p-3 bg-white rounded border">
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Available Balance:</span>
                          <span className="font-bold text-lg text-purple-600">$250.00</span>
                        </div>
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-sm">Order Total:</span>
                          <span className="font-bold text-lg">${total.toFixed(2)}</span>
                        </div>
                      </div>
                      <Badge variant="outline" className="w-full justify-center">
                        Sufficient balance available
                      </Badge>
                    </CardContent>
                  </Card>
                )}

                {paymentMethod === "pool" && (
                  <Card className="border-blue-200 bg-blue-50/50">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Users className="h-5 w-5 text-blue-600" />
                        Pool Payment
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-muted-foreground">
                        Share this order with friends. Everyone can add items and split the cost.
                      </p>

                      {poolCode && (
                        <div className="space-y-3">
                          {/* QR Code */}
                          {poolQRCode && (
                            <div className="flex justify-center p-4 bg-white rounded border">
                              <img src={poolQRCode} alt="Pool Payment QR Code" className="w-40 h-40" />
                            </div>
                          )}

                          {/* Pool Code */}
                          <div className="p-3 bg-white rounded border">
                            <Label className="text-xs text-muted-foreground">Pool Code</Label>
                            <div className="flex items-center gap-2 mt-1">
                              <Input
                                value={poolCode}
                                readOnly
                                className="font-mono font-bold text-center text-lg"
                                data-testid="input-pool-code"
                              />
                              <Button size="sm" variant="outline" onClick={copyPoolCode} data-testid="button-copy-pool-code">
                                <Copy className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          {/* Status */}
                          <div className="p-3 bg-white rounded border">
                            <div className="flex justify-between items-center">
                              <span className="text-sm">Status:</span>
                              <Badge variant="outline" className="bg-green-50">Active</Badge>
                            </div>
                            <div className="flex justify-between items-center mt-2">
                              <span className="text-sm">Participants:</span>
                              <span className="font-medium">1/10</span>
                            </div>
                          </div>

                          {/* Share Buttons */}
                          <div className="grid grid-cols-2 gap-2">
                            <Button variant="outline" className="w-full" data-testid="button-invite-friends">
                              <UserPlus className="h-4 w-4 mr-2" />
                              Invite Friends
                            </Button>
                            <Button variant="outline" className="w-full" onClick={sharePoolLink} data-testid="button-share-pool">
                              <Share2 className="h-4 w-4 mr-2" />
                              Share Link
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {paymentMethod === "card" && (
                  <Card className="border-green-200 bg-green-50/50">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <CreditCard className="h-5 w-5 text-green-600" />
                        Credit/Debit Card
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Secure payment via Stripe. You'll be redirected to complete payment.
                      </p>
                      <div className="p-3 bg-white rounded border flex items-center gap-2">
                        <Lock className="h-4 w-4 text-green-600" />
                        <span className="text-sm">256-bit SSL encrypted</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Supports Visa, Mastercard, American Express, and more.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {paymentMethod === "cash" && (
                  <Card className="border-orange-200 bg-orange-50/50">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <span className="text-xl">💵</span>
                        Cash or Tap to Pay
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Pay with cash or contactless tap when you {orderType === "delivery" ? "receive your delivery" : "pick up your order"}.
                      </p>
                      <div className="p-3 bg-white rounded border">
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Total to pay:</span>
                          <span className="font-bold text-lg">${total.toFixed(2)}</span>
                        </div>
                      </div>
                      <Badge variant="outline" className="w-full justify-center">
                        No prepayment required
                      </Badge>
                    </CardContent>
                  </Card>
                )}

                {paymentMethod === "qr" && (
                  <Card className="border-indigo-200 bg-indigo-50/50">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <QrCode className="h-5 w-5 text-indigo-600" />
                        QR Code Payment
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-muted-foreground">
                        Scan the QR code with your banking app to complete payment.
                      </p>
                      <div className="flex flex-col items-center justify-center p-4 bg-white rounded border">
                        <div className="w-40 h-40 bg-white p-2 rounded-lg shadow-sm flex items-center justify-center">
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
                            <rect x="35" y="5" width="5" height="5" fill="black"/>
                            <rect x="45" y="5" width="5" height="5" fill="black"/>
                            <rect x="55" y="5" width="5" height="5" fill="black"/>
                            <rect x="35" y="15" width="5" height="5" fill="black"/>
                            <rect x="50" y="15" width="5" height="5" fill="black"/>
                            <rect x="60" y="15" width="5" height="5" fill="black"/>
                            <rect x="35" y="35" width="30" height="30" fill="black"/>
                            <rect x="40" y="40" width="20" height="20" fill="white"/>
                            <rect x="45" y="45" width="10" height="10" fill="black"/>
                          </svg>
                        </div>
                        <p className="text-lg font-semibold mt-3">${total.toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Payment ID: QR-{Math.random().toString(36).substring(2, 8).toUpperCase()}
                        </p>
                      </div>
                      <p className="text-xs text-center text-muted-foreground">
                        Open your banking app and scan the QR code to complete payment
                      </p>
                    </CardContent>
                  </Card>
                )}

                <Separator />

                {/* Order Summary */}
                <div className="p-4 bg-muted/50 rounded-lg">
                  <h4 className="font-medium mb-2">Order Summary</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Service Type:</span>
                      <span className="capitalize">{orderType}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Customer:</span>
                      <span>{clientInfo.name || "Guest"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment:</span>
                      <span className="capitalize">
                        {paymentMethod === "inwallet" ? "InWallet" : 
                         paymentMethod === "pool" ? "Pool Payment" :
                         paymentMethod === "card" ? "Card" :
                         paymentMethod === "qr" ? "QR Code" : "Cash/Tap"}
                      </span>
                    </div>
                    <Separator className="my-2" />
                    <div className="flex justify-between font-bold">
                      <span>Total Amount:</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Navigation Footer */}
          <div className="flex items-center justify-between pt-4 border-t">
            <Button 
              variant="outline" 
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={currentStep === 0}
            >
              Previous
            </Button>

            <Button 
              onClick={handleNext}
              disabled={createOrderMutation.isPending}
              size="lg"
              className="min-w-[120px] text-lg font-medium"
            >
              {createOrderMutation.isPending ? (
                "Processing..."
              ) : currentStep === steps.length - 1 ? (
                "Complete Order"
              ) : (
                <>
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}