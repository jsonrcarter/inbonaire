import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Store, 
  UtensilsCrossed, 
  Clock, 
  Save,
  AlertCircle,
  Gift,
  Calendar,
  Truck,
  MapPin,
  DollarSign
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface BusinessOrderSettingsProps {
  businessId: number;
}

interface OrderSettings {
  pickupEnabled: boolean;
  dineInEnabled: boolean;
  deliveryAvailable: boolean;
  deliveryRadius?: number;
  deliveryFee?: string;
  estimatedDeliveryTime?: number;
  giftOrderingEnabled: boolean;
  bookingsEnabled: boolean;
  tabsEnabled: boolean;
  estimatedPickupTime?: number;
  minimumOrderAmount?: string;
  maxOrdersPerHour?: number;
  autoAcceptOrders: boolean;
  acceptsCash: boolean;
  acceptsCard: boolean;
  acceptsQr: boolean;
  acceptsWallet: boolean;
}

export function BusinessOrderSettings({ businessId }: BusinessOrderSettingsProps) {
  const [settings, setSettings] = useState<OrderSettings>({
    pickupEnabled: true,
    dineInEnabled: true,
    deliveryAvailable: false,
    deliveryRadius: 5,
    deliveryFee: '',
    estimatedDeliveryTime: 30,
    giftOrderingEnabled: false,
    bookingsEnabled: false,
    tabsEnabled: false,
    estimatedPickupTime: 15,
    minimumOrderAmount: '0.00',
    maxOrdersPerHour: 20,
    autoAcceptOrders: false,
    acceptsCash: true,
    acceptsCard: true,
    acceptsQr: true,
    acceptsWallet: true,
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch current settings
  const { data: currentSettings, isLoading } = useQuery({
    queryKey: ['/api/business-settings', businessId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/businesses/${businessId}/order-settings`);
      return res.json();
    }
  });

  // Update settings when data is fetched, merging with defaults
  React.useEffect(() => {
    if (currentSettings) {
      setSettings(prev => ({
        ...prev,
        ...currentSettings
      }));
    }
  }, [currentSettings]);

  // Update settings mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (newSettings: OrderSettings) => {
      const res = await apiRequest('PUT', `/api/businesses/${businessId}/order-settings`, newSettings);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Settings Updated",
        description: "Your order settings have been saved successfully"
      });
      queryClient.invalidateQueries({ queryKey: ['/api/business-settings', businessId] });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Unable to save settings. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleSave = () => {
    updateSettingsMutation.mutate(settings);
  };

  const handleToggle = (key: keyof OrderSettings, value: boolean) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleInputChange = (key: keyof OrderSettings, value: string | number) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Order Settings</h2>
          <p className="text-muted-foreground">
            Configure how customers can order from your business
          </p>
        </div>
        <Button onClick={handleSave} disabled={updateSettingsMutation.isPending}>
          <Save className="h-4 w-4 mr-2" />
          {updateSettingsMutation.isPending ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      {/* Service Type Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Service Types</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Pickup */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Store className="h-5 w-5 text-blue-600" />
              <div>
                <h3 className="font-medium">Pickup Orders</h3>
                <p className="text-sm text-muted-foreground">
                  Allow customers to order for pickup
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {settings.pickupEnabled && (
                <Badge variant="outline" className="text-green-600">
                  <Clock className="h-3 w-3 mr-1" />
                  ~{settings.estimatedPickupTime}min
                </Badge>
              )}
              <Switch
                checked={settings.pickupEnabled}
                onCheckedChange={(checked) => handleToggle('pickupEnabled', checked)}
              />
            </div>
          </div>

          {settings.pickupEnabled && (
            <div className="ml-8 space-y-2">
              <Label htmlFor="pickupTime">Estimated Pickup Time (minutes)</Label>
              <Input
                id="pickupTime"
                type="number"
                value={settings.estimatedPickupTime || 15}
                onChange={(e) => handleInputChange('estimatedPickupTime', parseInt(e.target.value))}
                min={5}
                max={120}
                className="w-32"
              />
            </div>
          )}

          {/* Dine In */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <UtensilsCrossed className="h-5 w-5 text-purple-600" />
              <div>
                <h3 className="font-medium">Dine-In Orders</h3>
                <p className="text-sm text-muted-foreground">
                  Accept orders for dine-in service
                </p>
              </div>
            </div>
            <Switch
              checked={settings.dineInEnabled}
              onCheckedChange={(checked) => handleToggle('dineInEnabled', checked)}
            />
          </div>

          {/* Delivery */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 text-teal-600" />
              <div>
                <h3 className="font-medium">Delivery Orders</h3>
                <p className="text-sm text-muted-foreground">
                  Offer delivery to customer locations
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {settings.deliveryAvailable && (
                <Badge variant="outline" className="text-teal-600">
                  <MapPin className="h-3 w-3 mr-1" />
                  {settings.deliveryRadius || 5}km radius
                </Badge>
              )}
              <Switch
                checked={settings.deliveryAvailable}
                onCheckedChange={(checked) => handleToggle('deliveryAvailable', checked)}
              />
            </div>
          </div>

          {settings.deliveryAvailable && (
            <div className="ml-8 space-y-4 p-4 bg-muted/30 rounded-lg">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="deliveryRadius">Delivery Radius (km)</Label>
                  <Input
                    id="deliveryRadius"
                    type="number"
                    value={settings.deliveryRadius || 5}
                    onChange={(e) => handleInputChange('deliveryRadius', parseInt(e.target.value))}
                    min={1}
                    max={50}
                    className="w-full mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="deliveryFee">Delivery Fee ($)</Label>
                  <Input
                    id="deliveryFee"
                    type="number"
                    value={settings.deliveryFee ?? ''}
                    onChange={(e) => handleInputChange('deliveryFee', e.target.value)}
                    min={0}
                    step={0.50}
                    className="w-full mt-1"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="estimatedDeliveryTime">Estimated Delivery Time (minutes)</Label>
                <Input
                  id="estimatedDeliveryTime"
                  type="number"
                  value={settings.estimatedDeliveryTime || 30}
                  onChange={(e) => handleInputChange('estimatedDeliveryTime', parseInt(e.target.value))}
                  min={10}
                  max={180}
                  className="w-32 mt-1"
                />
              </div>
            </div>
          )}

          {/* Gift Ordering */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Gift className="h-5 w-5 text-pink-600" />
              <div>
                <h3 className="font-medium">Gift Ordering</h3>
                <p className="text-sm text-muted-foreground">
                  Allow customers to send orders as gifts to others
                </p>
              </div>
            </div>
            <Switch
              checked={settings.giftOrderingEnabled}
              onCheckedChange={(checked) => handleToggle('giftOrderingEnabled', checked)}
            />
          </div>

          {/* Bookings / Reservations */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-orange-600" />
              <div>
                <h3 className="font-medium">Bookings & Reservations</h3>
                <p className="text-sm text-muted-foreground">
                  Accept table reservations or service appointments
                </p>
              </div>
            </div>
            <Switch
              checked={settings.bookingsEnabled}
              onCheckedChange={(checked) => handleToggle('bookingsEnabled', checked)}
            />
          </div>

          {/* Open Tabs */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <UtensilsCrossed className="h-5 w-5 text-green-600" />
              <div>
                <h3 className="font-medium">Open Tabs</h3>
                <p className="text-sm text-muted-foreground">
                  Allow customers to start tabs and split bills with Pool Share
                </p>
              </div>
            </div>
            <Switch
              checked={settings.tabsEnabled}
              onCheckedChange={(checked) => handleToggle('tabsEnabled', checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Order Limits & Requirements */}
      <Card>
        <CardHeader>
          <CardTitle>Order Requirements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="minimumOrder">Minimum Order Amount ($)</Label>
              <Input
                id="minimumOrder"
                type="number"
                value={settings.minimumOrderAmount || '0.00'}
                onChange={(e) => handleInputChange('minimumOrderAmount', e.target.value)}
                min={0}
                step={0.01}
                placeholder="0.00"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Set to 0 for no minimum order requirement
              </p>
            </div>
            <div>
              <Label htmlFor="maxOrders">Max Orders Per Hour</Label>
              <Input
                id="maxOrders"
                type="number"
                value={settings.maxOrdersPerHour || 20}
                onChange={(e) => handleInputChange('maxOrdersPerHour', parseInt(e.target.value))}
                min={1}
                max={100}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Limit concurrent orders to manage capacity
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Methods */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Methods</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Choose which payment methods are available at checkout. At least one method must be enabled.
          </p>
          {/* Cash */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-green-600" />
              <div>
                <h3 className="font-medium">Cash</h3>
                <p className="text-sm text-muted-foreground">
                  Accept cash payments in person
                </p>
              </div>
            </div>
            <Switch
              checked={settings.acceptsCash}
              onCheckedChange={(checked) => handleToggle('acceptsCash', checked)}
            />
          </div>
          {/* Card */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-blue-600" />
              <div>
                <h3 className="font-medium">Card</h3>
                <p className="text-sm text-muted-foreground">
                  Accept credit / debit card payments
                </p>
              </div>
            </div>
            <Switch
              checked={settings.acceptsCard}
              onCheckedChange={(checked) => handleToggle('acceptsCard', checked)}
            />
          </div>
          {/* QR */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-purple-600" />
              <div>
                <h3 className="font-medium">QR</h3>
                <p className="text-sm text-muted-foreground">
                  Accept QR-based payments
                </p>
              </div>
            </div>
            <Switch
              checked={settings.acceptsQr}
              onCheckedChange={(checked) => handleToggle('acceptsQr', checked)}
            />
          </div>
          {/* Wallet */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-orange-600" />
              <div>
                <h3 className="font-medium">Wallet</h3>
                <p className="text-sm text-muted-foreground">
                  Accept in-app wallet payments
                </p>
              </div>
            </div>
            <Switch
              checked={settings.acceptsWallet}
              onCheckedChange={(checked) => handleToggle('acceptsWallet', checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Automation Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Automation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <h3 className="font-medium">Auto-Accept Orders</h3>
              <p className="text-sm text-muted-foreground">
                Automatically accept incoming orders without manual review
              </p>
            </div>
            <Switch
              checked={settings.autoAcceptOrders}
              onCheckedChange={(checked) => handleToggle('autoAcceptOrders', checked)}
            />
          </div>
          
          {!settings.autoAcceptOrders && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-blue-600" />
                <span className="text-sm text-blue-800">
                  Orders will require manual approval in your Orders dashboard
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Real-time Status */}
      <Card>
        <CardHeader>
          <CardTitle>Current Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="text-sm font-medium mb-2">Service Types</p>
            <div className="grid grid-cols-3 gap-4">
              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.pickupEnabled ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <Store className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.pickupEnabled ? "text-green-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">Pickup</p>
                <p className={cn(
                  "text-xs",
                  settings.pickupEnabled ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.pickupEnabled ? 'Available' : 'Disabled'}
                </p>
              </div>

              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.dineInEnabled ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <UtensilsCrossed className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.dineInEnabled ? "text-green-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">Dine-In</p>
                <p className={cn(
                  "text-xs",
                  settings.dineInEnabled ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.dineInEnabled ? 'Available' : 'Disabled'}
                </p>
              </div>

              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.deliveryAvailable ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <Truck className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.deliveryAvailable ? "text-green-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">Delivery</p>
                <p className={cn(
                  "text-xs",
                  settings.deliveryAvailable ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.deliveryAvailable ? (settings.deliveryFee ? `$${settings.deliveryFee} fee` : 'Free delivery') : 'Disabled'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium mb-2">Payment Methods</p>
            <div className="grid grid-cols-4 gap-4">
              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.acceptsCash ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <DollarSign className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.acceptsCash ? "text-green-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">Cash</p>
                <p className={cn(
                  "text-xs",
                  settings.acceptsCash ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.acceptsCash ? 'Accepted' : 'Disabled'}
                </p>
              </div>

              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.acceptsCard ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <DollarSign className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.acceptsCard ? "text-blue-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">Card</p>
                <p className={cn(
                  "text-xs",
                  settings.acceptsCard ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.acceptsCard ? 'Accepted' : 'Disabled'}
                </p>
              </div>

              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.acceptsQr ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <DollarSign className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.acceptsQr ? "text-purple-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">QR</p>
                <p className={cn(
                  "text-xs",
                  settings.acceptsQr ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.acceptsQr ? 'Accepted' : 'Disabled'}
                </p>
              </div>

              <div className={cn(
                "p-3 rounded-lg border text-center",
                settings.acceptsWallet ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
              )}>
                <DollarSign className={cn(
                  "h-6 w-6 mx-auto mb-2",
                  settings.acceptsWallet ? "text-orange-600" : "text-gray-400"
                )} />
                <p className="text-sm font-medium">Wallet</p>
                <p className={cn(
                  "text-xs",
                  settings.acceptsWallet ? "text-green-600" : "text-gray-500"
                )}>
                  {settings.acceptsWallet ? 'Accepted' : 'Disabled'}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default BusinessOrderSettings;