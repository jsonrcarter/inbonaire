import { useState } from 'react';
import { useNotifications } from '@/hooks/use-notifications';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { BellOff, BellRing, ShoppingBag, Calendar, MapPin } from 'lucide-react';

export function NotificationSettings() {
  const { 
    isEnabled, 
    isLoading, 
    preferences, 
    enableNotifications, 
    disableNotifications, 
    updatePreferences 
  } = useNotifications();
  const [isEnabling, setIsEnabling] = useState(false);

  const handleToggleNotifications = async () => {
    setIsEnabling(true);
    try {
      if (isEnabled) {
        await disableNotifications();
      } else {
        await enableNotifications();
      }
    } finally {
      setIsEnabling(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isEnabled ? (
            <BellRing className="h-5 w-5 text-primary" />
          ) : (
            <BellOff className="h-5 w-5 text-muted-foreground" />
          )}
          Notification Settings
        </CardTitle>
        <CardDescription>
          Receive updates about new deals, events, and more.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Push Notifications</p>
            <p className="text-sm text-muted-foreground">
              {isEnabled ? 'Notifications are enabled' : 'Notifications are disabled'}
            </p>
          </div>
          <Button 
            onClick={handleToggleNotifications} 
            variant={isEnabled ? "destructive" : "default"} 
            size="sm"
            disabled={isEnabling || isLoading}
          >
            {isEnabling ? 'Processing...' : isEnabled ? 'Disable' : 'Enable'}
          </Button>
        </div>
        
        {isLoading ? (
          <div className="space-y-4 pt-2">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : isEnabled && preferences ? (
          <div className="space-y-4 pt-2 border-t">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="deals" className="text-sm font-medium">Deals & Offers</Label>
              </div>
              <Switch 
                id="deals" 
                checked={preferences.deals} 
                onCheckedChange={(checked) => updatePreferences({ deals: checked })} 
              />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="events" className="text-sm font-medium">Events & Activities</Label>
              </div>
              <Switch 
                id="events" 
                checked={preferences.events} 
                onCheckedChange={(checked) => updatePreferences({ events: checked })} 
              />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="nearbyOffers" className="text-sm font-medium">Nearby Offers</Label>
              </div>
              <Switch 
                id="nearbyOffers" 
                checked={preferences.nearbyOffers} 
                onCheckedChange={(checked) => updatePreferences({ nearbyOffers: checked })} 
              />
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground pt-2">
            Enable notifications to manage your preferences.
          </p>
        )}
      </CardContent>
      <CardFooter className="flex justify-between text-xs text-muted-foreground">
        <p>
          Notification settings are saved automatically.
        </p>
      </CardFooter>
    </Card>
  );
}