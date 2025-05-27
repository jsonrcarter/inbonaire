import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { OrderMenu } from '@/components/order-menu';
import { BusinessOrderSettings } from '@/components/business-order-settings';
import { 
  Store, 
  Truck, 
  UtensilsCrossed, 
  Settings, 
  Clock,
  CheckCircle,
  AlertTriangle,
  Users,
  Bell,
  Smartphone
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function OrderingDemo() {
  const [businessView, setBusinessView] = useState(false);
  const [orderingEnabled, setOrderingEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [dineInEnabled, setDineInEnabled] = useState(true);

  // Demo business data
  const demoBusiness = {
    id: 1,
    name: "Ocean View Restaurant",
    description: "Fresh seafood with stunning ocean views"
  };

  // Demo menu items
  const demoMenuItems = [
    {
      id: 1,
      name: "Grilled Red Snapper",
      description: "Fresh local red snapper grilled to perfection with island herbs",
      price: "28.50",
      isAvailable: true,
      categoryId: 1,
      businessId: 1
    },
    {
      id: 2,
      name: "Caribbean Lobster Tail",
      description: "Succulent lobster tail with garlic butter and tropical spices",
      price: "45.00",
      isAvailable: true,
      categoryId: 1,
      businessId: 1
    },
    {
      id: 3,
      name: "Conch Fritters",
      description: "Traditional Bonaire conch fritters served with spicy aioli",
      price: "12.50",
      isAvailable: false,
      categoryId: 2,
      businessId: 1
    },
    {
      id: 4,
      name: "Tropical Mahi-Mahi",
      description: "Pan-seared mahi-mahi with mango salsa and coconut rice",
      price: "24.00",
      isAvailable: true,
      categoryId: 1,
      businessId: 1
    }
  ];

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Seamless Ordering System Demo</h1>
        <p className="text-muted-foreground">
          Experience real-time integration between customer ordering and business management
        </p>
      </div>

      {/* View Toggle */}
      <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-2">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">Demo Perspective</h3>
              <p className="text-sm text-muted-foreground">
                Switch between customer ordering view and business dashboard
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className={cn(
                  "text-sm font-medium",
                  !businessView ? "text-primary" : "text-muted-foreground"
                )}>
                  Customer View
                </span>
                <Switch
                  checked={businessView}
                  onCheckedChange={setBusinessView}
                />
                <span className={cn(
                  "text-sm font-medium",
                  businessView ? "text-primary" : "text-muted-foreground"
                )}>
                  Business Dashboard
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {!businessView ? (
        // Customer Ordering View
        <div className="space-y-6">
          <Card className="bg-green-50 border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <span className="font-medium text-green-800">
                  Customer Ordering Experience
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Real-time Settings Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Real-time Service Availability
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className={cn(
                  "p-3 rounded-lg border text-center transition-all",
                  pickupEnabled && orderingEnabled 
                    ? "bg-green-50 border-green-200" 
                    : "bg-gray-50 border-gray-200"
                )}>
                  <Store className={cn(
                    "h-6 w-6 mx-auto mb-2",
                    pickupEnabled && orderingEnabled ? "text-green-600" : "text-gray-400"
                  )} />
                  <p className="text-sm font-medium">Pickup</p>
                  <p className={cn(
                    "text-xs",
                    pickupEnabled && orderingEnabled ? "text-green-600" : "text-gray-500"
                  )}>
                    {pickupEnabled && orderingEnabled ? '~15 min' : 'Disabled'}
                  </p>
                </div>
                
                <div className={cn(
                  "p-3 rounded-lg border text-center transition-all",
                  deliveryEnabled && orderingEnabled 
                    ? "bg-green-50 border-green-200" 
                    : "bg-gray-50 border-gray-200"
                )}>
                  <Truck className={cn(
                    "h-6 w-6 mx-auto mb-2",
                    deliveryEnabled && orderingEnabled ? "text-green-600" : "text-gray-400"
                  )} />
                  <p className="text-sm font-medium">Delivery</p>
                  <p className={cn(
                    "text-xs",
                    deliveryEnabled && orderingEnabled ? "text-green-600" : "text-gray-500"
                  )}>
                    {deliveryEnabled && orderingEnabled ? '~30 min' : 'Disabled'}
                  </p>
                </div>
                
                <div className={cn(
                  "p-3 rounded-lg border text-center transition-all",
                  dineInEnabled && orderingEnabled 
                    ? "bg-green-50 border-green-200" 
                    : "bg-gray-50 border-gray-200"
                )}>
                  <UtensilsCrossed className={cn(
                    "h-6 w-6 mx-auto mb-2",
                    dineInEnabled && orderingEnabled ? "text-green-600" : "text-gray-400"
                  )} />
                  <p className="text-sm font-medium">Dine-In</p>
                  <p className={cn(
                    "text-xs",
                    dineInEnabled && orderingEnabled ? "text-green-600" : "text-gray-500"
                  )}>
                    {dineInEnabled && orderingEnabled ? 'Available' : 'Disabled'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Order Demo Interface */}
          {orderingEnabled ? (
            <OrderMenu 
              businessId={demoBusiness.id} 
              businessName={demoBusiness.name}
            />
          ) : (
            <Card className="max-w-md mx-auto">
              <CardContent className="text-center py-8">
                <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">Orders Currently Unavailable</h3>
                <p className="text-muted-foreground">
                  {demoBusiness.name} is not accepting orders at this time. Please check back later.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Demo Features */}
          <Card>
            <CardHeader>
              <CardTitle>Ordering System Features</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Real-time service availability updates</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Instant cart management</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Service type selection (pickup/delivery/dine-in)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Delivery address validation</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-600" />
                    <span className="text-sm">Group ordering with shareable links</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-purple-600" />
                    <span className="text-sm">Real-time order status notifications</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-orange-600" />
                    <span className="text-sm">inBonaire Teams app integration</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-teal-600" />
                    <span className="text-sm">Estimated preparation times</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        // Business Dashboard View
        <div className="space-y-6">
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-blue-600" />
                <span className="font-medium text-blue-800">
                  Business Dashboard - Real-time Order Management
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Quick Toggles */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Service Controls</CardTitle>
              <p className="text-sm text-muted-foreground">
                Changes instantly update customer ordering options
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Accept Orders</h4>
                    <p className="text-sm text-muted-foreground">
                      Master toggle for all ordering
                    </p>
                  </div>
                  <Switch
                    checked={orderingEnabled}
                    onCheckedChange={setOrderingEnabled}
                  />
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Store className="h-5 w-5 text-blue-600" />
                    <div>
                      <h4 className="font-medium">Pickup Orders</h4>
                      <p className="text-sm text-muted-foreground">~15 min preparation</p>
                    </div>
                  </div>
                  <Switch
                    checked={pickupEnabled}
                    onCheckedChange={setPickupEnabled}
                    disabled={!orderingEnabled}
                  />
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Truck className="h-5 w-5 text-green-600" />
                    <div>
                      <h4 className="font-medium">Delivery Service</h4>
                      <p className="text-sm text-muted-foreground">~30 min delivery</p>
                    </div>
                  </div>
                  <Switch
                    checked={deliveryEnabled}
                    onCheckedChange={setDeliveryEnabled}
                    disabled={!orderingEnabled}
                  />
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <UtensilsCrossed className="h-5 w-5 text-purple-600" />
                    <div>
                      <h4 className="font-medium">Dine-In Orders</h4>
                      <p className="text-sm text-muted-foreground">Table service</p>
                    </div>
                  </div>
                  <Switch
                    checked={dineInEnabled}
                    onCheckedChange={setDineInEnabled}
                    disabled={!orderingEnabled}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Business Order Settings Component */}
          <BusinessOrderSettings businessId={demoBusiness.id} />

          {/* inBonaire Teams Integration */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                inBonaire Teams Integration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium">Order Notifications</h4>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-sm">Real-time order alerts</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm">Order details sync</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                      <span className="text-sm">Status update tracking</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <h4 className="font-medium">Team Features</h4>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm">Order preparation tracking</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm">Customer communication</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm">Analytics and reporting</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Demo Instructions */}
      <Card className="bg-gradient-to-r from-yellow-50 to-orange-50 border-yellow-200">
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold mb-3">Try the Demo!</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-medium mb-2">Customer Experience:</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Add items to your cart</li>
                <li>• Select service type (pickup/delivery/dine-in)</li>
                <li>• Create group orders with friends</li>
                <li>• Experience real-time availability updates</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2">Business Dashboard:</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Toggle service types on/off</li>
                <li>• See instant customer updates</li>
                <li>• Manage order settings</li>
                <li>• Monitor inBonaire Teams integration</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}