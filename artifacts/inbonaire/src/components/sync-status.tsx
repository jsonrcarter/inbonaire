import { useSync } from '@/hooks/use-sync';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Wifi, WifiOff, Users, Store, Clock, Activity } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useState } from 'react';

export function SyncStatus() {
  const { user } = useAuth();
  const [lastActivity, setLastActivity] = useState<string>('');
  
  const {
    isConnected,
    clientId,
    reconnectAttempts,
    lastSyncTime,
    appType,
    businessId,
    userId,
    updateBusinessStatus,
    updateInventory,
    updateMenu
  } = useSync({
    enabled: true,
    onOrderCreated: (order) => {
      setLastActivity(`New order #${order.orderNumber} received`);
    },
    onOrderUpdated: (order) => {
      setLastActivity(`Order #${order.orderNumber} updated to ${order.status}`);
    },
    onInventoryUpdated: (inventory) => {
      setLastActivity('Inventory updated');
    },
    onMenuUpdated: (menu) => {
      setLastActivity('Menu updated');
    },
    onBusinessStatusChanged: (status) => {
      setLastActivity('Business status changed');
    }
  });

  if (!user) return null;

  const handleTestSync = () => {
    if (appType === 'business' && businessId) {
      // Test business operations sync
      updateBusinessStatus({
        isOpen: true,
        specialMessage: 'Testing sync functionality',
        timestamp: new Date()
      });
      setLastActivity('Business status update sent');
    }
  };

  const handleTestInventory = () => {
    if (appType === 'business' && businessId) {
      updateInventory({
        items: [
          { id: 1, name: 'Fish Special', quantity: 5, lowStock: true },
          { id: 2, name: 'Lobster', quantity: 12, lowStock: false }
        ],
        timestamp: new Date()
      });
      setLastActivity('Inventory update sent');
    }
  };

  const handleTestMenu = () => {
    if (appType === 'business' && businessId) {
      updateMenu({
        newItems: [
          { name: 'Daily Special', price: 25.00, available: true }
        ],
        timestamp: new Date()
      });
      setLastActivity('Menu update sent');
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isConnected ? (
            <Wifi className="h-5 w-5 text-green-500" />
          ) : (
            <WifiOff className="h-5 w-5 text-red-500" />
          )}
          App Sync Status
        </CardTitle>
        <CardDescription>
          Real-time connection between inBonaire customer and Teams apps
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {appType === 'business' ? (
                <Store className="h-4 w-4" />
              ) : (
                <Users className="h-4 w-4" />
              )}
              <span className="text-sm font-medium">App Type</span>
            </div>
            <Badge variant={appType === 'business' ? 'default' : 'secondary'}>
              {appType === 'business' ? 'inBonaire Teams' : 'inBonaire Customer'}
            </Badge>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              <span className="text-sm font-medium">Status</span>
            </div>
            <Badge variant={isConnected ? 'default' : 'destructive'}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </Badge>
          </div>
        </div>

        {clientId && (
          <div className="space-y-2">
            <span className="text-sm font-medium">Client ID</span>
            <p className="text-xs text-muted-foreground font-mono">
              {clientId}
            </p>
          </div>
        )}

        {lastSyncTime && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <span className="text-sm font-medium">Last Sync</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {lastSyncTime.toLocaleTimeString()}
            </p>
          </div>
        )}

        {lastActivity && (
          <div className="space-y-2">
            <span className="text-sm font-medium">Last Activity</span>
            <p className="text-xs text-muted-foreground">
              {lastActivity}
            </p>
          </div>
        )}

        {reconnectAttempts > 0 && (
          <div className="space-y-2">
            <span className="text-sm font-medium text-orange-600">
              Reconnect Attempts: {reconnectAttempts}
            </span>
          </div>
        )}

        {/* Test buttons for business users */}
        {appType === 'business' && isConnected && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Test Sync Functions</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={handleTestSync}>
                Test Status
              </Button>
              <Button size="sm" variant="outline" onClick={handleTestInventory}>
                Test Inventory
              </Button>
              <Button size="sm" variant="outline" onClick={handleTestMenu}>
                Test Menu
              </Button>
            </div>
          </div>
        )}

        <div className="pt-2 border-t">
          <p className="text-xs text-muted-foreground">
            {appType === 'business' 
              ? 'Your inBonaire Teams app is connected to receive customer orders and send updates in real-time.'
              : 'Your inBonaire customer app is connected to receive real-time updates about your orders and favorite businesses.'
            }
          </p>
        </div>
      </CardContent>
    </Card>
  );
}