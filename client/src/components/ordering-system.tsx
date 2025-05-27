import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest } from '@/lib/queryClient';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Users, 
  MapPin, 
  Clock, 
  Store,
  Truck,
  UtensilsCrossed,
  Share2,
  AlertTriangle
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  isAvailable: boolean;
  categoryId: number;
  imageId?: number;
  businessId: number;
}

interface CartItem extends MenuItem {
  quantity: number;
  specialInstructions?: string;
}

interface BusinessSettings {
  id: number;
  businessId: number;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  dineInEnabled: boolean;
  deliveryRadius?: number;
  estimatedPickupTime?: number;
  estimatedDeliveryTime?: number;
  minimumOrderAmount?: string;
}

interface OrderingSystemProps {
  businessId: number;
  businessName: string;
}

export function OrderingSystem({ businessId, businessName }: OrderingSystemProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [serviceType, setServiceType] = useState<string>('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [showInviteFriends, setShowInviteFriends] = useState(false);
  const [invitedFriends, setInvitedFriends] = useState<string[]>([]);
  
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch menu items
  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ['/api/menu-items', businessId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/businesses/${businessId}/menu-items`);
      return res.json();
    }
  });

  // Fetch business settings
  const { data: businessSettings, isLoading: settingsLoading } = useQuery({
    queryKey: ['/api/business-settings', businessId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/businesses/${businessId}/settings`);
      return res.json();
    }
  });

  // Calculate cart total
  const cartTotal = cart.reduce((total, item) => {
    return total + (parseFloat(item.price) * item.quantity);
  }, 0);

  // Add item to cart
  const addToCart = (menuItem: MenuItem) => {
    if (!menuItem.isAvailable) {
      toast({
        title: "Item Unavailable",
        description: "This item is currently out of stock",
        variant: "destructive"
      });
      return;
    }

    setCart(prev => {
      const existingItem = prev.find(item => item.id === menuItem.id);
      if (existingItem) {
        return prev.map(item =>
          item.id === menuItem.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...menuItem, quantity: 1 }];
    });

    toast({
      title: "Added to Cart",
      description: `${menuItem.name} added to your order`
    });
  };

  // Remove item from cart
  const removeFromCart = (itemId: number) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  // Update item quantity
  const updateQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    
    setCart(prev =>
      prev.map(item =>
        item.id === itemId
          ? { ...item, quantity: newQuantity }
          : item
      )
    );
  };

  // Generate shareable order link
  const generateShareableLink = () => {
    const orderId = Date.now().toString();
    const shareUrl = `${window.location.origin}/join-order/${orderId}`;
    
    if (navigator.share) {
      navigator.share({
        title: `Join my order at ${businessName}`,
        text: `I'm ordering from ${businessName}. Join my order!`,
        url: shareUrl
      });
    } else {
      navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Link Copied",
        description: "Order invite link copied to clipboard"
      });
    }
  };

  // Submit order mutation
  const submitOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const res = await apiRequest('POST', '/api/orders', orderData);
      return res.json();
    },
    onSuccess: (order) => {
      toast({
        title: "Order Placed Successfully!",
        description: `Your order #${order.id} has been sent to ${businessName}`
      });
      setCart([]);
      setServiceType('');
      setSpecialInstructions('');
      setDeliveryAddress('');
      setInvitedFriends([]);
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
    },
    onError: (error) => {
      toast({
        title: "Order Failed",
        description: "Unable to place your order. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Handle order submission
  const handleSubmitOrder = () => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in to place an order",
        variant: "destructive"
      });
      return;
    }

    if (cart.length === 0) {
      toast({
        title: "Empty Cart",
        description: "Please add items to your cart before ordering",
        variant: "destructive"
      });
      return;
    }

    if (!serviceType) {
      toast({
        title: "Service Type Required",
        description: "Please select pickup, delivery, or dine-in",
        variant: "destructive"
      });
      return;
    }

    // Validate minimum order amount
    if (businessSettings?.minimumOrderAmount) {
      const minAmount = parseFloat(businessSettings.minimumOrderAmount);
      if (cartTotal < minAmount) {
        toast({
          title: "Minimum Order Not Met",
          description: `Minimum order amount is $${minAmount.toFixed(2)}`,
          variant: "destructive"
        });
        return;
      }
    }

    // Validate delivery address if delivery selected
    if (serviceType === 'delivery' && !deliveryAddress.trim()) {
      toast({
        title: "Delivery Address Required",
        description: "Please provide a delivery address",
        variant: "destructive"
      });
      return;
    }

    const orderData = {
      businessId,
      items: cart.map(item => ({
        menuItemId: item.id,
        quantity: item.quantity,
        specialInstructions: item.specialInstructions || null
      })),
      serviceType,
      specialInstructions: specialInstructions || null,
      deliveryAddress: serviceType === 'delivery' ? deliveryAddress : null,
      totalAmount: cartTotal.toFixed(2),
      invitedFriends: invitedFriends.length > 0 ? invitedFriends : null
    };

    submitOrderMutation.mutate(orderData);
  };

  const getServiceTypeIcon = (type: string) => {
    switch (type) {
      case 'pickup': return <Store className="h-4 w-4" />;
      case 'delivery': return <Truck className="h-4 w-4" />;
      case 'dine-in': return <UtensilsCrossed className="h-4 w-4" />;
      default: return null;
    }
  };

  const getEstimatedTime = (type: string) => {
    switch (type) {
      case 'pickup': return businessSettings?.estimatedPickupTime || 15;
      case 'delivery': return businessSettings?.estimatedDeliveryTime || 30;
      case 'dine-in': return 0;
      default: return 0;
    }
  };

  if (menuLoading || settingsLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Menu Items */}
      <div className="grid gap-4">
        <h3 className="text-lg font-semibold">Menu</h3>
        {menuItems.map((item: MenuItem) => (
          <Card key={item.id} className={cn("transition-all", !item.isAvailable && "opacity-60")}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium">{item.name}</h4>
                    {!item.isAvailable && (
                      <Badge variant="secondary" className="text-xs">
                        Out of Stock
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                  <p className="text-lg font-semibold text-primary mt-2">${item.price}</p>
                </div>
                <Button
                  onClick={() => addToCart(item)}
                  disabled={!item.isAvailable}
                  size="sm"
                  className="ml-4"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Cart */}
      {cart.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Your Order ({cart.length} items)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {cart.map((item) => (
              <div key={item.id} className="flex items-center justify-between">
                <div className="flex-1">
                  <h4 className="font-medium">{item.name}</h4>
                  <p className="text-sm text-muted-foreground">${item.price} each</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-8 text-center">{item.quantity}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <span className="w-16 text-right font-medium">
                    ${(parseFloat(item.price) * item.quantity).toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
            
            <Separator />
            
            <div className="flex justify-between items-center text-lg font-semibold">
              <span>Total:</span>
              <span>${cartTotal.toFixed(2)}</span>
            </div>

            {/* Service Type Selection */}
            <div className="space-y-3">
              <h4 className="font-medium">Service Type</h4>
              <Select value={serviceType} onValueChange={setServiceType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select service type" />
                </SelectTrigger>
                <SelectContent>
                  {businessSettings?.pickupEnabled && (
                    <SelectItem value="pickup">
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4" />
                        <span>Pickup</span>
                        <Badge variant="outline">~{getEstimatedTime('pickup')} min</Badge>
                      </div>
                    </SelectItem>
                  )}
                  {businessSettings?.deliveryEnabled && (
                    <SelectItem value="delivery">
                      <div className="flex items-center gap-2">
                        <Truck className="h-4 w-4" />
                        <span>Delivery</span>
                        <Badge variant="outline">~{getEstimatedTime('delivery')} min</Badge>
                      </div>
                    </SelectItem>
                  )}
                  {businessSettings?.dineInEnabled && (
                    <SelectItem value="dine-in">
                      <div className="flex items-center gap-2">
                        <UtensilsCrossed className="h-4 w-4" />
                        <span>Dine In</span>
                      </div>
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Delivery Address */}
            {serviceType === 'delivery' && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Delivery Address</label>
                <Input
                  placeholder="Enter your delivery address"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                />
              </div>
            )}

            {/* Special Instructions */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Special Instructions (Optional)</label>
              <Textarea
                placeholder="Any special requests or notes..."
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                rows={2}
              />
            </div>

            {/* Invite Friends */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Invite Friends to Order</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowInviteFriends(!showInviteFriends)}
                >
                  <Users className="h-4 w-4 mr-1" />
                  Invite
                </Button>
              </div>
              
              {showInviteFriends && (
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    onClick={generateShareableLink}
                    className="w-full"
                  >
                    <Share2 className="h-4 w-4 mr-2" />
                    Share Order Link
                  </Button>
                  {invitedFriends.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {invitedFriends.map((friend, index) => (
                        <Badge key={index} variant="secondary">
                          {friend}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Minimum Order Warning */}
            {businessSettings?.minimumOrderAmount && 
             cartTotal < parseFloat(businessSettings.minimumOrderAmount) && (
              <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <span className="text-sm text-yellow-800">
                  Minimum order: ${businessSettings.minimumOrderAmount} 
                  (${(parseFloat(businessSettings.minimumOrderAmount) - cartTotal).toFixed(2)} more needed)
                </span>
              </div>
            )}

            {/* Submit Order */}
            <Button
              onClick={handleSubmitOrder}
              disabled={submitOrderMutation.isPending || !serviceType}
              className="w-full"
              size="lg"
            >
              {submitOrderMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Placing Order...
                </>
              ) : (
                <>
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  Place Order • ${cartTotal.toFixed(2)}
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default OrderingSystem;