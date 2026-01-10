import { AppHeader } from '@/components/app-header';
import { NotificationSettings } from '@/components/notification-settings';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { BellRing, Shield, Heart, ShoppingBag, Gift } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';

export default function NotificationSettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();

  const updatePrivacyMutation = useMutation({
    mutationFn: async (updates: { shareFavorites?: boolean; shareWishlist?: boolean; allowGiftsFromFriends?: boolean }) => {
      return await apiRequest('PATCH', '/api/user/privacy', updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: t('toasts.settingsSaved') });
    },
    onError: () => {
      toast({ title: t('common.somethingWentWrong'), variant: "destructive" });
    }
  });

  const handlePrivacyToggle = (field: string, value: boolean) => {
    updatePrivacyMutation.mutate({ [field]: value });
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)] bg-background pt-14 pb-20">
      <AppHeader title={t('navigation.settings')} showBackButton />
      <main className="flex-1 container max-w-lg mx-auto px-4 py-6">
        <div className="flex items-center mb-4">
          <BellRing className="h-6 w-6 mr-2 text-primary" />
          <h1 className="text-2xl font-bold">{t('settings.notificationSettings')}</h1>
        </div>
        
        <p className="text-muted-foreground mb-6">
          {t('settings.orderUpdatesDesc')}
        </p>
        
        <div className="space-y-6">
          <section>
            <h2 className="text-lg font-semibold mb-4">{t('settings.pushNotifications')}</h2>
            <NotificationSettings />
          </section>
          
          <Separator className="my-6" />
          
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              {t('settings.privacySettings')}
            </h2>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('settings.profileVisibility')}</CardTitle>
                <CardDescription>
                  {t('settings.shareFavoritesDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Heart className="h-4 w-4 text-red-500" />
                    <Label htmlFor="shareFavorites" className="text-sm font-medium">{t('settings.shareFavorites')}</Label>
                  </div>
                  <Switch 
                    id="shareFavorites" 
                    checked={(user as any)?.shareFavorites !== false}
                    onCheckedChange={(checked) => handlePrivacyToggle('shareFavorites', checked)}
                    disabled={updatePrivacyMutation.isPending}
                    data-testid="switch-share-favorites"
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <ShoppingBag className="h-4 w-4 text-purple-500" />
                    <Label htmlFor="shareWishlist" className="text-sm font-medium">{t('settings.shareWishlist')}</Label>
                  </div>
                  <Switch 
                    id="shareWishlist" 
                    checked={(user as any)?.shareWishlist !== false}
                    onCheckedChange={(checked) => handlePrivacyToggle('shareWishlist', checked)}
                    disabled={updatePrivacyMutation.isPending}
                    data-testid="switch-share-wishlist"
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Gift className="h-4 w-4 text-green-500" />
                    <Label htmlFor="allowGifts" className="text-sm font-medium">{t('settings.allowGifts')}</Label>
                  </div>
                  <Switch 
                    id="allowGifts" 
                    checked={(user as any)?.allowGiftsFromFriends !== false}
                    onCheckedChange={(checked) => handlePrivacyToggle('allowGiftsFromFriends', checked)}
                    disabled={updatePrivacyMutation.isPending}
                    data-testid="switch-allow-gifts"
                  />
                </div>
              </CardContent>
            </Card>
          </section>
          
          <Separator className="my-6" />
          
          <section>
            <h2 className="text-lg font-semibold mb-4">{t('settings.privacySettings')}</h2>
            <p className="text-sm text-muted-foreground">
              {t('settings.allowGiftsDesc')}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}