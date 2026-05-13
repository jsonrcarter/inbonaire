import { useState } from 'react';
import { useNotifications } from '@/hooks/use-notifications';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { BellOff, BellRing, ShoppingBag, Calendar, MapPin, Phone, Video, MessageSquare, Heart, PackageCheck, Bell, Mail } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';

export function NotificationSettings() {
  const { t } = useLanguage();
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
          {t('notifications.title', 'Notification Settings')}
        </CardTitle>
        <CardDescription>
          {t('notifications.description', 'Receive updates about new deals, events, and more.')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">{t('notifications.pushNotifications', 'Push Notifications')}</p>
            <p className="text-sm text-muted-foreground">
              {isEnabled ? t('notifications.enabled', 'Notifications are enabled') : t('notifications.disabled', 'Notifications are disabled')}
            </p>
          </div>
          <Button 
            onClick={handleToggleNotifications} 
            variant={isEnabled ? "destructive" : "default"} 
            size="sm"
            disabled={isEnabling || isLoading}
          >
            {isEnabling ? t('notifications.processing', 'Processing...') : isEnabled ? t('notifications.disable', 'Disable') : t('notifications.enable', 'Enable')}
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
                <Label htmlFor="deals" className="text-sm font-medium">{t('notifications.dealsOffers', 'Deals & Offers')}</Label>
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
                <Label htmlFor="events" className="text-sm font-medium">{t('notifications.eventsActivities', 'Events & Activities')}</Label>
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
                <Label htmlFor="nearbyOffers" className="text-sm font-medium">{t('notifications.nearbyOffers', 'Nearby Offers')}</Label>
              </div>
              <Switch 
                id="nearbyOffers" 
                checked={preferences.nearbyOffers} 
                onCheckedChange={(checked) => updatePreferences({ nearbyOffers: checked })} 
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="messages" className="text-sm font-medium">{t('notifications.messages', 'Messages')}</Label>
              </div>
              <Switch 
                id="messages" 
                checked={preferences.messages ?? true} 
                onCheckedChange={(checked) => updatePreferences({ messages: checked })} 
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <PackageCheck className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="orderStatus" className="text-sm font-medium">{t('notifications.orderUpdates', 'Order Updates')}</Label>
              </div>
              <Switch 
                id="orderStatus" 
                checked={preferences.orderStatus ?? true} 
                onCheckedChange={(checked) => updatePreferences({ orderStatus: checked })} 
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Heart className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="favoriteUpdates" className="text-sm font-medium">{t('notifications.favoriteUpdates', 'Favorite Updates')}</Label>
              </div>
              <Switch 
                id="favoriteUpdates" 
                checked={preferences.favoriteUpdates ?? true} 
                onCheckedChange={(checked) => updatePreferences({ favoriteUpdates: checked })} 
              />
            </div>

            <div className="pt-2 border-t">
              <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wide">{t('notifications.deliveryChannels', 'Delivery Channels')}</p>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Bell className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="pushEnabled" className="text-sm font-medium">{t('notifications.pushEnabled', 'Push Notifications')}</Label>
                  </div>
                  <Switch 
                    id="pushEnabled" 
                    checked={preferences.pushEnabled ?? true} 
                    onCheckedChange={(checked) => updatePreferences({ pushEnabled: checked })} 
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="emailEnabled" className="text-sm font-medium">{t('notifications.emailEnabled', 'Email Notifications')}</Label>
                  </div>
                  <Switch 
                    id="emailEnabled" 
                    checked={preferences.emailEnabled ?? true} 
                    onCheckedChange={(checked) => updatePreferences({ emailEnabled: checked })} 
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t">
              <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wide">{t('notifications.communication', 'Communication')}</p>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="callsEnabled" className="text-sm font-medium">{t('notifications.voiceCalls', 'Voice Calls')}</Label>
                  </div>
                  <Switch 
                    id="callsEnabled" 
                    checked={preferences.callsEnabled ?? true} 
                    onCheckedChange={(checked) => updatePreferences({ callsEnabled: checked })} 
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Video className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="videoCallsEnabled" className="text-sm font-medium">{t('notifications.videoCalls', 'Video Calls')}</Label>
                  </div>
                  <Switch 
                    id="videoCallsEnabled" 
                    checked={preferences.videoCallsEnabled ?? true} 
                    onCheckedChange={(checked) => updatePreferences({ videoCallsEnabled: checked })} 
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground pt-2">
            {t('notifications.enableToManage', 'Enable notifications to manage your preferences.')}
          </p>
        )}
      </CardContent>
      <CardFooter className="flex justify-between text-xs text-muted-foreground">
        <p>
          {t('notifications.autoSave', 'Notification settings are saved automatically.')}
        </p>
      </CardFooter>
    </Card>
  );
}