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
  Truck, 
  UtensilsCrossed, 
  Clock, 
  MapPin, 
  DollarSign,
  Save,
  AlertCircle,
  Gift,
  Calendar,
  Instagram,
  Facebook,
  Globe,
  Link2
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface BusinessOrderSettingsProps {
  businessId: number;
}

interface OrderSettings {
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  dineInEnabled: boolean;
  giftOrderingEnabled: boolean;
  bookingsEnabled: boolean;
  deliveryRadius?: number;
  estimatedPickupTime?: number;
  estimatedDeliveryTime?: number;
  minimumOrderAmount?: string;
  maxOrdersPerHour?: number;
  autoAcceptOrders: boolean;
  instagramUrl?: string;
  facebookUrl?: string;
  websiteUrl?: string;
  twitterUrl?: string;
}

export function BusinessOrderSettings({ businessId }: BusinessOrderSettingsProps) {
  const [settings, setSettings] = useState<OrderSettings>({
    pickupEnabled: true,
    deliveryEnabled: false,
    dineInEnabled: true,
    giftOrderingEnabled: false,
    bookingsEnabled: false,
    deliveryRadius: 5,
    estimatedPickupTime: 15,
    estimatedDeliveryTime: 30,
    minimumOrderAmount: '0.00',
    maxOrdersPerHour: 20,
    autoAcceptOrders: false,
    instagramUrl: '',
    facebookUrl: '',
    websiteUrl: '',
    twitterUrl: ''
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

          {/* Delivery */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 text-green-600" />
              <div>
                <h3 className="font-medium">Delivery Orders</h3>
                <p className="text-sm text-muted-foreground">
                  Offer delivery service to customers
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {settings.deliveryEnabled && (
                <Badge variant="outline" className="text-green-600">
                  <Clock className="h-3 w-3 mr-1" />
                  ~{settings.estimatedDeliveryTime}min
                </Badge>
              )}
              <Switch
                checked={settings.deliveryEnabled}
                onCheckedChange={(checked) => handleToggle('deliveryEnabled', checked)}
              />
            </div>
          </div>

          {settings.deliveryEnabled && (
            <div className="ml-8 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="deliveryTime">Estimated Delivery Time (minutes)</Label>
                  <Input
                    id="deliveryTime"
                    type="number"
                    value={settings.estimatedDeliveryTime || 30}
                    onChange={(e) => handleInputChange('estimatedDeliveryTime', parseInt(e.target.value))}
                    min={10}
                    max={180}
                  />
                </div>
                <div>
                  <Label htmlFor="deliveryRadius">Delivery Radius (km)</Label>
                  <Input
                    id="deliveryRadius"
                    type="number"
                    value={settings.deliveryRadius || 5}
                    onChange={(e) => handleInputChange('deliveryRadius', parseFloat(e.target.value))}
                    min={1}
                    max={50}
                    step={0.5}
                  />
                </div>
              </div>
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

      {/* Social Media Links */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Social Media Links
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Instagram className="h-4 w-4 text-pink-600" />
                Instagram
              </Label>
              <Input
                type="url"
                placeholder="https://instagram.com/yourbusiness"
                value={settings.instagramUrl || ''}
                onChange={(e) => handleInputChange('instagramUrl', e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Facebook className="h-4 w-4 text-blue-600" />
                Facebook
              </Label>
              <Input
                type="url"
                placeholder="https://facebook.com/yourbusiness"
                value={settings.facebookUrl || ''}
                onChange={(e) => handleInputChange('facebookUrl', e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-gray-600" />
                Website
              </Label>
              <Input
                type="url"
                placeholder="https://yourbusiness.com"
                value={settings.websiteUrl || ''}
                onChange={(e) => handleInputChange('websiteUrl', e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                X (Twitter)
              </Label>
              <Input
                type="url"
                placeholder="https://x.com/yourbusiness"
                value={settings.twitterUrl || ''}
                onChange={(e) => handleInputChange('twitterUrl', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Real-time Status */}
      <Card>
        <CardHeader>
          <CardTitle>Current Status</CardTitle>
        </CardHeader>
        <CardContent>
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
              settings.deliveryEnabled ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
            )}>
              <Truck className={cn(
                "h-6 w-6 mx-auto mb-2",
                settings.deliveryEnabled ? "text-green-600" : "text-gray-400"
              )} />
              <p className="text-sm font-medium">Delivery</p>
              <p className={cn(
                "text-xs",
                settings.deliveryEnabled ? "text-green-600" : "text-gray-500"
              )}>
                {settings.deliveryEnabled ? 'Available' : 'Disabled'}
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default BusinessOrderSettings;