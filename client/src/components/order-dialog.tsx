import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Minus, Plus, Clock, MapPin, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { PaymentDialog, PaymentData } from "./payment-dialog";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  category: string;
  isAvailable: boolean;
  preparationTime: number; // minutes
  dietaryInfo: string[];
  modifiers?: MenuModifier[];
}

interface MenuModifier {
  id: number;
  name: string;
  options: {
    id: number;
    name: string;
    priceChange: number;
  }[];
  required: boolean;
  multiple: boolean;
}

interface OrderItem {
  menuItem: MenuItem;
  quantity: number;
  modifiers: { [modifierId: number]: number[] }; // modifier ID -> selected option IDs
  specialInstructions: string;
}

interface OrderDialogProps {
  open: boolean;
  onClose: () => void;
  businessId: number;
  businessName: string;
  businessImageUrl?: string;
  tableNumber?: string;
}

export function OrderDialog({
  open,
  onClose,
  businessId,
  businessName,
  businessImageUrl,
  tableNumber
}: OrderDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Order state
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [serviceType, setServiceType] = useState<'DINE_IN' | 'PICKUP' | 'DELIVERY'>('DINE_IN');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isGroupOrder, setIsGroupOrder] = useState(false);
  const [groupOrderToken, setGroupOrderToken] = useState('');
  
  // Payment dialog state
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  
  // Delivery/pickup state
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [pickupTime, setPickupTime] = useState('');

  // Fetch menu items for the business
  const { data: menuItems = [], isLoading: isLoadingMenu } = useQuery<MenuItem[]>({
    queryKey: ['/api/menu-items', businessId],
    enabled: open && businessId > 0,
  });

  // Get unique categories from menu items
  const categories = ['all', ...Array.from(new Set(menuItems.map(item => item.category)))];

  // Filter menu items by category
  const filteredMenuItems = selectedCategory === 'all' 
    ? menuItems 
    : menuItems.filter(item => item.category === selectedCategory);

  // Calculate order totals
  const calculateItemPrice = (orderItem: OrderItem) => {
    let basePrice = orderItem.menuItem.price;
    
    // Add modifier prices
    Object.entries(orderItem.modifiers).forEach(([modifierId, selectedOptionIds]) => {
      const modifier = orderItem.menuItem.modifiers?.find(m => m.id === parseInt(modifierId));
      if (modifier) {
        selectedOptionIds.forEach(optionId => {
          const option = modifier.options.find(o => o.id === optionId);
          if (option) {
            basePrice += option.priceChange;
          }
        });
      }
    });
    
    return basePrice * orderItem.quantity;
  };

  const subtotal = orderItems.reduce((sum, item) => sum + calculateItemPrice(item), 0);
  const taxRate = 0.06;
  const tax = subtotal * taxRate;
  const serviceFee = serviceType === 'DELIVERY' ? 3.99 : 0;
  const total = subtotal + tax + serviceFee;

  // Generate order number
  const generateOrderNumber = () => {
    const prefix = serviceType === 'DINE_IN' ? 'T' : serviceType === 'PICKUP' ? 'P' : 'D';
    const number = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}${number}`;
  };

  // Add item to order
  const addItemToOrder = (menuItem: MenuItem) => {
    const existingItemIndex = orderItems.findIndex(
      item => item.menuItem.id === menuItem.id && 
      JSON.stringify(item.modifiers) === JSON.stringify({})
    );

    if (existingItemIndex >= 0) {
      const updatedItems = [...orderItems];
      updatedItems[existingItemIndex].quantity += 1;
      setOrderItems(updatedItems);
    } else {
      setOrderItems([...orderItems, {
        menuItem,
        quantity: 1,
        modifiers: {},
        specialInstructions: ''
      }]);
    }

    toast({
      title: "Added to Order",
      description: `${menuItem.name} added to your order`,
    });
  };

  // Remove item from order
  const removeItemFromOrder = (index: number) => {
    const updatedItems = orderItems.filter((_, i) => i !== index);
    setOrderItems(updatedItems);
  };

  // Update item quantity
  const updateItemQuantity = (index: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeItemFromOrder(index);
      return;
    }

    const updatedItems = [...orderItems];
    updatedItems[index].quantity = newQuantity;
    setOrderItems(updatedItems);
  };

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const response = await apiRequest('POST', '/api/orders', orderData);
      return response.json();
    },
    onSuccess: (data) => {
      setOrderNumber(data.orderNumber);
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
    },
    onError: (error) => {
      toast({
        title: "Order Creation Failed",
        description: "Unable to create order. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Handle order submission
  const handleSubmitOrder = () => {
    if (orderItems.length === 0) {
      toast({
        title: "Empty Order",
        description: "Please add items to your order before proceeding",
        variant: "destructive"
      });
      return;
    }

    if (!customerName || !customerPhone) {
      toast({
        title: "Missing Information",
        description: "Please provide your name and phone number",
        variant: "destructive"
      });
      return;
    }

    if (serviceType === 'DELIVERY' && !deliveryAddress) {
      toast({
        title: "Missing Delivery Address",
        description: "Please provide a delivery address",
        variant: "destructive"
      });
      return;
    }

    const newOrderNumber = generateOrderNumber();
    setOrderNumber(newOrderNumber);

    // Create order data
    const orderData = {
      businessId,
      customerName,
      phoneNumber: customerPhone,
      serviceType,
      items: orderItems.map(item => ({
        menuItemId: item.menuItem.id,
        quantity: item.quantity,
        modifiers: item.modifiers,
        specialInstructions: item.specialInstructions,
        price: calculateItemPrice(item)
      })),
      subtotal,
      tax,
      serviceFee,
      total,
      specialInstructions,
      deliveryAddress: serviceType === 'DELIVERY' ? deliveryAddress : undefined,
      deliveryInstructions: serviceType === 'DELIVERY' ? deliveryInstructions : undefined,
      tableNumber: serviceType === 'DINE_IN' ? tableNumber : undefined,
      isGroupOrder,
      groupOrderToken: isGroupOrder ? groupOrderToken : undefined
    };

    // Create the order
    createOrderMutation.mutate(orderData);
    
    // Show payment dialog
    setShowPaymentDialog(true);
  };

  // Handle payment completion
  const handlePaymentComplete = (paymentData: PaymentData) => {
    toast({
      title: "Order Placed Successfully",
      description: `Order ${orderNumber} has been placed and payment processed`,
    });
    
    // Reset order state
    setOrderItems([]);
    setSpecialInstructions('');
    setCustomerName(user?.fullName || '');
    setCustomerPhone('');
    setDeliveryAddress('');
    setDeliveryInstructions('');
    setPickupTime('');
    setShowPaymentDialog(false);
    onClose();
  };

  // Generate group order token
  const generateGroupOrderToken = () => {
    const token = Math.random().toString(36).substring(2, 8).toUpperCase();
    setGroupOrderToken(token);
    return token;
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  // Convert payment items for payment dialog
  const paymentItems = orderItems.map(item => ({
    id: item.menuItem.id.toString(),
    name: item.menuItem.name,
    price: item.menuItem.price,
    quantity: item.quantity,
    note: item.specialInstructions
  }));

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-3">
              {businessImageUrl && (
                <img 
                  src={businessImageUrl} 
                  alt={businessName}
                  className="w-8 h-8 rounded-full object-cover"
                />
              )}
              Order from {businessName}
            </DialogTitle>
            <DialogDescription>
              {tableNumber ? `Table ${tableNumber}` : 'Place your order'}
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="menu" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="menu">Menu</TabsTrigger>
              <TabsTrigger value="order">Order ({orderItems.length})</TabsTrigger>
              <TabsTrigger value="details">Details</TabsTrigger>
            </TabsList>

            {/* Menu Tab */}
            <TabsContent value="menu" className="space-y-4">
              {/* Category filters */}
              <div className="flex gap-2 overflow-x-auto pb-2">
                {categories.map(category => (
                  <Button
                    key={category}
                    variant={selectedCategory === category ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory(category)}
                    className="whitespace-nowrap"
                  >
                    {category === 'all' ? 'All Items' : category}
                  </Button>
                ))}
              </div>

              {/* Menu items grid */}
              {isLoadingMenu ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="border rounded-lg p-4 animate-pulse">
                      <div className="w-full h-32 bg-gray-200 rounded mb-3"></div>
                      <div className="h-4 bg-gray-200 rounded mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded mb-3"></div>
                      <div className="h-4 bg-gray-200 rounded w-20"></div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredMenuItems.map(item => (
                    <Card key={item.id} className={`cursor-pointer transition-all ${!item.isAvailable ? 'opacity-50' : ''}`}>
                      <CardContent className="p-4">
                        <div className="flex gap-3">
                          <img
                            src={item.imageUrl || '/placeholder-food.jpg'}
                            alt={item.name}
                            className="w-20 h-20 object-cover rounded-lg"
                          />
                          <div className="flex-1">
                            <div className="flex justify-between items-start mb-1">
                              <h4 className="font-medium text-sm">{item.name}</h4>
                              <span className="font-semibold text-primary">{formatCurrency(item.price)}</span>
                            </div>
                            <p className="text-xs text-gray-600 mb-2 line-clamp-2">{item.description}</p>
                            <div className="flex items-center justify-between">
                              <div className="flex gap-1">
                                <Badge variant="outline" className="text-xs">
                                  <Clock className="w-3 h-3 mr-1" />
                                  {item.preparationTime}min
                                </Badge>
                                {item.dietaryInfo.map(info => (
                                  <Badge key={info} variant="secondary" className="text-xs">
                                    {info}
                                  </Badge>
                                ))}
                              </div>
                              <Button
                                size="sm"
                                onClick={() => addItemToOrder(item)}
                                disabled={!item.isAvailable}
                                className="h-7 px-3 text-xs"
                              >
                                {item.isAvailable ? 'Add' : 'Unavailable'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Order Tab */}
            <TabsContent value="order" className="space-y-4">
              {orderItems.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Your order is empty</p>
                  <p className="text-sm text-gray-400">Add items from the menu to get started</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {orderItems.map((orderItem, index) => (
                      <Card key={index}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h4 className="font-medium">{orderItem.menuItem.name}</h4>
                              <p className="text-sm text-gray-600">{formatCurrency(orderItem.menuItem.price)} each</p>
                              {Object.keys(orderItem.modifiers).length > 0 && (
                                <div className="text-xs text-gray-500 mt-1">
                                  With modifiers
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemQuantity(index, orderItem.quantity - 1)}
                              >
                                <Minus className="w-4 h-4" />
                              </Button>
                              <span className="w-8 text-center">{orderItem.quantity}</span>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemQuantity(index, orderItem.quantity + 1)}
                              >
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          <div className="flex justify-between items-center mt-2">
                            <span className="text-sm font-medium">
                              Subtotal: {formatCurrency(calculateItemPrice(orderItem))}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItemFromOrder(index)}
                              className="text-red-500 hover:text-red-700"
                            >
                              Remove
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax</span>
                      <span>{formatCurrency(tax)}</span>
                    </div>
                    {serviceFee > 0 && (
                      <div className="flex justify-between">
                        <span>Service Fee</span>
                        <span>{formatCurrency(serviceFee)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-semibold">
                      <span>Total</span>
                      <span>{formatCurrency(total)}</span>
                    </div>
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleSubmitOrder}
                    disabled={orderItems.length === 0 || createOrderMutation.isPending}
                  >
                    {createOrderMutation.isPending ? "Creating Order..." : "Proceed to Payment"}
                  </Button>
                </>
              )}
            </TabsContent>

            {/* Details Tab */}
            <TabsContent value="details" className="space-y-4">
              <div className="space-y-4">
                <div className="space-y-3">
                  <Label>Service Type</Label>
                  <RadioGroup value={serviceType} onValueChange={(value: any) => setServiceType(value)}>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="DINE_IN" id="dine-in" />
                      <Label htmlFor="dine-in">Dine In</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="PICKUP" id="pickup" />
                      <Label htmlFor="pickup">Pickup</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="DELIVERY" id="delivery" />
                      <Label htmlFor="delivery">Delivery</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="customer-name">Name *</Label>
                    <Input
                      id="customer-name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="customer-phone">Phone *</Label>
                    <Input
                      id="customer-phone"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone number"
                    />
                  </div>
                </div>

                {serviceType === 'DELIVERY' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="delivery-address">Delivery Address *</Label>
                      <Input
                        id="delivery-address"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Full delivery address"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="delivery-instructions">Delivery Instructions</Label>
                      <Textarea
                        id="delivery-instructions"
                        value={deliveryInstructions}
                        onChange={(e) => setDeliveryInstructions(e.target.value)}
                        placeholder="Special delivery instructions..."
                        rows={2}
                      />
                    </div>
                  </div>
                )}

                {serviceType === 'PICKUP' && (
                  <div className="space-y-2">
                    <Label htmlFor="pickup-time">Preferred Pickup Time</Label>
                    <Input
                      id="pickup-time"
                      type="time"
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="special-instructions">Special Instructions</Label>
                  <Textarea
                    id="special-instructions"
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Any special requests..."
                    rows={3}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="group-order"
                    checked={isGroupOrder}
                    onCheckedChange={(checked) => {
                      setIsGroupOrder(checked);
                      if (checked && !groupOrderToken) {
                        generateGroupOrderToken();
                      }
                    }}
                  />
                  <Label htmlFor="group-order">Enable Group Ordering</Label>
                </div>

                {isGroupOrder && (
                  <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="w-4 h-4" />
                      <span className="font-medium">Group Order Code: {groupOrderToken}</span>
                    </div>
                    <p className="text-sm text-gray-600">
                      Share this code with others to let them add items to this order
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      {showPaymentDialog && (
        <PaymentDialog
          open={showPaymentDialog}
          onClose={() => setShowPaymentDialog(false)}
          onPaymentComplete={handlePaymentComplete}
          tableInfo={serviceType === 'DINE_IN' && tableNumber ? {
            tableNumber,
            numberOfPeople: 1
          } : undefined}
          orderInfo={{
            orderId: orderNumber,
            customerName,
            phoneNumber: customerPhone
          }}
          items={paymentItems}
          subtotal={subtotal}
          taxRate={taxRate}
          serviceFee={serviceFee}
          tipSuggestions={[15, 18, 20]}
        />
      )}
    </>
  );
}