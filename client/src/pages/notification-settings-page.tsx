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

export default function NotificationSettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const updatePrivacyMutation = useMutation({
    mutationFn: async (updates: { shareFavorites?: boolean; shareWishlist?: boolean; allowGiftsFromFriends?: boolean }) => {
      return await apiRequest('PATCH', '/api/user/privacy', updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Privacy settings updated" });
    },
    onError: () => {
      toast({ title: "Failed to update settings", variant: "destructive" });
    }
  });

  const handlePrivacyToggle = (field: string, value: boolean) => {
    updatePrivacyMutation.mutate({ [field]: value });
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)] bg-background pt-14 pb-20">
      <AppHeader title="Settings" showBackButton />
      <main className="flex-1 container max-w-lg mx-auto px-4 py-6">
        <div className="flex items-center mb-4">
          <BellRing className="h-6 w-6 mr-2 text-primary" />
          <h1 className="text-2xl font-bold">Notification & Privacy Settings</h1>
        </div>
        
        <p className="text-muted-foreground mb-6">
          Control your notifications and privacy preferences.
        </p>
        
        <div className="space-y-6">
          <section>
            <h2 className="text-lg font-semibold mb-4">Push Notifications</h2>
            <NotificationSettings />
          </section>
          
          <Separator className="my-6" />
          
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Privacy Settings
            </h2>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Profile Visibility</CardTitle>
                <CardDescription>
                  Control what others can see on your public profile
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Heart className="h-4 w-4 text-red-500" />
                    <Label htmlFor="shareFavorites" className="text-sm font-medium">Share Favorites</Label>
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
                    <Label htmlFor="shareWishlist" className="text-sm font-medium">Share Wishlist</Label>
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
                    <Label htmlFor="allowGifts" className="text-sm font-medium">Allow Gifts from Friends</Label>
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
            <h2 className="text-lg font-semibold mb-4">Privacy Information</h2>
            <p className="text-sm text-muted-foreground">
              Your preferences are stored securely and only used to personalize your experience.
              You can change these settings at any time. We never share your data with third parties.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}