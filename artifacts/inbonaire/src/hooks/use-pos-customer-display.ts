import { useEffect, useCallback, useRef } from "react";

export interface CustomerDisplayItem {
  id: number | string;
  name: string;
  price: number;
  quantity: number;
}

export interface CustomerDisplayState {
  businessId: number;
  businessName: string;
  businessLogo?: string;
  items: CustomerDisplayItem[];
  subtotal: number;
  tax: number;
  taxRate: number;
  discount: number;
  tip: number;
  total: number;
  status: "active" | "completed" | "idle";
  lastUpdated: number;
}

const CHANNEL_NAME = "pos-customer-display";
const STORAGE_KEY_PREFIX = "pos-customer-display-state-";

function getStorageKey(businessId: number) {
  return `${STORAGE_KEY_PREFIX}${businessId}`;
}

export function usePosCustomerDisplaySender(businessId: number | undefined) {
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (!businessId) return;
    channelRef.current = new BroadcastChannel(`${CHANNEL_NAME}-${businessId}`);
    return () => {
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [businessId]);

  const broadcast = useCallback((state: CustomerDisplayState) => {
    channelRef.current?.postMessage(state);
    if (state.businessId) {
      try {
        sessionStorage.setItem(getStorageKey(state.businessId), JSON.stringify(state));
      } catch {}
    }
  }, []);

  const openCustomerDisplay = useCallback(() => {
    if (!businessId) return;
    const url = `/customer-display/${businessId}`;
    window.open(url, `pos-display-${businessId}`, "width=800,height=600,menubar=no,toolbar=no");
  }, [businessId]);

  return { broadcast, openCustomerDisplay };
}

export function usePosCustomerDisplayReceiver(
  businessId: number | undefined,
  onUpdate: (state: CustomerDisplayState) => void
) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!businessId) return;

    try {
      const stored = sessionStorage.getItem(getStorageKey(businessId));
      if (stored) {
        const state = JSON.parse(stored) as CustomerDisplayState;
        onUpdateRef.current(state);
      }
    } catch {}

    const channel = new BroadcastChannel(`${CHANNEL_NAME}-${businessId}`);
    channel.onmessage = (event: MessageEvent<CustomerDisplayState>) => {
      onUpdateRef.current(event.data);
    };
    return () => channel.close();
  }, [businessId]);
}
