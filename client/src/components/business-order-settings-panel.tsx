import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  ShoppingCart, 
  Truck, 
  Store, 
  Gift, 
  Calendar,
  Save,
  Loader2,
  Settings
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BusinessOrderSettingsPanelProps {
  businessId: number;
  businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE';
  isOwner: boolean;
}

interface OrderSettings {
  onlineOrdersEnabled: boolean;
  pickupEnabled: boolean;
  deliveryAvailable: boolean;
  giftsEnabled: boolean;
  bookingsEnabled: boolean;
}

export function BusinessOrderSettingsPanel({ 
  businessId, 
  businessType, 
  isOwner 
}: BusinessOrderSettingsPanelProps) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [settings, setSettings] = useState<OrderSettings>({
    onlineOrdersEnabled: true,
    pickupEnabled: true,
    deliveryAvailable: false,
    giftsEnabled: true,
    bookingsEnabled: false
  });

  const { data: businessData } = useQuery({
    queryKey: [`/api/businesses/${businessId}`],
    enabled: !!businessId
  });

  useEffect(() => {
    if (businessData) {
      setSettings({
        onlineOrdersEnabled: businessData.onlineOrdersEnabled ?? true,
        pickupEnabled: businessData.pickupEnabled ?? true,
        deliveryAvailable: businessData.deliveryAvailable ?? false,
        giftsEnabled: businessData.giftsEnabled ?? true,
        bookingsEnabled: businessData.bookingsEnabled ?? false
      });
    }
  }, [businessData]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (newSettings: OrderSettings) => {
      const res = await apiRequest("PATCH", `/api/businesses/${businessId}`, newSettings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      toast({ title: "Settings updated successfully!" });
      setIsEditing(false);
    },
    onError: () => {
      toast({ title: "Failed to update settings", variant: "destructive" });
    }
  });

  const handleSave = () => {
    updateSettingsMutation.mutate(settings);
  };

  const handleToggle = (key: keyof OrderSettings) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  if (!isOwner) {
    return null;
  }

  const settingsConfig = [
    {
      key: 'onlineOrdersEnabled' as const,
      label: 'Online Orders',
      description: 'Allow customers to order online',
      icon: ShoppingCart,
      show: businessType !== 'SERVICE'
    },
    {
      key: 'pickupEnabled' as const,
      label: 'Pickup',
      description: 'Allow in-store pickup',
      icon: Store,
      show: true
    },
    {
      key: 'deliveryAvailable' as const,
      label: 'Delivery',
      description: 'Offer delivery service',
      icon: Truck,
      show: true
    },
    {
      key: 'giftsEnabled' as const,
      label: 'Send as Gift',
      description: 'Allow items to be sent as gifts',
      icon: Gift,
      show: true
    },
    {
      key: 'bookingsEnabled' as const,
      label: 'Bookings',
      description: 'Accept reservations/appointments',
      icon: Calendar,
      show: businessType === 'SERVICE' || businessType === 'RESTAURANT'
    }
  ];

  return (
    <Card className="mt-4">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Order Options</CardTitle>
          </div>
          {!isEditing ? (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button 
                size="sm" 
                onClick={handleSave}
                disabled={updateSettingsMutation.isPending}
              >
                {updateSettingsMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
              </Button>
            </div>
          )}
        </div>
        <CardDescription>
          Control how customers can order from your business
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <div className="space-y-4">
            {settingsConfig.filter(s => s.show).map((setting) => (
              <div 
                key={setting.key} 
                className="flex items-center justify-between py-2 border-b last:border-0"
              >
                <div className="flex items-center gap-3">
                  <setting.icon className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <Label htmlFor={setting.key} className="font-medium">
                      {setting.label}
                    </Label>
                    <p className="text-xs text-muted-foreground">{setting.description}</p>
                  </div>
                </div>
                <Switch
                  id={setting.key}
                  checked={settings[setting.key]}
                  onCheckedChange={() => handleToggle(setting.key)}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {settingsConfig.filter(s => s.show && settings[s.key]).map((setting) => (
              <Badge 
                key={setting.key} 
                variant="secondary" 
                className="flex items-center gap-1"
              >
                <setting.icon className="h-3 w-3" />
                {setting.label}
              </Badge>
            ))}
            {settingsConfig.filter(s => s.show && settings[s.key]).length === 0 && (
              <span className="text-sm text-muted-foreground">No order options enabled</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
