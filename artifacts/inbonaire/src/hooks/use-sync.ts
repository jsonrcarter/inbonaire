import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useBusinessAccount } from '@/hooks/use-business-account';
import { syncService, SyncOptions } from '@/services/sync-service';
import { useToast } from '@/hooks/use-toast';
import { devLog } from '@/lib/debug-log';

interface UseSyncOptions {
  enabled?: boolean;
  onOrderCreated?: (order: any) => void;
  onOrderUpdated?: (order: any) => void;
  onInventoryUpdated?: (inventory: any) => void;
  onMenuUpdated?: (menu: any) => void;
  onBusinessStatusChanged?: (status: any) => void;
}

export function useSync(options: UseSyncOptions = {}) {
  const { user } = useAuth();
  const { business, businessAccount } = useBusinessAccount();
  const { toast } = useToast();
  const [connectionStatus, setConnectionStatus] = useState(syncService.getConnectionStatus());
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  const { enabled = true } = options;

  // Determine app type based on user role
  const appType = user?.role === 'BUSINESS' ? 'business' : 'customer';
  const businessId = business?.id;
  const userId = user?.id;

  // Connect to sync service
  useEffect(() => {
    if (!enabled || !user) return;

    const syncOptions: SyncOptions = {
      appType,
      userId,
      businessId,
      onOrderCreated: (order) => {
        setLastSyncTime(new Date());
        if (options.onOrderCreated) {
          options.onOrderCreated(order);
        }
        
        // Show toast notification
        if (appType === 'business') {
          toast({
            title: "New Order Received",
            description: `Order #${order.orderNumber} from ${order.customerName}`,
          });
        }
      },
      onOrderUpdated: (order) => {
        setLastSyncTime(new Date());
        if (options.onOrderUpdated) {
          options.onOrderUpdated(order);
        }
        
        // Show toast notification for customer
        if (appType === 'customer' && order.customerId === userId) {
          toast({
            title: "Order Status Updated",
            description: `Your order #${order.orderNumber} is now ${order.status.toLowerCase()}`,
          });
        }
      },
      onInventoryUpdated: (inventory) => {
        setLastSyncTime(new Date());
        if (options.onInventoryUpdated) {
          options.onInventoryUpdated(inventory);
        }
      },
      onMenuUpdated: (menu) => {
        setLastSyncTime(new Date());
        if (options.onMenuUpdated) {
          options.onMenuUpdated(menu);
        }
        
        toast({
          title: "Menu Updated",
          description: "The restaurant menu has been updated with new items",
        });
      },
      onBusinessStatusChanged: (status) => {
        setLastSyncTime(new Date());
        if (options.onBusinessStatusChanged) {
          options.onBusinessStatusChanged(status);
        }
      }
    };

    // Connect to sync service
    syncService.connect(syncOptions)
      .then(() => {
        devLog('Sync service connected successfully');
        setConnectionStatus(syncService.getConnectionStatus());
      })
      .catch((error) => {
        if (import.meta.env.DEV) console.error('Failed to connect to sync service:', error);
        toast({
          title: "Connection Error",
          description: "Failed to connect to real-time sync service",
          variant: "destructive"
        });
      });

    // Update connection status periodically
    const statusInterval = setInterval(() => {
      setConnectionStatus(syncService.getConnectionStatus());
    }, 5000);

    return () => {
      clearInterval(statusInterval);
      syncService.disconnect();
    };
  }, [enabled, user, businessId, appType]);

  // Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Methods for business apps to send updates
  const updateBusinessStatus = useCallback((statusData: any) => {
    if (businessId) {
      syncService.updateBusinessStatus(businessId, statusData);
      setLastSyncTime(new Date());
    }
  }, [businessId]);

  const updateInventory = useCallback((inventoryData: any) => {
    if (businessId) {
      syncService.updateInventory(businessId, inventoryData);
      setLastSyncTime(new Date());
    }
  }, [businessId]);

  const updateMenu = useCallback((menuData: any) => {
    if (businessId) {
      syncService.updateMenu(businessId, menuData);
      setLastSyncTime(new Date());
    }
  }, [businessId]);

  return {
    isConnected: connectionStatus.isConnected,
    clientId: connectionStatus.clientId,
    reconnectAttempts: connectionStatus.reconnectAttempts,
    lastSyncTime,
    appType,
    businessId,
    userId,
    updateBusinessStatus,
    updateInventory,
    updateMenu,
    disconnect: () => syncService.disconnect(),
    getConnectionStatus: () => syncService.getConnectionStatus()
  };
}