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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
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
  AlertCircle,
  Wallet,
  QrCode,
  Loader2,
  Check,
  Fingerprint,
  Receipt,
  Printer
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { calculateInPersonFee, calculateOnlineFee } from "@shared/pricing";

interface OrderItem {
  id: number;
  name: string;
  price: string;
  quantity: number;
  specialInstructions?: string;
}

interface OrderPopupProps {
  isOpen: boolean;
  onClose: () => void;
  cart: { [key: number]: number };
  menuItems: any[];
  businessName: string;
  businessAddress: string;
  businessPhone: string;
}

export function OrderPopup({ 
  isOpen, 
  onClose, 
  cart, 
  menuItems, 
  businessName, 
  businessAddress, 
  businessPhone 
}: OrderPopupProps) {
  const { user } = useAuth();
  const [orderType, setOrderType] = useState<"pickup" | "delivery">("pickup");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash" | "qr" | "wallet" | "pool">("card");
  const [isPoolOrder, setIsPoolOrder] = useState(false);
  const [poolCode, setPoolCode] = useState("");
  const [customerInfo, setCustomerInfo] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    specialInstructions: ""
  });
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);
  const [newInviteEmail, setNewInviteEmail] = useState("");
  const { toast } = useToast();
  
  // New states for enhanced payment features
  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTipAmount, setCustomTipAmount] = useState<string>("");
  const [cashAmount, setCashAmount] = useState<string>("");
  const [receiptType, setReceiptType] = useState<"email" | "print" | "none">("email");
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  
  // Wallet states
  const [walletBalance] = useState(150.00);
  const [isBiometricVerified, setIsBiometricVerified] = useState(false);
  const [showBiometricPrompt, setShowBiometricPrompt] = useState(false);
  
  // QR Code state
  const [qrCodeData, setQrCodeData] = useState("");
  
  // Auto-fill customer info from logged-in user
  useEffect(() => {
    if (isOpen && user) {
      setCustomerInfo(prev => ({
        ...prev,
        name: prev.name || user.username || "",
        email: prev.email || user.email || "",
        phone: prev.phone || user.phone || "",
      }));
    }
  }, [isOpen, user]);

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

  const deliveryFee = orderType === "delivery" ? 3.50 : 0;
  // Tax removed from order summaries per business requirement
  
  // Calculate tip amount (with NaN guard)
  const parsedCustomTip = customTipAmount ? parseFloat(customTipAmount) : 0;
  const tipAmount = tipPercentage 
    ? (subtotal * (tipPercentage / 100)) 
    : (isNaN(parsedCustomTip) ? 0 : parsedCustomTip);
  
  // Calculate transaction fee based on payment method
  // Cash = in-person, all others = online rate
  const baseAmountForFee = subtotal + deliveryFee;
  const isInPersonPayment = paymentMethod === "cash";
  const transactionFee = isInPersonPayment 
    ? calculateInPersonFee(baseAmountForFee)
    : calculateOnlineFee(baseAmountForFee);
  
  const total = subtotal + deliveryFee + transactionFee + tipAmount;
  
  // Calculate change for cash payments (with NaN guard)
  const parsedCashAmount = cashAmount ? parseFloat(cashAmount) : 0;
  const change = paymentMethod === "cash" && !isNaN(parsedCashAmount)
    ? Math.max(0, parsedCashAmount - total) 
    : 0;
  
  // Format currency helper
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const generatePoolCode = () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setPoolCode(code);
    setIsPoolOrder(true);
    toast({
      title: "Pool Order Created",
      description: `Share code ${code} with friends to join your order`,
    });
  };

  const joinPoolOrder = () => {
    if (poolCode.length === 6) {
      setIsPoolOrder(true);
      toast({
        title: "Joined Pool Order",
        description: `Successfully joined order with code ${poolCode}`,
      });
    }
  };

  const addInviteEmail = () => {
    if (newInviteEmail && !inviteEmails.includes(newInviteEmail)) {
      setInviteEmails([...inviteEmails, newInviteEmail]);
      setNewInviteEmail("");
    }
  };

  const removeInviteEmail = (email: string) => {
    setInviteEmails(inviteEmails.filter(e => e !== email));
  };

  const copyPoolCode = () => {
    navigator.clipboard.writeText(poolCode);
    toast({
      title: "Code Copied",
      description: "Pool order code copied to clipboard",
    });
  };

  // Handle wallet biometric verification
  const handleWalletPayment = () => {
    if (walletBalance < total) {
      toast({
        title: "Insufficient Balance",
        description: "Your wallet balance is too low. Please add funds or choose another payment method.",
        variant: "destructive"
      });
      return;
    }
    
    setShowBiometricPrompt(true);
    
    // Simulate biometric verification
    setTimeout(() => {
      setIsBiometricVerified(true);
      setShowBiometricPrompt(false);
      
      toast({
        title: "Biometric Verified",
        description: "Payment authorized via biometric verification.",
      });
      
      // Process the payment
      processPaymentWithMethod("wallet");
    }, 2000);
  };
  
  // Generate QR code for payment
  const generatePaymentQR = async () => {
    const paymentData = {
      orderId: Math.random().toString(36).substring(2, 10).toUpperCase(),
      amount: total,
      business: businessName
    };
    setQrCodeData(JSON.stringify(paymentData));
  };
  
  const processPaymentWithMethod = async (method: string) => {
    setIsProcessing(true);
    setProcessingProgress(0);
    
    // Simulate processing progress
    const interval = setInterval(() => {
      setProcessingProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 20;
      });
    }, 300);
    
    // Simulate payment processing
    setTimeout(() => {
      clearInterval(interval);
      setProcessingProgress(100);
      setIsProcessing(false);
      
      let receiptMessage = "";
      if (receiptType === "email") {
        receiptMessage = `Receipt sent to ${customerInfo.email}`;
      } else if (receiptType === "print") {
        receiptMessage = "Receipt sent to printer";
      }
      
      toast({
        title: "Payment Successful",
        description: `Order confirmed via ${method}. ${receiptMessage}`,
      });
      
      onClose();
    }, 1800);
  };

  const processPayment = async () => {
    // Validate required fields
    if (!customerInfo.name || !customerInfo.phone) {
      toast({
        title: "Missing Information",
        description: "Please provide your name and phone number.",
        variant: "destructive"
      });
      return;
    }
    
    if (orderType === "delivery" && !customerInfo.address) {
      toast({
        title: "Missing Address",
        description: "Please provide a delivery address.",
        variant: "destructive"
      });
      return;
    }
    
    // Validate receipt email if email receipt selected
    if (receiptType === "email" && !customerInfo.email) {
      toast({
        title: "Email Required",
        description: "Please provide an email address for the receipt.",
        variant: "destructive"
      });
      return;
    }
    
    // Validate cash amount
    if (paymentMethod === "cash") {
      const parsedAmount = cashAmount ? parseFloat(cashAmount) : 0;
      if (isNaN(parsedAmount) || parsedAmount < total) {
        toast({
          title: "Insufficient Cash",
          description: "Please enter a valid amount that covers the total.",
          variant: "destructive"
        });
        return;
      }
    }
    
    // Handle different payment methods
    if (paymentMethod === "wallet") {
      handleWalletPayment();
      return;
    }
    
    if (paymentMethod === "qr") {
      processPaymentWithMethod("QR Code");
      return;
    }
    
    if (paymentMethod === "pool") {
      toast({
        title: "Pool Order Submitted",
        description: `Share code ${poolCode} with friends. Each person pays their share when joining.`,
      });
      processPaymentWithMethod("Pool");
      return;
    }
    
    // Card or cash payment
    processPaymentWithMethod(paymentMethod === "card" ? "Credit Card" : "Cash");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Your Order - {businessName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <Tabs defaultValue="order" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="order">Order Details</TabsTrigger>
              <TabsTrigger value="pool">Pool/Share</TabsTrigger>
              <TabsTrigger value="info">Your Info</TabsTrigger>
              <TabsTrigger value="payment">Payment</TabsTrigger>
            </TabsList>

            <TabsContent value="order" className="space-y-4">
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
                    {orderType === "delivery" && (
                      <div className="flex justify-between">
                        <span>Delivery Fee:</span>
                        <span>${deliveryFee.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Transaction Fee ({paymentMethod === "cash" ? "In-Person" : "Online"}):</span>
                      <span>${transactionFee.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-lg font-bold">
                      <span>Total:</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Order Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <Button
                      variant={orderType === "pickup" ? "default" : "outline"}
                      onClick={() => setOrderType("pickup")}
                      className="h-20 flex flex-col items-center gap-2"
                    >
                      <MapPin className="h-5 w-5" />
                      <span>Pickup</span>
                      <span className="text-xs">15-20 mins</span>
                    </Button>
                    <Button
                      variant={orderType === "delivery" ? "default" : "outline"}
                      onClick={() => setOrderType("delivery")}
                      className="h-20 flex flex-col items-center gap-2"
                    >
                      <Clock className="h-5 w-5" />
                      <span>Delivery</span>
                      <span className="text-xs">30-45 mins</span>
                    </Button>
                  </div>
                  
                  <div className="mt-4 p-3 bg-muted rounded-lg">
                    <p className="text-sm font-medium">{businessName}</p>
                    <p className="text-sm text-muted-foreground">{businessAddress}</p>
                    <p className="text-sm text-muted-foreground">{businessPhone}</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="pool" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Pool Order</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!isPoolOrder ? (
                    <div className="space-y-4">
                      <div className="text-center">
                        <p className="text-muted-foreground mb-4">
                          Create a pool order to let friends add their items and split the cost
                        </p>
                        <Button onClick={generatePoolCode} className="w-full">
                          <Users className="h-4 w-4 mr-2" />
                          Create Pool Order
                        </Button>
                      </div>
                      
                      <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                          <span className="w-full border-t" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                          <span className="bg-background px-2 text-muted-foreground">Or</span>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="join-code">Join Existing Pool Order</Label>
                        <div className="flex gap-2">
                          <Input
                            id="join-code"
                            placeholder="Enter 6-digit code"
                            value={poolCode}
                            onChange={(e) => setPoolCode(e.target.value.toUpperCase())}
                            maxLength={6}
                          />
                          <Button onClick={joinPoolOrder} disabled={poolCode.length !== 6}>
                            Join
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-medium text-green-800">Pool Order Active</h4>
                            <p className="text-sm text-green-600">Code: {poolCode}</p>
                          </div>
                          <Button variant="outline" size="sm" onClick={copyPoolCode}>
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Invite Friends by Email</Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="friend@example.com"
                            value={newInviteEmail}
                            onChange={(e) => setNewInviteEmail(e.target.value)}
                          />
                          <Button onClick={addInviteEmail}>
                            <UserPlus className="h-4 w-4" />
                          </Button>
                        </div>
                        
                        {inviteEmails.length > 0 && (
                          <div className="space-y-2">
                            <Label>Invited:</Label>
                            {inviteEmails.map((email, index) => (
                              <div key={index} className="flex items-center justify-between p-2 bg-muted rounded">
                                <span className="text-sm">{email}</span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeInviteEmail(email)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <Button className="w-full">
                        <Share2 className="h-4 w-4 mr-2" />
                        Send Invitations
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="info" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Contact Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name *</Label>
                      <Input
                        id="name"
                        value={customerInfo.name}
                        onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                        placeholder="Your full name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number *</Label>
                      <Input
                        id="phone"
                        value={customerInfo.phone}
                        onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                        placeholder="Your phone number"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      value={customerInfo.email}
                      onChange={(e) => setCustomerInfo({...customerInfo, email: e.target.value})}
                      placeholder="your.email@example.com"
                    />
                  </div>

                  {orderType === "delivery" && (
                    <div className="space-y-2">
                      <Label htmlFor="address">Delivery Address *</Label>
                      <Textarea
                        id="address"
                        value={customerInfo.address}
                        onChange={(e) => setCustomerInfo({...customerInfo, address: e.target.value})}
                        placeholder="Your full delivery address"
                        rows={3}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="instructions">Special Instructions</Label>
                    <Textarea
                      id="instructions"
                      value={customerInfo.specialInstructions}
                      onChange={(e) => setCustomerInfo({...customerInfo, specialInstructions: e.target.value})}
                      placeholder="Any special requests or instructions..."
                      rows={2}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="payment" className="space-y-4">
              {/* Processing Overlay */}
              {isProcessing && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                  <Card className="w-80">
                    <CardContent className="pt-6 text-center space-y-4">
                      <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
                      <h3 className="font-semibold text-lg">Processing Payment</h3>
                      <Progress value={processingProgress} className="w-full" />
                      <p className="text-sm text-muted-foreground">Please wait...</p>
                    </CardContent>
                  </Card>
                </div>
              )}
              
              {/* Biometric Verification Overlay */}
              {showBiometricPrompt && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                  <Card className="w-80">
                    <CardContent className="pt-6 text-center space-y-4">
                      <Fingerprint className="h-16 w-16 mx-auto text-primary animate-pulse" />
                      <h3 className="font-semibold text-lg">Biometric Verification</h3>
                      <p className="text-sm text-muted-foreground">
                        Please verify your identity to complete the payment
                      </p>
                    </CardContent>
                  </Card>
                </div>
              )}
              
              <Card>
                <CardHeader>
                  <CardTitle>Payment Method</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Payment Methods Grid - 5 options */}
                  <div className="grid grid-cols-5 gap-2">
                    <Button
                      variant={paymentMethod === "card" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("card")}
                      className="h-20 flex flex-col items-center gap-1 p-2"
                      data-testid="button-payment-card"
                    >
                      <CreditCard className="h-5 w-5" />
                      <span className="text-xs">Card</span>
                    </Button>
                    <Button
                      variant={paymentMethod === "cash" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("cash")}
                      className="h-20 flex flex-col items-center gap-1 p-2"
                      data-testid="button-payment-cash"
                    >
                      <span className="text-lg">💵</span>
                      <span className="text-xs">Cash</span>
                    </Button>
                    <Button
                      variant={paymentMethod === "qr" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("qr")}
                      className="h-20 flex flex-col items-center gap-1 p-2"
                      data-testid="button-payment-qr"
                    >
                      <QrCode className="h-5 w-5" />
                      <span className="text-xs">QR Code</span>
                    </Button>
                    <Button
                      variant={paymentMethod === "wallet" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("wallet")}
                      className="h-20 flex flex-col items-center gap-1 p-2"
                      data-testid="button-payment-wallet"
                    >
                      <Wallet className="h-5 w-5" />
                      <span className="text-xs">inWallet</span>
                    </Button>
                    <Button
                      variant={paymentMethod === "pool" ? "default" : "outline"}
                      onClick={() => {
                        setPaymentMethod("pool");
                        if (!isPoolOrder) {
                          generatePoolCode();
                        }
                      }}
                      className="h-20 flex flex-col items-center gap-1 p-2"
                      data-testid="button-payment-pool"
                    >
                      <Users className="h-5 w-5" />
                      <span className="text-xs">Pool</span>
                    </Button>
                  </div>

                  {/* Payment Method Specific UI */}
                  {paymentMethod === "card" && (
                    <div className="p-4 border rounded-lg bg-muted">
                      <p className="text-sm text-muted-foreground">
                        You will be redirected to a secure payment page to complete your order.
                      </p>
                    </div>
                  )}
                  
                  {paymentMethod === "cash" && (
                    <div className="p-4 border rounded-lg space-y-3">
                      <Label htmlFor="cashAmount">Cash Amount</Label>
                      <Input
                        id="cashAmount"
                        type="number"
                        placeholder="Enter cash amount"
                        value={cashAmount}
                        onChange={(e) => setCashAmount(e.target.value)}
                        data-testid="input-cash-amount"
                      />
                      {cashAmount && parseFloat(cashAmount) >= total && (
                        <div className="flex justify-between text-sm p-2 bg-green-50 dark:bg-green-900/20 rounded">
                          <span className="font-medium text-green-700 dark:text-green-400">Change:</span>
                          <span className="font-bold text-green-700 dark:text-green-400">{formatCurrency(change)}</span>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {paymentMethod === "qr" && (
                    <div className="space-y-4">
                      <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900">
                        <div className="w-48 h-48 bg-white p-2 rounded-lg shadow-sm flex items-center justify-center">
                          <div className="w-full h-full relative">
                            {/* QR Code Pattern */}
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
                              <rect x="5" y="35" width="5" height="5" fill="black"/>
                              <rect x="15" y="40" width="5" height="5" fill="black"/>
                              <rect x="5" y="50" width="5" height="5" fill="black"/>
                              <rect x="20" y="55" width="5" height="5" fill="black"/>
                              <rect x="70" y="35" width="5" height="5" fill="black"/>
                              <rect x="80" y="40" width="5" height="5" fill="black"/>
                              <rect x="90" y="45" width="5" height="5" fill="black"/>
                            </svg>
                          </div>
                        </div>
                        <p className="text-lg font-semibold mt-4 text-gray-900">{formatCurrency(total)}</p>
                        <p className="text-xs text-gray-400 mt-2">Payment ID: QR-{poolCode || Math.random().toString(36).substring(2, 8).toUpperCase()}</p>
                      </div>
                      <div className="text-center text-sm text-gray-500">
                        <p>Open your banking app and scan the QR code to complete payment</p>
                      </div>
                    </div>
                  )}
                  
                  {paymentMethod === "wallet" && (
                    <div className="p-4 border rounded-lg space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">inWallet Balance:</span>
                        <Badge variant={walletBalance >= total ? "default" : "destructive"}>
                          {formatCurrency(walletBalance)}
                        </Badge>
                      </div>
                      {walletBalance < total && (
                        <p className="text-xs text-red-500">
                          Insufficient balance. Please add funds or choose another method.
                        </p>
                      )}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Fingerprint className="h-4 w-4" />
                        <span>Biometric verification required</span>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "pool" && isPoolOrder && (
                    <div className="space-y-4 p-4 border-2 border-green-200 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <div className="flex items-start gap-3">
                        <AlertCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                        <div className="space-y-2">
                          <h4 className="font-semibold text-green-900 dark:text-green-400">Pool Payment Active</h4>
                          <p className="text-sm text-green-800 dark:text-green-300">
                            Pool Order Code: <span className="font-bold text-base">{poolCode}</span>
                          </p>
                          <p className="text-sm text-green-700 dark:text-green-400">
                            Share this code with friends to add items to your order and split the cost.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <Separator />

                  {/* Tip Selection */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Add a Tip</Label>
                    <div className="grid grid-cols-4 gap-2">
                      {[15, 18, 20, 25].map((percent) => (
                        <Button
                          key={percent}
                          variant={tipPercentage === percent ? "default" : "outline"}
                          size="sm"
                          onClick={() => {
                            setTipPercentage(tipPercentage === percent ? null : percent);
                            setCustomTipAmount("");
                          }}
                          data-testid={`button-tip-${percent}`}
                        >
                          {percent}%
                        </Button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="Custom tip amount"
                        value={customTipAmount}
                        onChange={(e) => {
                          setCustomTipAmount(e.target.value);
                          setTipPercentage(null);
                        }}
                        className="flex-1"
                        data-testid="input-custom-tip"
                      />
                      <span className="text-sm text-muted-foreground">USD</span>
                    </div>
                  </div>

                  <Separator />

                  {/* Receipt Options */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Receipt</Label>
                    <div className="flex gap-2">
                      <Button
                        variant={receiptType === "email" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setReceiptType("email")}
                        className="flex-1"
                        data-testid="button-receipt-email"
                      >
                        <Mail className="h-4 w-4 mr-2" />
                        Email
                      </Button>
                      <Button
                        variant={receiptType === "print" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setReceiptType("print")}
                        className="flex-1"
                        data-testid="button-receipt-print"
                      >
                        <Printer className="h-4 w-4 mr-2" />
                        Print
                      </Button>
                      <Button
                        variant={receiptType === "none" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setReceiptType("none")}
                        className="flex-1"
                        data-testid="button-receipt-none"
                      >
                        None
                      </Button>
                    </div>
                  </div>

                  <Separator />

                  {/* Order Summary */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    {orderType === "delivery" && (
                      <div className="flex justify-between text-sm">
                        <span>Delivery Fee:</span>
                        <span>{formatCurrency(deliveryFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span>Transaction Fee ({isInPersonPayment ? "In-Person" : "Online"}):</span>
                      <span>{formatCurrency(transactionFee)}</span>
                    </div>
                    {tipAmount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>Tip {tipPercentage ? `(${tipPercentage}%)` : ""}:</span>
                        <span>{formatCurrency(tipAmount)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between text-lg font-bold">
                      <span>Total Amount:</span>
                      <span>{formatCurrency(total)}</span>
                    </div>
                    {isPoolOrder && (
                      <p className="text-sm text-muted-foreground">
                        Amount may change as others add to the pool order
                      </p>
                    )}
                  </div>

                  <Button 
                    onClick={processPayment} 
                    className="w-full h-12"
                    disabled={isProcessing || showBiometricPrompt}
                    data-testid="button-place-order"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : paymentMethod === "wallet" ? (
                      <>
                        <Fingerprint className="h-4 w-4 mr-2" />
                        Pay {formatCurrency(total)} with inWallet
                      </>
                    ) : paymentMethod === "qr" ? (
                      "Verify QR Payment"
                    ) : (
                      `Pay ${formatCurrency(total)}`
                    )}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}