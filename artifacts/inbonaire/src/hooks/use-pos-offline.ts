import { useState, useEffect, useCallback, useRef } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const DB_NAME = "pos_offline_db";
const DB_VERSION = 3;
const PRODUCT_STORE = "products";
const QUEUE_STORE = "offline_queue";
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 5000;

export interface OfflineTransaction {
  offlineId: string;
  offlineTimestamp: string;
  retryCount: number;
  status: "pending" | "syncing" | "failed";
  failReason?: string;
  _scopeKey: string;
  [key: string]: any;
}

interface CachedProduct {
  _cacheKey: string;
  businessId: number;
  cachedAt: string;
  [key: string]: any;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      const oldVersion = event.oldVersion;

      if (oldVersion < 3) {
        if (db.objectStoreNames.contains(PRODUCT_STORE)) {
          db.deleteObjectStore(PRODUCT_STORE);
        }
        if (db.objectStoreNames.contains(QUEUE_STORE)) {
          db.deleteObjectStore(QUEUE_STORE);
        }
      }

      if (!db.objectStoreNames.contains(PRODUCT_STORE)) {
        const ps = db.createObjectStore(PRODUCT_STORE, { keyPath: "_cacheKey" });
        ps.createIndex("businessId", "businessId", { unique: false });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        const qs = db.createObjectStore(QUEUE_STORE, { keyPath: "offlineId" });
        qs.createIndex("_scopeKey", "_scopeKey", { unique: false });
        qs.createIndex("status", "status", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAllByIndex<T>(storeName: string, indexName: string, value: IDBValidKey): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const idx = store.index(indexName);
    const req = idx.getAll(value);
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbPut<T>(storeName: string, item: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    store.put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    store.delete(key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function idbDeleteByIndex(storeName: string, indexName: string, value: IDBValidKey): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const idx = store.index(indexName);
    const req = idx.openCursor(value);
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

function makeScopeKey(businessId: number | undefined, posType: string): string {
  return `${businessId || 0}_${posType}`;
}

function makeProductCacheKey(businessId: number, productId: string): string {
  return `${businessId}:${productId}`;
}

export function usePosOffline(businessId: number | undefined, posType: string) {
  const { toast } = useToast();
  const scopeKey = makeScopeKey(businessId, posType);
  const lsKey = `pos_offline_queue_${posType}_${businessId}`;

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<OfflineTransaction[]>([]);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [syncProgress, setSyncProgress] = useState({ total: 0, synced: 0, failed: 0 });
  const [cachedProducts, setCachedProducts] = useState<CachedProduct[]>([]);
  const [productCacheReady, setProductCacheReady] = useState(false);
  const syncInProgress = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const migrateLocalStorage = useCallback(async () => {
    try {
      const raw = localStorage.getItem(lsKey);
      if (!raw) return;
      const items: any[] = JSON.parse(raw);
      if (!items.length) return;
      for (const item of items) {
        const txn: OfflineTransaction = {
          ...item,
          offlineId: item.offlineId || `migrated_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          offlineTimestamp: item.offlineTimestamp || new Date().toISOString(),
          retryCount: item.retryCount || 0,
          status: item.status || "pending",
          _scopeKey: scopeKey,
        };
        await idbPut(QUEUE_STORE, txn);
      }
      localStorage.removeItem(lsKey);
    } catch { /* migration best-effort */ }
  }, [lsKey, scopeKey]);

  const loadQueue = useCallback(async () => {
    try {
      await migrateLocalStorage();
      const items = await idbGetAllByIndex<OfflineTransaction>(QUEUE_STORE, "_scopeKey", scopeKey);
      setOfflineQueue(items);
    } catch {
      try {
        const data = JSON.parse(localStorage.getItem(lsKey) || "[]");
        setOfflineQueue(data);
      } catch { /* empty */ }
    }
  }, [scopeKey, lsKey, migrateLocalStorage]);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  const cacheProducts = useCallback(async (products: any[]) => {
    if (!businessId) return;
    try {
      await idbDeleteByIndex(PRODUCT_STORE, "businessId", businessId);
      const now = new Date().toISOString();
      for (const p of products) {
        const cached: CachedProduct = {
          ...p,
          _cacheKey: makeProductCacheKey(businessId, p.id),
          businessId,
          cachedAt: now,
        };
        await idbPut(PRODUCT_STORE, cached);
      }
      setCachedProducts(products.map(p => ({ ...p, _cacheKey: makeProductCacheKey(businessId, p.id), businessId, cachedAt: now })));
      setProductCacheReady(true);
    } catch {
      setProductCacheReady(true);
    }
  }, [businessId]);

  const loadCachedProducts = useCallback(async (): Promise<any[]> => {
    if (!businessId) return [];
    try {
      const filtered = await idbGetAllByIndex<CachedProduct>(PRODUCT_STORE, "businessId", businessId);
      setCachedProducts(filtered);
      setProductCacheReady(true);
      return filtered;
    } catch {
      setProductCacheReady(true);
      return [];
    }
  }, [businessId]);

  useEffect(() => { loadCachedProducts(); }, [loadCachedProducts]);

  const getScopedQueue = useCallback(async (): Promise<OfflineTransaction[]> => {
    try {
      return await idbGetAllByIndex<OfflineTransaction>(QUEUE_STORE, "_scopeKey", scopeKey);
    } catch {
      try {
        return JSON.parse(localStorage.getItem(lsKey) || "[]");
      } catch { return []; }
    }
  }, [scopeKey, lsKey]);

  const syncOfflineQueue = useCallback(async () => {
    if (!isOnline || syncInProgress.current) return;
    const currentQueue = await getScopedQueue();
    const pendingItems = currentQueue.filter(item => item.status !== "failed" || item.retryCount < MAX_RETRIES);
    if (pendingItems.length === 0) return;

    syncInProgress.current = true;
    setSyncingOffline(true);
    setSyncProgress({ total: pendingItems.length, synced: 0, failed: 0 });

    let synced = 0;
    let failed = 0;

    for (const item of pendingItems) {
      try {
        const updated: OfflineTransaction = { ...item, status: "syncing" };
        await idbPut(QUEUE_STORE, updated);

        const { offlineTimestamp, retryCount, status, failReason, _scopeKey, _syncEndpoint, ...orderData } = item;
        const endpoint = _syncEndpoint || "/api/orders";
        await apiRequest("POST", endpoint, { ...orderData, idempotencyKey: item.offlineId });

        await idbDelete(QUEUE_STORE, item.offlineId);
        synced++;
        setSyncProgress(prev => ({ ...prev, synced: prev.synced + 1 }));
      } catch (err: any) {
        failed++;
        const newRetry = (item.retryCount || 0) + 1;
        const failedItem: OfflineTransaction = {
          ...item,
          retryCount: newRetry,
          status: newRetry >= MAX_RETRIES ? "failed" : "pending",
          failReason: err?.message || "Sync failed",
        };
        await idbPut(QUEUE_STORE, failedItem);
        setSyncProgress(prev => ({ ...prev, failed: prev.failed + 1 }));
      }
    }

    await loadQueue();
    syncInProgress.current = false;
    setSyncingOffline(false);

    if (synced > 0 && failed === 0) {
      toast({ title: `All ${synced} offline ${posType} transactions synced` });
      queryClient.invalidateQueries({ queryKey: ["/api/business/orders", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/products", businessId] });
    } else if (synced > 0 && failed > 0) {
      toast({ title: `${synced} synced, ${failed} need attention`, variant: "destructive" });
      queryClient.invalidateQueries({ queryKey: ["/api/business/orders", businessId] });
    } else if (failed > 0) {
      toast({ title: `${failed} transactions failed to sync`, variant: "destructive" });
    }
  }, [isOnline, getScopedQueue, loadQueue, toast, businessId, posType]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0 && !syncInProgress.current) {
      const timer = setTimeout(() => syncOfflineQueue(), 2000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isOnline, offlineQueue.length, syncOfflineQueue]);

  useEffect(() => {
    if (!isOnline || offlineQueue.length === 0) {
      if (retryTimerRef.current) { clearInterval(retryTimerRef.current); retryTimerRef.current = null; }
      return;
    }
    const hasRetryable = offlineQueue.some(q => q.status === "pending" && q.retryCount > 0 && q.retryCount < MAX_RETRIES);
    if (hasRetryable && !retryTimerRef.current) {
      retryTimerRef.current = setInterval(() => {
        if (isOnline && !syncInProgress.current) syncOfflineQueue();
      }, RETRY_DELAY_MS * 2);
    }
    return () => {
      if (retryTimerRef.current) { clearInterval(retryTimerRef.current); retryTimerRef.current = null; }
    };
  }, [isOnline, offlineQueue, syncOfflineQueue]);

  const queueOfflineOrder = useCallback((orderData: any): { offlineOrder: any } => {
    const offlineId = `offline_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const offlineOrder: OfflineTransaction = {
      ...orderData,
      offlineId,
      offlineTimestamp: new Date().toISOString(),
      retryCount: 0,
      status: "pending",
      _scopeKey: scopeKey,
    };
    idbPut(QUEUE_STORE, offlineOrder).then(() => loadQueue()).catch(() => {
      try {
        const existing = JSON.parse(localStorage.getItem(lsKey) || "[]");
        existing.push(offlineOrder);
        localStorage.setItem(lsKey, JSON.stringify(existing));
        loadQueue();
      } catch { /* fallback failed */ }
    });

    toast({ title: "Sale saved offline — will sync when connection returns" });
    return {
      offlineOrder: {
        ...offlineOrder,
        id: offlineOrder.offlineId,
        orderNumber: `OFFLINE-${posType.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
        totalAmount: orderData.totalAmount,
      },
    };
  }, [loadQueue, toast, posType, scopeKey, lsKey]);

  const dismissFailedTransaction = useCallback(async (offlineId: string) => {
    await idbDelete(QUEUE_STORE, offlineId);
    await loadQueue();
    toast({ title: "Failed transaction dismissed" });
  }, [loadQueue, toast]);

  const retryFailedTransaction = useCallback(async (offlineId: string) => {
    try {
      const items = await getScopedQueue();
      const item = items.find(q => q.offlineId === offlineId);
      if (item) {
        await idbPut(QUEUE_STORE, { ...item, status: "pending" as const, retryCount: 0 });
        await loadQueue();
        if (isOnline) syncOfflineQueue();
      }
    } catch { /* ignore */ }
  }, [getScopedQueue, loadQueue, isOnline, syncOfflineQueue]);

  const pendingCount = offlineQueue.filter(q => q.status === "pending" || q.status === "syncing").length;
  const failedCount = offlineQueue.filter(q => q.status === "failed").length;
  const failedTransactions = offlineQueue.filter(q => q.status === "failed");

  return {
    isOnline,
    offlineQueue,
    syncingOffline,
    syncProgress,
    syncOfflineQueue,
    queueOfflineOrder,
    cacheProducts,
    cachedProducts,
    productCacheReady,
    loadCachedProducts,
    pendingCount,
    failedCount,
    failedTransactions,
    dismissFailedTransaction,
    retryFailedTransaction,
  };
}
