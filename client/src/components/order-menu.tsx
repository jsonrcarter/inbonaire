import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest } from '@/lib/queryClient';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Clock, 
  MapPin, 
  Store, 
  Truck, 
  UtensilsCrossed,
  Users,
  Share2,
  CheckCircle,
  AlertTriangle,
  Star
} from 'lucide-react';
import { EnhancedOrderPopup } from '@/components/enhanced-order-popup';
import { cn } from '@/lib/utils';

interface OrderMenuProps {
  businessId: number;
  businessName: string;
}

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
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  dineInEnabled: boolean;
  deliveryRadius?: number;
  estimatedPickupTime?: number;
  estimatedDeliveryTime?: number;
  minimumOrderAmount?: string;
  acceptingOrders: boolean;
}

export function OrderMenu({ businessId, businessName }: OrderMenuProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [serviceType, setServiceType] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [showGroupOrder, setShowGroupOrder] = useState(false);
  const [showEnhancedOrderPopup, setShowEnhancedOrderPopup] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Real-time business settings
  const { data: businessSettings, isLoading: settingsLoading } = useQuery({
    queryKey: ['/api/business-settings', businessId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/businesses/${businessId}/order-settings`);
      return res.json();
    },
    refetchInterval: 30000 // Refresh every 30 seconds for real-time updates
  });

  // Menu items
  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ['/api/menu-items', businessId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/businesses/${businessId}/menu-items`);
      return res.json();
    }
  });

  // WebSocket for real-time updates
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'BUSINESS_SETTINGS_UPDATED' && data.businessId === businessId) {
        queryClient.invalidateQueries({ queryKey: ['/api/business-settings', businessId] });
        
        // Show notification if service becomes unavailable
        if (!data.settings.acceptingOrders) {
          toast({
            title: "Orders Temporarily Unavailable",
            description: `${businessName} is not currently accepting orders`,
            variant: "destructive"
          });
        }
      }
    };

    return () => socket.close();
  }, [businessId, businessName, queryClient, toast]);

  // Calculate totals
  const subtotal = cart.reduce((total, item) => total + (parseFloat(item.price) * item.quantity), 0);
  const deliveryFee = serviceType === 'delivery' ? 2.50 : 0;
  const total = subtotal + deliveryFee;

  // Add to cart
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

  // Update quantity
  const updateQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      setCart(prev => prev.filter(item => item.id !== itemId));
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

  // Submit order mutation
  const submitOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const res = await apiRequest('POST', '/api/orders', orderData);
      return res.json();
    },
    onSuccess: (order) => {
      toast({
        title: "Order Placed Successfully!",
        description: `Your order #${order.orderNumber} has been sent to ${businessName}`,
        duration: 5000
      });
      setCart([]);
      setServiceType('');
      setDeliveryAddress('');
      setSpecialInstructions('');
    },
    onError: (error: any) => {
      toast({
        title: "Order Failed",
        description: error.message || "Unable to place your order. Please try again.",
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

    if (serviceType === 'delivery' && !deliveryAddress.trim()) {
      toast({
        title: "Delivery Address Required",
        description: "Please provide a delivery address",
        variant: "destructive"
      });
      return;
    }

    // Open the enhanced order popup instead of submitting directly
    setShowEnhancedOrderPopup(true);
  };

  // Handle order completion from enhanced popup
  const handleOrderComplete = (order: any) => {
    toast({
      title: "Order Placed Successfully!",
      description: `Your order #${order.orderNumber} has been sent to ${businessName}`,
      duration: 5000
    });
    setCart([]);
    setServiceType('');
    setDeliveryAddress('');
    setSpecialInstructions('');
    setShowEnhancedOrderPopup(false);
  };

  // Generate shareable group order link
  const generateGroupOrderLink = () => {
    const groupToken = `GROUP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const shareUrl = `${window.location.origin}/join-order/${groupToken}`;
    
    if (navigator.share) {
      navigator.share({
        title: `Join my group order at ${businessName}`,
        text: `I'm starting a group order! Join me and add your items.`,
        url: shareUrl
      });
    } else {
      navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Group Order Link Copied",
        description: "Share this link with friends to let them add to your order"
      });
    }
  };

  const getServiceIcon = (type: string) => {
    switch (type) {
      case 'pickup': return <Store className="h-4 w-4" />;
      case 'delivery': return <Truck className="h-4 w-4" />;
      case 'dine-in': return <UtensilsCrossed className="h-4 w-4" />;
      default: return null;
    }
  };

  if (menuLoading || settingsLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Check if business is accepting orders
  if (!businessSettings?.acceptingOrders) {
    return (
      <Card className="max-w-md mx-auto">
        <CardContent className="text-center py-8">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Orders Currently Unavailable</h3>
          <p className="text-muted-foreground">
            {businessName} is not accepting orders at this time. Please check back later.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Business Status */}
      <Card className="bg-green-50 border-green-200">
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <span className="font-medium text-green-800">
              {businessName} is accepting orders
            </span>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="menu" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="menu">Menu</TabsTrigger>
          <TabsTrigger value="cart" className="relative">
            Cart
            {cart.length > 0 && (
              <Badge variant="destructive" className="ml-2 h-5 w-5 p-0 text-xs">
                {cart.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="menu" className="space-y-4">
          <div className="grid gap-4">
            {menuItems.map((item: MenuItem) => (
              <Card key={item.id} className={cn(
                "transition-all hover:shadow-md",
                !item.isAvailable && "opacity-60"
              )}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">{item.name}</h4>
                        {!item.isAvailable && (
                          <Badge variant="secondary" className="text-xs">
                            Out of Stock
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {item.description}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-semibold text-primary">
                          ${item.price}
                        </span>
                        <div className="flex items-center gap-1">
                          <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                          <span className="text-xs text-muted-foreground">4.5</span>
                        </div>
                      </div>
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
        </TabsContent>

        <TabsContent value="cart" className="space-y-4">
          {cart.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">Your cart is empty</h3>
                <p className="text-muted-foreground">
                  Add items from the menu to get started
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Cart Items */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" />
                    Your Order ({cart.length} items)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2">
                      <div className="flex-1">
                        <h4 className="font-medium">{item.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          ${item.price} each
                        </p>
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
                </CardContent>
              </Card>

              {/* Service Type Selection */}
              <Card>
                <CardHeader>
                  <CardTitle>Service Type</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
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
                            <Badge variant="outline">
                              ~{businessSettings.estimatedPickupTime || 15} min
                            </Badge>
                          </div>
                        </SelectItem>
                      )}
                      {businessSettings?.deliveryEnabled && (
                        <SelectItem value="delivery">
                          <div className="flex items-center gap-2">
                            <Truck className="h-4 w-4" />
                            <span>Delivery</span>
                            <Badge variant="outline">
                              ~{businessSettings.estimatedDeliveryTime || 30} min
                            </Badge>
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
                </CardContent>
              </Card>

              {/* Special Instructions */}
              <Card>
                <CardHeader>
                  <CardTitle>Special Instructions</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Any special requests or dietary requirements..."
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    rows={3}
                  />
                </CardContent>
              </Card>

              {/* Group Order Options */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Invite Friends
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    onClick={generateGroupOrderLink}
                    className="w-full"
                  >
                    <Share2 className="h-4 w-4 mr-2" />
                    Create Group Order Link
                  </Button>
                  <p className="text-xs text-muted-foreground mt-2">
                    Share a link so friends can add their items to your order
                  </p>
                </CardContent>
              </Card>

              {/* Order Summary */}
              <Card>
                <CardContent className="p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Subtotal:</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  {serviceType === 'delivery' && (
                    <div className="flex justify-between text-sm">
                      <span>Delivery Fee:</span>
                      <span>${deliveryFee.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-semibold pt-2 border-t">
                    <span>Total:</span>
                    <span>${total.toFixed(2)}</span>
                  </div>

                  {businessSettings?.minimumOrderAmount && 
                   total < parseFloat(businessSettings.minimumOrderAmount) && (
                    <div className="text-sm text-yellow-600 bg-yellow-50 p-2 rounded">
                      Minimum order: ${businessSettings.minimumOrderAmount}
                      (${(parseFloat(businessSettings.minimumOrderAmount) - total).toFixed(2)} more needed)
                    </div>
                  )}

                  <Button
                    onClick={handleSubmitOrder}
                    disabled={submitOrderMutation.isPending || !serviceType}
                    className="w-full mt-4"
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
                        Place Order • ${total.toFixed(2)}
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Enhanced Order Popup */}
      <EnhancedOrderPopup
        isOpen={showEnhancedOrderPopup}
        onClose={() => setShowEnhancedOrderPopup(false)}
        cart={cart.reduce((cartObj, item) => {
          cartObj[item.id] = item.quantity;
          return cartObj;
        }, {} as { [key: number]: number })}
        menuItems={cart}
        businessName={businessName}
        businessAddress="Bonaire Location" // TODO: Get from business data
        businessPhone="(+599) 123-4567" // TODO: Get from business data
        businessId={businessId}
        onOrderComplete={handleOrderComplete}
      />
    </div>
  );
}

export default OrderMenu;