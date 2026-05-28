import { useState, useEffect, useCallback } from "react";
import { autoConnectCashDrawer, getCashDrawerConnected, openCashDrawer } from "@/lib/pos-hardware";

export function useCashDrawer() {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    setConnecting(true);
    autoConnectCashDrawer().then((success) => {
      setConnected(success);
      setConnecting(false);
    });
  }, []);

  const reconnect = useCallback(async () => {
    setConnecting(true);
    try {
      const result = await openCashDrawer();
      setConnected(getCashDrawerConnected());
      return result;
    } finally {
      setConnecting(false);
    }
  }, []);

  const openDrawer = useCallback(async () => {
    const result = await openCashDrawer();
    setConnected(getCashDrawerConnected());
    return result;
  }, []);

  return { connected, connecting, reconnect, openDrawer };
}
