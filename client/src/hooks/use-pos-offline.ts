import { useState, useEffect, useCallback } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface OfflineTransaction {
  offlineId: string;
  offlineTimestamp: string;
  [key: string]: any;
}

export function usePosOffline(businessId: number | undefined, posType: string) {
  const { toast } = useToast();
  const storageKey = `pos_offline_queue_${posType}_${businessId}`;

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<OfflineTransaction[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || '[]');
    } catch { return []; }
  });
  const [syncingOffline, setSyncingOffline] = useState(false);

  const saveOfflineQueue = useCallback((queue: OfflineTransaction[]) => {
    setOfflineQueue(queue);
    localStorage.setItem(storageKey, JSON.stringify(queue));
  }, [storageKey]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (!isOnline || offlineQueue.length === 0 || syncingOffline) return;
    setSyncingOffline(true);
    const remaining: OfflineTransaction[] = [];
    let synced = 0;
    for (const item of offlineQueue) {
      try {
        const { offlineId, offlineTimestamp, ...orderData } = item;
        await apiRequest("POST", "/api/orders", orderData);
        synced++;
      } catch {
        remaining.push(item);
      }
    }
    saveOfflineQueue(remaining);
    setSyncingOffline(false);
    if (remaining.length === 0 && synced > 0) {
      toast({ title: `All ${synced} offline ${posType} transactions synced` });
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', businessId] });
    } else if (synced > 0) {
      toast({ title: `${synced} synced, ${remaining.length} still pending`, variant: "destructive" });
    }
  }, [isOnline, offlineQueue, syncingOffline, saveOfflineQueue, toast, businessId, posType]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0) {
      syncOfflineQueue();
    }
  }, [isOnline]);

  const queueOfflineOrder = useCallback((orderData: any): { offlineOrder: any } => {
    const offlineOrder: OfflineTransaction = {
      ...orderData,
      offlineId: `offline_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      offlineTimestamp: new Date().toISOString(),
    };
    saveOfflineQueue([...offlineQueue, offlineOrder]);
    toast({ title: `Sale saved offline — will sync when connection returns` });
    return {
      offlineOrder: {
        ...offlineOrder,
        id: offlineOrder.offlineId,
        orderNumber: `OFFLINE-${posType.toUpperCase()}-${offlineQueue.length + 1}`,
      }
    };
  }, [offlineQueue, saveOfflineQueue, toast, posType]);

  return {
    isOnline,
    offlineQueue,
    syncingOffline,
    syncOfflineQueue,
    queueOfflineOrder,
  };
}
