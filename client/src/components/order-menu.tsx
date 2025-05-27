import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { 
  Plus, 
  Minus, 
  ShoppingCart, 
  Users, 
  Clock, 
  MapPin, 
  AlertCircle,
  Check,
  Share2,
  Phone,
  Car,
  Utensils,
  Gift,
  Star,
  Info
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

interface OrderMenuProps {
  businessId: number;
  onClose: () => void;
}

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  category: string;
  imageUrl?: string;
  isAvailable: boolean;
  status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'LIMITED';
  preparationTime: number;
  allergens?: string[];
  customizations?: any[];
}

interface CartItem extends MenuItem {
  quantity: number;
  customizations?: any;
  specialInstructions?: string;
}

interface BusinessServiceSettings {
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  dineInEnabled: boolean;
  deliveryRadius: number;
  minOrderAmount: string;
  deliveryFee: string;
  freeDeliveryThreshold?: string;
  maxDeliveryTime: number;
  maxPickupTime: number;
  acceptingOrders: boolean;
  groupOrdersEnabled: boolean;
  maxGroupOrderSize: number;
}

export default function OrderMenu({ businessId, onClose }: OrderMenuProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [serviceType, setServiceType] = useState<'PICKUP' | 'DELIVERY' | 'DINE_IN'>('PICKUP');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isGroupOrder, setIsGroupOrder] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch menu items
  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ['/api/menu-items', businessId],
    queryFn: () => apiRequest('GET', `/api/menu-items?businessId=${businessId}`).then(res => res.json()),
  });

  // Fetch business service settings
  const { data: serviceSettings, isLoading: settingsLoading } = useQuery({
    queryKey: ['/api/business-service-settings', businessId],
    queryFn: () => apiRequest('GET', `/api/business-service-settings/${businessId}`).then(res => res.json()),
  });

  // Fetch business info
  const { data: business } = useQuery({
    queryKey: ['/api/businesses', businessId],
    queryFn: () => apiRequest('GET', `/api/businesses/${businessId}`).then(res => res.json()),
  });

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const res = await apiRequest('POST', '/api/orders', orderData);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Order Placed Successfully!",
        description: `Order #${data.orderNumber} has been submitted to ${business?.name}`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
      setCart([]);
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Order Failed",
        description: error.message || "Unable to place order. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Filter menu items
  const filteredMenuItems = React.useMemo(() => {
    let filtered = menuItems;
    
    if (selectedCategory !== 'ALL') {
      filtered = filtered.filter((item: MenuItem) => item.category === selectedCategory);
    }
    
    if (searchQuery.trim()) {
      filtered = filtered.filter((item: MenuItem) => 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return filtered;
  }, [menuItems, selectedCategory, searchQuery]);

  // Get unique categories
  const categories = React.useMemo(() => {
    const cats = ['ALL', ...new Set(menuItems.map((item: MenuItem) => item.category))];
    return cats.filter(Boolean);
  }, [menuItems]);

  // Add item to cart
  const addToCart = (item: MenuItem, customizations?: any) => {
    const existingItem = cart.find(cartItem => 
      cartItem.id === item.id && 
      JSON.stringify(cartItem.customizations) === JSON.stringify(customizations)
    );

    if (existingItem) {
      setCart(cart.map(cartItem => 
        cartItem === existingItem 
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      ));
    } else {
      setCart([...cart, { ...item, quantity: 1, customizations }]);
    }

    toast({
      title: "Added to Cart",
      description: `${item.name} has been added to your cart`,
    });
  };

  // Update cart item quantity
  const updateQuantity = (cartItem: CartItem, newQuantity: number) => {
    if (newQuantity <= 0) {
      setCart(cart.filter(item => item !== cartItem));
    } else {
      setCart(cart.map(item => 
        item === cartItem 
          ? { ...item, quantity: newQuantity }
          : item
      ));
    }
  };

  // Calculate totals
  const subtotal = cart.reduce((sum, item) => sum + (parseFloat(item.price) * item.quantity), 0);
  const deliveryFee = serviceType === 'DELIVERY' ? parseFloat(serviceSettings?.deliveryFee || '0') : 0;
  const freeDeliveryThreshold = parseFloat(serviceSettings?.freeDeliveryThreshold || '0');
  const actualDeliveryFee = subtotal >= freeDeliveryThreshold ? 0 : deliveryFee;
  const total = subtotal + actualDeliveryFee;

  // Check if service type is available
  const getServiceAvailability = () => {
    if (!serviceSettings) return { pickup: true, delivery: false, dineIn: false };
    
    return {
      pickup: serviceSettings.pickupEnabled && serviceSettings.acceptingOrders,
      delivery: serviceSettings.deliveryEnabled && serviceSettings.acceptingOrders,
      dineIn: serviceSettings.dineInEnabled && serviceSettings.acceptingOrders,
    };
  };

  const serviceAvailability = getServiceAvailability();

  // Handle checkout
  const handleCheckout = () => {
    if (cart.length === 0) {
      toast({
        title: "Cart is Empty",
        description: "Please add items to your cart before placing an order",
        variant: "destructive",
      });
      return;
    }

    if (subtotal < parseFloat(serviceSettings?.minOrderAmount || '0')) {
      toast({
        title: "Minimum Order Not Met",
        description: `Minimum order amount is $${serviceSettings?.minOrderAmount}`,
        variant: "destructive",
      });
      return;
    }

    if (serviceType === 'DELIVERY' && !deliveryAddress.trim()) {
      toast({
        title: "Delivery Address Required",
        description: "Please enter your delivery address",
        variant: "destructive",
      });
      return;
    }

    const orderData = {
      businessId,
      serviceType,
      items: cart.map(item => ({
        menuItemId: item.id,
        quantity: item.quantity,
        unitPrice: item.price,
        totalPrice: (parseFloat(item.price) * item.quantity).toFixed(2),
        customizations: item.customizations,
        specialInstructions: item.specialInstructions,
      })),
      subtotal: subtotal.toFixed(2),
      deliveryFee: actualDeliveryFee.toFixed(2),
      totalAmount: total.toFixed(2),
      specialInstructions,
      deliveryAddress: serviceType === 'DELIVERY' ? { address: deliveryAddress } : null,
      isGroupOrder,
      maxGroupSize: isGroupOrder ? serviceSettings?.maxGroupOrderSize || 10 : 1,
    };

    createOrderMutation.mutate(orderData);
  };

  // Handle service type change
  const handleServiceTypeChange = (newServiceType: 'PICKUP' | 'DELIVERY' | 'DINE_IN') => {
    const availability = getServiceAvailability();
    
    if (newServiceType === 'PICKUP' && !availability.pickup) {
      toast({
        title: "Pickup Unavailable",
        description: "Pickup service is currently disabled",
        variant: "destructive",
      });
      return;
    }
    
    if (newServiceType === 'DELIVERY' && !availability.delivery) {
      toast({
        title: "Delivery Unavailable", 
        description: "Delivery service is currently disabled",
        variant: "destructive",
      });
      return;
    }
    
    if (newServiceType === 'DINE_IN' && !availability.dineIn) {
      toast({
        title: "Dine-In Unavailable",
        description: "Dine-in service is currently disabled", 
        variant: "destructive",
      });
      return;
    }

    setServiceType(newServiceType);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return <Badge variant="default" className="bg-green-100 text-green-800">Available</Badge>;
      case 'LIMITED':
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Limited</Badge>;
      case 'OUT_OF_STOCK':
        return <Badge variant="destructive">Out of Stock</Badge>;
      default:
        return null;
    }
  };

  const getServiceTypeIcon = (type: string) => {
    switch (type) {
      case 'PICKUP': return <Car className="h-4 w-4" />;
      case 'DELIVERY': return <MapPin className="h-4 w-4" />;
      case 'DINE_IN': return <Utensils className="h-4 w-4" />;
      default: return null;
    }
  };

  if (menuLoading || settingsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{business?.name}</h1>
          <p className="text-muted-foreground">Order Online</p>
        </div>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>

      {/* Service Type Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Utensils className="h-5 w-5" />
            Service Type
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => handleServiceTypeChange('PICKUP')}
              disabled={!serviceAvailability.pickup}
              className={cn(
                "p-4 border rounded-lg flex flex-col items-center gap-2 transition-colors",
                serviceType === 'PICKUP' 
                  ? "border-primary bg-primary/5" 
                  : "border-muted",
                !serviceAvailability.pickup && "opacity-50 cursor-not-allowed"
              )}
            >
              <Car className="h-6 w-6" />
              <span className="font-medium">Pickup</span>
              {serviceSettings?.maxPickupTime && (
                <span className="text-xs text-muted-foreground">
                  ~{serviceSettings.maxPickupTime} min
                </span>
              )}
            </button>

            <button
              onClick={() => handleServiceTypeChange('DELIVERY')}
              disabled={!serviceAvailability.delivery}
              className={cn(
                "p-4 border rounded-lg flex flex-col items-center gap-2 transition-colors",
                serviceType === 'DELIVERY' 
                  ? "border-primary bg-primary/5" 
                  : "border-muted",
                !serviceAvailability.delivery && "opacity-50 cursor-not-allowed"
              )}
            >
              <MapPin className="h-6 w-6" />
              <span className="font-medium">Delivery</span>
              {serviceSettings?.maxDeliveryTime && (
                <span className="text-xs text-muted-foreground">
                  ~{serviceSettings.maxDeliveryTime} min
                </span>
              )}
              {serviceSettings?.deliveryFee && parseFloat(serviceSettings.deliveryFee) > 0 && (
                <span className="text-xs text-muted-foreground">
                  ${serviceSettings.deliveryFee} fee
                </span>
              )}
            </button>

            <button
              onClick={() => handleServiceTypeChange('DINE_IN')}
              disabled={!serviceAvailability.dineIn}
              className={cn(
                "p-4 border rounded-lg flex flex-col items-center gap-2 transition-colors",
                serviceType === 'DINE_IN' 
                  ? "border-primary bg-primary/5" 
                  : "border-muted",
                !serviceAvailability.dineIn && "opacity-50 cursor-not-allowed"
              )}
            >
              <Utensils className="h-6 w-6" />
              <span className="font-medium">Dine-In</span>
              <span className="text-xs text-muted-foreground">
                Reserve table
              </span>
            </button>
          </div>

          {serviceType === 'DELIVERY' && (
            <div className="mt-4 space-y-2">
              <label className="text-sm font-medium">Delivery Address</label>
              <Input
                placeholder="Enter your delivery address..."
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
              {serviceSettings?.freeDeliveryThreshold && (
                <p className="text-xs text-muted-foreground">
                  Free delivery on orders over ${serviceSettings.freeDeliveryThreshold}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Group Order Option */}
      {serviceSettings?.groupOrdersEnabled && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5" />
                <div>
                  <p className="font-medium">Invite Friends to Order</p>
                  <p className="text-sm text-muted-foreground">
                    Start a group order and invite up to {serviceSettings.maxGroupOrderSize} friends
                  </p>
                </div>
              </div>
              <Button
                variant={isGroupOrder ? "default" : "outline"}
                onClick={() => setIsGroupOrder(!isGroupOrder)}
              >
                {isGroupOrder ? "Group Order Active" : "Start Group Order"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Menu Section */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search and Filter */}
          <div className="flex flex-col sm:flex-row gap-4">
            <Input
              placeholder="Search menu items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1"
            />
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category === 'ALL' ? 'All Categories' : category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Menu Items */}
          <div className="space-y-4">
            {filteredMenuItems.map((item: MenuItem) => (
              <Card key={item.id}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-medium">{item.name}</h3>
                        {getStatusBadge(item.status)}
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {item.description}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">
                          ${item.price}
                        </span>
                        {item.preparationTime && (
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>{item.preparationTime} min</span>
                          </div>
                        )}
                      </div>
                      {item.allergens && item.allergens.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs text-muted-foreground">
                            Allergens: {item.allergens.join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                    <Button
                      onClick={() => addToCart(item)}
                      disabled={!item.isAvailable || item.status === 'OUT_OF_STOCK'}
                      size="sm"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Cart Section */}
        <div className="space-y-4">
          <Card className="sticky top-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Your Order ({cart.reduce((sum, item) => sum + item.quantity, 0)})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {cart.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  Your cart is empty
                </p>
              ) : (
                <>
                  <ScrollArea className="max-h-60">
                    <div className="space-y-3">
                      {cart.map((item, index) => (
                        <div key={`${item.id}-${index}`} className="flex justify-between items-center">
                          <div className="flex-1">
                            <p className="font-medium text-sm">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              ${item.price} each
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateQuantity(item, item.quantity - 1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center text-sm">
                              {item.quantity}
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateQuantity(item, item.quantity + 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  <Separator />

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>${subtotal.toFixed(2)}</span>
                    </div>
                    {serviceType === 'DELIVERY' && (
                      <div className="flex justify-between">
                        <span>Delivery Fee</span>
                        <span>${actualDeliveryFee.toFixed(2)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-medium">
                      <span>Total</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Textarea
                      placeholder="Special instructions (optional)"
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      rows={2}
                    />

                    <Button
                      onClick={handleCheckout}
                      disabled={createOrderMutation.isPending}
                      className="w-full"
                    >
                      {createOrderMutation.isPending ? (
                        "Placing Order..."
                      ) : (
                        `Place Order • $${total.toFixed(2)}`
                      )}
                    </Button>

                    {isGroupOrder && (
                      <Button variant="outline" className="w-full">
                        <Share2 className="h-4 w-4 mr-2" />
                        Invite Friends
                      </Button>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}