import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PaymentDialog, PaymentItem, PaymentData } from "@/components/payment-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Minus, Trash2, ShoppingBag, MapPin, Clock, Store, Gift } from "lucide-react";

interface MenuItem {
  id: number;
  name: string;
  description?: string;
  price: string | number;
  image?: string;
  category?: string;
  dietary?: string[];
}

interface OrderReviewPopupProps {
  open: boolean;
  onClose: () => void;
  cart: { [key: number]: number };
  menuItems: MenuItem[];
  businessName: string;
  businessAddress?: string;
  businessPhone?: string;
  onUpdateCart: (itemId: number, change: number) => void;
  onOrderComplete?: (orderData: any) => void;
}

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

export function OrderReviewPopup({
  open,
  onClose,
  cart,
  menuItems,
  businessName,
  businessAddress,
  businessPhone,
  onUpdateCart,
  onOrderComplete,
}: OrderReviewPopupProps) {
  const { toast } = useToast();
  
  // State
  const [orderType, setOrderType] = useState<'dine-in' | 'takeout' | 'delivery' | 'gift'>('dine-in');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  
  // Gift order fields
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  
  // Calculate cart items with details
  const cartItems = Object.entries(cart).map(([id, quantity]) => {
    const item = menuItems.find(m => m.id === Number(id));
    if (!item) return null;
    const price = typeof item.price === 'string' ? parseFloat(item.price) : item.price;
    return {
      id: String(id),
      name: item.name,
      price,
      quantity,
    };
  }).filter(Boolean) as PaymentItem[];
  
  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  
  // Validation
  const validateOrder = (): boolean => {
    if (cartItems.length === 0) {
      toast({
        title: "Empty Cart",
        description: "Please add items to your order.",
        variant: "destructive"
      });
      return false;
    }
    
    if (!customerName.trim()) {
      toast({
        title: "Name Required",
        description: "Please enter your name.",
        variant: "destructive"
      });
      return false;
    }
    
    if (orderType === 'dine-in' && !tableNumber.trim()) {
      toast({
        title: "Table Number Required",
        description: "Please enter your table number.",
        variant: "destructive"
      });
      return false;
    }
    
    if (orderType === 'delivery' && !deliveryAddress.trim()) {
      toast({
        title: "Delivery Address Required",
        description: "Please enter a delivery address.",
        variant: "destructive"
      });
      return false;
    }
    
    if (orderType === 'gift') {
      if (!recipientName.trim()) {
        toast({
          title: "Recipient Name Required",
          description: "Please enter the gift recipient's name.",
          variant: "destructive"
        });
        return false;
      }
      if (!recipientPhone.trim()) {
        toast({
          title: "Recipient Phone Required",
          description: "Please enter the gift recipient's phone number.",
          variant: "destructive"
        });
        return false;
      }
    }
    
    return true;
  };
  
  const handleProceedToPayment = () => {
    if (!validateOrder()) return;
    setShowPaymentDialog(true);
  };
  
  const handlePaymentComplete = (paymentData: PaymentData) => {
    const orderData = {
      ...paymentData,
      orderType,
      customerName,
      customerPhone,
      deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
      tableNumber: orderType === 'dine-in' ? tableNumber : undefined,
      orderNotes,
      items: cartItems,
      businessName,
      // Gift order data
      isGift: orderType === 'gift',
      recipientName: orderType === 'gift' ? recipientName : undefined,
      recipientPhone: orderType === 'gift' ? recipientPhone : undefined,
      giftMessage: orderType === 'gift' ? giftMessage : undefined,
    };
    
    toast({
      title: "Order Placed!",
      description: `Your order #${paymentData.transactionId.slice(-8)} has been placed.`,
    });
    
    setShowPaymentDialog(false);
    onOrderComplete?.(orderData);
    onClose();
  };
  
  const handleRemoveItem = (itemId: number) => {
    const quantity = cart[itemId] || 0;
    onUpdateCart(itemId, -quantity);
  };

  return (
    <>
      <Dialog open={open && !showPaymentDialog} onOpenChange={(isOpen) => !isOpen && onClose()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden flex flex-col" data-testid="order-review-popup">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" data-testid="order-review-title">
              <ShoppingBag className="h-5 w-5" />
              Your Order
            </DialogTitle>
            <DialogDescription>
              {businessName} • {totalItems} item{totalItems !== 1 ? 's' : ''}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-6">
              {/* Order Type Selection */}
              <div className="space-y-3">
                <Label className="text-base font-medium">Order Type</Label>
                <RadioGroup value={orderType} onValueChange={(v) => setOrderType(v as typeof orderType)} className="grid grid-cols-4 gap-2">
                  <Label
                    htmlFor="type-dine-in"
                    className={`flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                      orderType === 'dine-in' ? 'border-primary bg-primary/5' : 'border-muted'
                    }`}
                    data-testid="order-type-dine-in"
                  >
                    <Store className="h-4 w-4 mb-1" />
                    <span className="text-xs">Dine-in</span>
                    <RadioGroupItem value="dine-in" id="type-dine-in" className="sr-only" />
                  </Label>
                  <Label
                    htmlFor="type-takeout"
                    className={`flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                      orderType === 'takeout' ? 'border-primary bg-primary/5' : 'border-muted'
                    }`}
                    data-testid="order-type-takeout"
                  >
                    <ShoppingBag className="h-4 w-4 mb-1" />
                    <span className="text-xs">Takeout</span>
                    <RadioGroupItem value="takeout" id="type-takeout" className="sr-only" />
                  </Label>
                  <Label
                    htmlFor="type-delivery"
                    className={`flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                      orderType === 'delivery' ? 'border-primary bg-primary/5' : 'border-muted'
                    }`}
                    data-testid="order-type-delivery"
                  >
                    <MapPin className="h-4 w-4 mb-1" />
                    <span className="text-xs">Delivery</span>
                    <RadioGroupItem value="delivery" id="type-delivery" className="sr-only" />
                  </Label>
                  <Label
                    htmlFor="type-gift"
                    className={`flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                      orderType === 'gift' ? 'border-primary bg-primary/5' : 'border-muted'
                    }`}
                    data-testid="order-type-gift"
                  >
                    <Gift className="h-4 w-4 mb-1" />
                    <span className="text-xs">Send Gift</span>
                    <RadioGroupItem value="gift" id="type-gift" className="sr-only" />
                  </Label>
                </RadioGroup>
                {orderType === 'gift' && (
                  <p className="text-xs text-muted-foreground">Gift orders require payment via inWallet</p>
                )}
              </div>

              {/* Customer Info */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="customer-name">Your Name *</Label>
                    <Input
                      id="customer-name"
                      placeholder="Enter your name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      data-testid="input-customer-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="customer-phone">Phone (optional)</Label>
                    <Input
                      id="customer-phone"
                      placeholder="Phone number"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      data-testid="input-customer-phone"
                    />
                  </div>
                </div>
                
                {orderType === 'dine-in' && (
                  <div className="space-y-2">
                    <Label htmlFor="table-number">Table Number *</Label>
                    <Input
                      id="table-number"
                      placeholder="Enter table number"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      data-testid="input-table-number"
                    />
                  </div>
                )}
                
                {orderType === 'delivery' && (
                  <div className="space-y-2">
                    <Label htmlFor="delivery-address">Delivery Address *</Label>
                    <Textarea
                      id="delivery-address"
                      placeholder="Enter delivery address"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      rows={2}
                      data-testid="input-delivery-address"
                    />
                  </div>
                )}
                
                {orderType === 'gift' && (
                  <div className="space-y-3 p-3 bg-primary/5 rounded-lg border border-primary/20">
                    <div className="flex items-center gap-2 text-primary">
                      <Gift className="h-4 w-4" />
                      <span className="text-sm font-medium">Gift Recipient Details</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="recipient-name">Recipient Name *</Label>
                        <Input
                          id="recipient-name"
                          placeholder="Recipient's name"
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          data-testid="input-recipient-name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="recipient-phone">Recipient Phone *</Label>
                        <Input
                          id="recipient-phone"
                          placeholder="Recipient's phone"
                          value={recipientPhone}
                          onChange={(e) => setRecipientPhone(e.target.value)}
                          data-testid="input-recipient-phone"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="gift-message">Gift Message (optional)</Label>
                      <Textarea
                        id="gift-message"
                        placeholder="Add a personal message..."
                        value={giftMessage}
                        onChange={(e) => setGiftMessage(e.target.value)}
                        rows={2}
                        maxLength={200}
                        data-testid="input-gift-message"
                      />
                      <p className="text-xs text-muted-foreground text-right">{giftMessage.length}/200</p>
                    </div>
                  </div>
                )}
              </div>

              <Separator />

              {/* Cart Items */}
              <div className="space-y-3">
                <Label className="text-base font-medium">Order Items</Label>
                {cartItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Your cart is empty</p>
                ) : (
                  <div className="space-y-2">
                    {cartItems.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg" data-testid={`cart-item-${item.id}`}>
                        <div className="flex-1">
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-sm text-muted-foreground">{formatCurrency(item.price)} each</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onUpdateCart(Number(item.id), -1)}
                            data-testid={`button-decrease-${item.id}`}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <span className="w-8 text-center font-medium">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onUpdateCart(Number(item.id), 1)}
                            data-testid={`button-increase-${item.id}`}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleRemoveItem(Number(item.id))}
                            data-testid={`button-remove-${item.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Order Notes */}
              <div className="space-y-2">
                <Label htmlFor="order-notes">Special Instructions (optional)</Label>
                <Textarea
                  id="order-notes"
                  placeholder="Any special requests or allergies?"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  rows={2}
                  data-testid="input-order-notes"
                />
              </div>
            </div>
          </ScrollArea>

          <Separator className="my-4" />

          {/* Order Summary */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Subtotal ({totalItems} items)</span>
              <span className="font-medium">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between font-bold text-lg">
              <span>Total</span>
              <span data-testid="text-order-total">{formatCurrency(subtotal)}</span>
            </div>
          </div>

          <DialogFooter className="gap-2 mt-4">
            <Button variant="outline" onClick={onClose} data-testid="button-close-order">
              Continue Shopping
            </Button>
            <Button 
              onClick={handleProceedToPayment}
              disabled={cartItems.length === 0}
              className="min-w-[140px]"
              data-testid="button-proceed-payment"
            >
              Proceed to Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <PaymentDialog
        open={showPaymentDialog}
        onClose={() => setShowPaymentDialog(false)}
        onPaymentComplete={handlePaymentComplete}
        items={cartItems}
        subtotal={subtotal}
        businessName={businessName}
        isOnlineOrder={orderType === 'delivery'}
        isGiftOrder={orderType === 'gift'}
      />
    </>
  );
}

export default OrderReviewPopup;
