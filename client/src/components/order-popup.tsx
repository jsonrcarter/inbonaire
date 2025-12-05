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
  AlertCircle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { calculateInPersonFee, calculateOnlineFee, PRICING } from "@shared/pricing";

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
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash" | "pool">("card");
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
  const tax = subtotal * PRICING.TAX_RATES.SERVICES; // 6% tax for restaurant services (Bonaire rate)
  
  // Calculate transaction fee based on payment method
  // Cash = in-person (2.9%), Card = online (2.9% + $0.30)
  const baseAmountForFee = subtotal + deliveryFee;
  const transactionFee = paymentMethod === "cash" 
    ? calculateInPersonFee(baseAmountForFee)
    : calculateOnlineFee(baseAmountForFee);
  
  const total = subtotal + deliveryFee + tax + transactionFee;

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

  const processPayment = async () => {
    if (paymentMethod === "card") {
      toast({
        title: "Processing Payment",
        description: "Redirecting to secure payment...",
      });
    } else if (paymentMethod === "pool") {
      toast({
        title: "Pool Order Submitted",
        description: `Share code ${poolCode} with friends. Each person pays their share when joining.`,
      });
    } else {
      toast({
        title: "Order Confirmed",
        description: "Your order has been placed. Pay with cash on pickup/delivery.",
      });
    }
    onClose();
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
                      <span>Tax (6%):</span>
                      <span>${tax.toFixed(2)}</span>
                    </div>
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
              <Card>
                <CardHeader>
                  <CardTitle>Payment Method</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <Button
                      variant={paymentMethod === "card" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("card")}
                      className="h-20 flex flex-col items-center gap-2"
                      data-testid="button-payment-card"
                    >
                      <CreditCard className="h-5 w-5" />
                      <span>Credit/Debit Card</span>
                      <span className="text-xs">Secure payment</span>
                    </Button>
                    <Button
                      variant={paymentMethod === "cash" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("cash")}
                      className="h-20 flex flex-col items-center gap-2"
                      data-testid="button-payment-cash"
                    >
                      <span className="text-2xl">💵</span>
                      <span>Cash</span>
                      <span className="text-xs">Pay on {orderType}</span>
                    </Button>
                    <Button
                      variant={paymentMethod === "pool" ? "default" : "outline"}
                      onClick={() => {
                        setPaymentMethod("pool");
                        if (!isPoolOrder) {
                          generatePoolCode();
                        }
                      }}
                      className="h-20 flex flex-col items-center gap-2"
                      data-testid="button-payment-pool"
                    >
                      <Users className="h-5 w-5" />
                      <span>Pool Payment</span>
                      <span className="text-xs">Split with friends</span>
                    </Button>
                  </div>

                  {paymentMethod === "card" && (
                    <div className="p-4 border rounded-lg bg-muted">
                      <p className="text-sm text-muted-foreground">
                        You will be redirected to a secure payment page to complete your order.
                      </p>
                    </div>
                  )}

                  {paymentMethod === "pool" && isPoolOrder && (
                    <div className="space-y-4 p-4 border-2 border-green-200 bg-green-50 rounded-lg">
                      <div className="flex items-start gap-3">
                        <AlertCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                        <div className="space-y-2">
                          <h4 className="font-semibold text-green-900">Pool Payment Active</h4>
                          <p className="text-sm text-green-800">
                            Pool Order Code: <span className="font-bold text-base">{poolCode}</span>
                          </p>
                          <p className="text-sm text-green-700">
                            Share this code with friends to add items to your order and split the cost.
                          </p>
                          <div className="mt-3 pt-3 border-t border-green-200">
                            <p className="text-xs text-green-600 font-medium">
                              ✓ {inviteEmails.length} friend{inviteEmails.length !== 1 ? 's' : ''} invited
                            </p>
                            <p className="text-xs text-green-600">
                              Total cost will be split among all participants
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span>${subtotal.toFixed(2)}</span>
                    </div>
                    {orderType === "delivery" && (
                      <div className="flex justify-between text-sm">
                        <span>Delivery Fee:</span>
                        <span>${deliveryFee.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span>Tax (6%):</span>
                      <span>${tax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Transaction Fee ({paymentMethod === "cash" ? "In-Person" : "Online"}):</span>
                      <span>${transactionFee.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-lg font-bold">
                      <span>Total Amount:</span>
                      <span>${total.toFixed(2)}</span>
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
                    disabled={!customerInfo.name || !customerInfo.phone || (orderType === "delivery" && !customerInfo.address)}
                  >
                    {paymentMethod === "card" ? "Pay Now" : "Place Order"}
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