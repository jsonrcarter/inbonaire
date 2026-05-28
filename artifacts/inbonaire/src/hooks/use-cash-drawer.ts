import { useState, useEffect, useCallback } from "react";
import {
  autoConnectCashDrawer,
  getCashDrawerConnected,
  connectCashDrawer,
  openCashDrawer,
  subscribeCashDrawerStatus,
} from "@/lib/pos-hardware";

export function useCashDrawer() {
  const [connected, setConnected] = useState(getCashDrawerConnected);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeCashDrawerStatus(setConnected);

    setConnecting(true);
    autoConnectCashDrawer().then(() => {
      setConnecting(false);
    });

    return unsubscribe;
  }, []);

  const reconnect = useCallback(async () => {
    setConnecting(true);
    try {
      return await connectCashDrawer();
    } finally {
      setConnecting(false);
    }
  }, []);

  const openDrawer = useCallback(async () => {
    return openCashDrawer();
  }, []);

  return { connected, connecting, reconnect, openDrawer };
}
