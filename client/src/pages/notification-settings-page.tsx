import { AppHeader } from '@/components/app-header';
import { NotificationSettings } from '@/components/notification-settings';
import { Separator } from '@/components/ui/separator';
import { BellRing } from 'lucide-react';

export default function NotificationSettingsPage() {
  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)] bg-background pt-14 pb-20">
      <AppHeader title="Notification Settings" showBackButton />
      <main className="flex-1 container max-w-lg mx-auto px-4 py-6">
        <div className="flex items-center mb-4">
          <BellRing className="h-6 w-6 mr-2 text-primary" />
          <h1 className="text-2xl font-bold">Notification Settings</h1>
        </div>
        
        <p className="text-muted-foreground mb-6">
          Control which notifications you receive from InBonaire. Your preferences will be saved automatically.
        </p>
        
        <Separator className="my-6" />
        
        <div className="space-y-6">
          <section>
            <h2 className="text-lg font-semibold mb-4">Push Notifications</h2>
            <NotificationSettings />
          </section>
          
          <Separator className="my-6" />
          
          <section>
            <h2 className="text-lg font-semibold mb-4">How Notifications Work</h2>
            <div className="space-y-4 text-sm">
              <div>
                <h3 className="font-medium">Deals & Offers</h3>
                <p className="text-muted-foreground">
                  Get notified when local businesses post new deals or special offers.
                </p>
              </div>
              
              <div>
                <h3 className="font-medium">Events & Activities</h3>
                <p className="text-muted-foreground">
                  Stay updated on upcoming events, festivals, and activities in Bonaire.
                </p>
              </div>
              
              <div>
                <h3 className="font-medium">Nearby Offers</h3>
                <p className="text-muted-foreground">
                  Receive notifications about deals and events near your current location on the island.
                </p>
              </div>
            </div>
          </section>
          
          <Separator className="my-6" />
          
          <section>
            <h2 className="text-lg font-semibold mb-4">Privacy Information</h2>
            <p className="text-sm text-muted-foreground">
              Your notification preferences are stored securely and only used to deliver content you've requested.
              You can disable notifications at any time. We never share your notification data with third parties.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}